"use client";

import { useCallback, useEffect, useState } from "react";
import { ed25519 } from "@noble/curves/ed25519.js";
import Button from "@/components/ui/button";
import { read, type Receipt, send } from "@/lib/api";
import { CONTRACTS, NETWORK_ID } from "@/lib/config";
import { claimAction, claimMessage, fromHex, toHex } from "@/lib/encoding";
import { fmtXlm } from "@/lib/xlm";
import { signInHref } from "@/lib/returnto";
import { loadActive, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";

// The link's secret (after #) is kept in this tab only, so it survives the
// Google sign-in round trip without ever going into a URL a server sees.
const KEY = "totient.claimKey";

type Info = { status: "open" | "expired" | "used" | "none"; amount?: number; sender?: string; expires?: number };

/** The link's secret key, from the address bar or from earlier in this tab. */
function readKey(): string | null {
  const m = /^#(?:k=)?([0-9a-f]{64})$/.exec(window.location.hash);
  try {
    if (m) {
      sessionStorage.setItem(KEY, m[1]);
      // Take the secret out of the address bar right away.
      history.replaceState(null, "", window.location.pathname);
      return m[1];
    }
    return sessionStorage.getItem(KEY);
  } catch {
    return m?.[1] ?? null;
  }
}

/** Shows the gift behind a link, and claims it into the signed-in account. */
export default function ClaimIt() {
  const [sk, setSk] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [info, setInfo] = useState<Info | null>(null);
  const [session, syncSession] = useSession();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ ledger: number; amount: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const pub = sk ? toHex(ed25519.getPublicKey(fromHex(sk))) : null;

  const load = useCallback(async (p: string) => {
    const r = await read<{ claim: Info }>(`/api/claim?link=${p}`);
    if (r?.ok) setInfo(r.claim);
    else setErr(r?.error ?? "Could not read this gift from the chain.");
  }, []);

  useEffect(() => {
    const open = () => {
      const k = readKey();
      setSk(k);
      setInfo(null);
      setDone(null);
      setErr(null);
      syncSession();
      setReady(true);
      if (k) void load(toHex(ed25519.getPublicKey(fromHex(k))));
    };
    const t = setTimeout(open, 0);
    // A second gift link opened in this tab only changes the #fragment.
    window.addEventListener("hashchange", open);
    return () => {
      clearTimeout(t);
      window.removeEventListener("hashchange", open);
    };
  }, [load, syncSession]);

  const claim = async () => {
    const s = loadActive();
    if (!s || !sk || !pub || info?.status !== "open") return;
    setBusy(true);
    setErr(null);
    try {
      // The link key names the account that gets the gift; the session key proves it is yours.
      const linkSig = toHex(ed25519.sign(claimMessage(NETWORK_ID, CONTRACTS.account, pub, s.identity), fromHex(sk)));
      const signed = await signNext(s, CONTRACTS.account, claimAction(pub));
      const r = await send<Receipt>(
        "/api/claim",
        { mode: "claim", link: pub, linkSig, ...signed },
        "The relayer did not submit the claim.",
      );
      sessionStorage.removeItem(KEY);
      setDone({ ledger: r.ledger, amount: info.amount ?? 0 });
      setInfo({ status: "used" });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  let body: React.ReactNode;
  if (!ready) {
    body = <p className="muted">Reading your link…</p>;
  } else if (!sk) {
    body = (
      <p className="muted" style={{ margin: 0 }}>
        This page needs the full gift link, including the part after <span className="mono">#</span>. Ask the sender to send it again.
      </p>
    );
  } else if (done) {
    body = (
      <>
        <p style={{ margin: 0, fontSize: 18 }}>
          <strong>{fmtXlm(done.amount)}</strong> is now in your Totient Account (ledger {done.ledger.toLocaleString()}). You paid no fee.
        </p>
        <Button href="/account">Open my account</Button>
      </>
    );
  } else if (!info) {
    body = <p className="muted">{err ?? "Looking up the gift on chain…"}</p>;
  } else if (info.status === "used") {
    body = <p style={{ margin: 0 }}>This gift was already claimed or taken back by its sender.</p>;
  } else if (info.status === "none") {
    body = <p style={{ margin: 0 }}>There is no gift behind this link. Check that you copied all of it.</p>;
  } else if (info.status === "expired") {
    body = <p style={{ margin: 0 }}>This link has expired. The sender can still take the XLM back and send you a new one.</p>;
  } else {
    body = (
      <>
        <p style={{ margin: 0, fontSize: 18 }}>
          <strong>{fmtXlm(info.amount ?? 0)}</strong> is waiting for you
          {info.expires ? `, until ${new Date(info.expires * 1000).toLocaleString()}` : ""}.
        </p>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          From <span className="mono">{(info.sender ?? "").slice(0, 14)}…</span>. Whoever claims first with this link gets it.
        </p>
        {session ? (
          <Button disabled={busy} onClick={() => void claim()}>
            {busy ? "Claiming…" : "Claim it into my Totient Account"}
          </Button>
        ) : (
          <Button href={signInHref("/claim")}>Sign in with Google to claim</Button>
        )}
      </>
    );
  }

  return (
    <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
      <h2 className="hd">Your gift</h2>
      {body}
      {err && info && (
        <p className="notice err" role="alert" style={{ margin: 0 }}>
          {err}
        </p>
      )}
    </section>
  );
}
