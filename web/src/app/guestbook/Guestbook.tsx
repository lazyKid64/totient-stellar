"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CodeWindow from "@/components/CodeWindow";
import Notice, { type Note } from "@/components/Notice";
import RelayerStrip from "@/components/RelayerStrip";
import SignedBytes from "@/components/SignedBytes";
import Button from "@/components/ui/button";
import { WALLET_MISSING, callWithWallet, connectWallet, hasWallet } from "@/lib/wallet";
import { promptAlertFromError } from "@/lib/alert";
import { read, type Receipt, send, where } from "@/lib/api";
import { CONTRACTS, contractUrl } from "@/lib/config";
import { cleanMessage, signAction } from "@/lib/guestbook";
import { signInHref } from "@/lib/returnto";
import { loadActive, saveLast, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";

type Entry = { id: string; message: string };

// The contract's own integration, as it is in contracts/guestbook/src/lib.rs.
const CODE = `pub fn sign(env: Env, message: String, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> Identity {
    check(&env, &message);
    let mut action = Message::text(&env, "guestbook:").bytes();
    action.append(&message.to_bytes());
    let me = env.current_contract_address();
    let identity = login(&env).authorize(&me, &session, &action, &seq, &sig);
    write(&env, &identity, message, false); // one entry per Google account
    identity
}

pub fn sign_with_wallet(env: Env, wallet: Address, message: String) -> Identity {
    wallet.require_auth();
    check(&env, &message);
    let Some(identity) = login(&env).identity_of(&wallet) else {
        panic_with_error!(&env, Error::NotLinked)
    };
    write(&env, &identity, message, true);
    identity
}`;

const BAD_MESSAGE = "Write 1 to 140 bytes, on one line.";

const AFTER_SIGNING = [
  "Your browser's session key signs \u201cguestbook:<message>\u201d with its next sequence number.",
  "The relayer pays the fee and calls the guestbook's sign. It cannot change what you signed.",
  "The guestbook asks the login contract, through authorize, which Google account signed it.",
  "The login contract checks the signature, the contract, the network and the sequence, then returns your identity.",
  "The guestbook stores one entry for that identity. No token, email or name ever reaches it.",
];

/** The form, the entries, and how little code the contract needs. */
export default function Guestbook() {
  const [entries, setEntries] = useState<{ count: number; entries: Entry[] } | null>(null);
  const [session, syncSession] = useSession();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [trace, setTrace] = useState<{ action: string; seq: number; sig: string } | null>(null);

  const refresh = useCallback(async () => {
    const b = await read<{ count: number; entries: Entry[] }>("/api/guestbook");
    if (b?.ok) setEntries({ count: b.count, entries: b.entries });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const fail = (errorTitle: string, text: string) => {
    setNote({ kind: "err", text });
    promptAlertFromError(text, errorTitle);
  };

  /** Runs one signing, and shows its result under the form. */
  const run = async (errorTitle: string, action: () => Promise<string>) => {
    setBusy(true);
    setNote(null);
    setTrace(null);
    try {
      setNote({ kind: "ok", text: await action() });
      setText("");
      await refresh();
      return true;
    } catch (e) {
      fail(errorTitle, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sign = async () => {
    const s = loadActive();
    if (!s) return syncSession();
    const message = cleanMessage(text);
    if (!message) return fail("Invalid message", BAD_MESSAGE);
    return run("Guestbook sign refused", async () => {
      const action = signAction(message);
      const signed = await signNext(s, CONTRACTS.guestbook, action);
      const { seq, sig } = signed;
      setTrace({ action, seq, sig });
      const r = await send<Receipt>("/api/guestbook", { message, ...signed }, "Signing failed.");
      saveLast({ contract: CONTRACTS.guestbook, fn: "Sign", args: [message], action, seq, sig });
      return `Signed ${where(r)}, with no wallet.`;
    });
  };

  const signWithWallet = async () => {
    if (!(await hasWallet())) return fail("Stellar wallet not found", WALLET_MISSING);
    const message = cleanMessage(text);
    if (!message) return fail("Invalid message", BAD_MESSAGE);
    return run("Wallet signature refused", async () => {
      await callWithWallet(await connectWallet(), {
        contract: "guestbook",
        fn: "sign_with_wallet",
        args: [message],
      });
      return "Signed from your linked wallet: the contract looked up its Google identity with identity_of.";
    });
  };

  return (
    <>
      <div className="grid2">
        <div className="panel fade">
          <section className="card" aria-labelledby="gb-sign">
            <h2 id="gb-sign" className="hd" style={{ fontSize: 22, margin: "0 0 12px" }}>
              Sign it
            </h2>
            {!session && (
              <p className="notice">
                <Link href={signInHref("/guestbook")} style={{ textDecoration: "underline" }}>
                  Sign in with Google
                </Link>{" "}
                first. Entries are public either way.
              </p>
            )}
            <label htmlFor="gb-msg" className="muted" style={{ fontSize: 14 }}>
              Your message (one per Google account; signing again replaces it)
            </label>
            <input
              id="gb-msg"
              value={text}
              maxLength={140}
              onChange={(e) => setText(e.target.value)}
              placeholder="gm from Google, no wallet"
              style={{
                width: "100%",
                margin: "8px 0 12px",
                padding: "12px 14px",
                borderRadius: 10,
                border: "1px solid var(--line2)",
                background: "var(--well)",
                color: "var(--ink)",
                font: "inherit",
              }}
            />
            <div className="btns">
              <Button disabled={!session || busy} sentLabel="Signed" onClick={() => sign()}>
                {busy ? "Signing…" : "Sign with my Google session"}
              </Button>
              <Button variant="dark" disabled={busy} sentLabel="Signed" onClick={() => signWithWallet()}>
                Sign with my linked wallet
              </Button>
            </div>
            {trace && (
              <div className="trace">
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                  What your session key signed. The calling contract is the guestbook, so this signature is useless in the poll or anywhere
                  else:
                </p>
                <SignedBytes callerContract={CONTRACTS.guestbook} action={trace.action} seq={trace.seq} sig={trace.sig} />
              </div>
            )}
            <Notice note={note} style={{ marginTop: 12 }} />
          </section>
        </div>

        <div className="panel fade">
          <section className="card" aria-labelledby="gb-entries" style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
              <h2 id="gb-entries" className="hd" style={{ fontSize: 22, margin: "0 0 12px" }}>
                Entries {entries ? `(${entries.count})` : ""}
              </h2>
              <a
                href={contractUrl(CONTRACTS.guestbook)}
                target="_blank"
                rel="noreferrer"
                className="muted"
                style={{ fontSize: 13, textDecoration: "underline" }}
              >
                view on the explorer
              </a>
            </div>
            {!entries && <p className="muted">Reading the chain…</p>}
            {entries?.entries.length === 0 && <p className="muted">No entries yet. Be the first.</p>}
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
              {entries?.entries.map((e) => (
                <li key={e.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    identity {e.id}…
                  </span>
                  <div style={{ overflowWrap: "anywhere" }}>{e.message}</div>
                </li>
              ))}
            </ul>
            <div style={{ marginTop: "auto", paddingTop: 24 }}>
              <h3 className="hd" style={{ fontSize: 16, margin: "0 0 10px" }}>
                What happens when you sign
              </h3>
              <ol className="steps" style={{ counterReset: "none" }}>
                {AFTER_SIGNING.map((t, i) => (
                  <li key={i} className="done">
                    <span className="dot" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      </div>
      <div className="panel fade" style={{ marginTop: 24 }}>
        <section className="card" aria-labelledby="gb-code">
          <h2 id="gb-code" className="hd" style={{ fontSize: 22, margin: "0 0 12px" }}>
            The contract&apos;s whole integration
          </h2>
          <CodeWindow code={CODE} file="lib.rs" path="contracts/guestbook/src" />
          <p className="muted" style={{ fontSize: 13, margin: "10px 0 0" }}>
            Full source and tests on{" "}
            <a href="https://github.com/lazyKid64/totient-stellar/tree/main/contracts/guestbook" style={{ textDecoration: "underline" }}>
              GitHub
            </a>
            ; the guide is{" "}
            <a href="https://github.com/lazyKid64/totient-stellar/blob/main/docs/INTEGRATE.md" style={{ textDecoration: "underline" }}>
              INTEGRATE.md
            </a>
            .
          </p>
        </section>
      </div>
      <RelayerStrip />
    </>
  );
}
