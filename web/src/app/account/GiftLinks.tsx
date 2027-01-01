"use client";

import { useCallback, useState } from "react";
import { ed25519 } from "@noble/curves/ed25519.js";
import Button from "@/components/ui/button";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { promptAlertFromError } from "@/lib/alert";
import { read, send } from "@/lib/api";
import { CONTRACTS } from "@/lib/config";
import { cancelGiftAction, giftAction, toHex } from "@/lib/encoding";
import { fmtXlm, parseXlm, STROOPS } from "@/lib/xlm";
import { qrImage } from "@/lib/qr";
import { type Active, loadActive, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";
import { GIFT_EVENT } from "./events";
import { FIELD } from "./TextField";

type OpenClaim = { link: string; status: string; amount?: number; expires?: number };

const TTLS = [
  { label: "1 day", s: 86_400 },
  { label: "7 days", s: 7 * 86_400 },
  { label: "30 days", s: 30 * 86_400 },
];

/** The unclaimed gifts of an identity or wallet, or null if unreadable. */
async function openGiftsOf(by: string): Promise<OpenClaim[] | null> {
  const r = await read<{ claims: OpenClaim[] }>(`/api/claim?by=${by}`);
  return r?.ok ? r.claims : null;
}

/** True once the chain shows an open gift for this link key. Used when the
 *  reply to a payment was lost, so a paid link is never thrown away. */
async function giftIsOpen(pub: string): Promise<boolean> {
  for (let i = 0; i < 4; i++) {
    const r = await read<{ claim: OpenClaim }>(`/api/claim?link=${pub}`);
    if (r?.ok && r.claim.status === "open") return true;
    await new Promise((res) => setTimeout(res, 2000));
  }
  return false;
}

/** Gift XLM to anyone by link: they claim it by signing in with Google. */
export default function GiftLinks() {
  const [amt, setAmt] = useState("5");
  const [ttl, setTtl] = useState(TTLS[1].s);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ pub: string; url: string; qr: string; amount: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<OpenClaim[] | null>(null);
  // Gifts paid by a wallet: null until the person connects it.
  const [walletOpen, setWalletOpen] = useState<OpenClaim[] | null>(null);

  const loadOpen = useCallback(async (s: Active | null) => {
    setOpen(s ? await openGiftsOf(s.identity) : null);
  }, []);

  const [session] = useSession(loadOpen);

  const fail = (msg: string, title = "Gift link not made") => {
    setErr(msg);
    promptAlertFromError(msg, title);
  };

  const make = async (fund: "account" | "wallet") => {
    setErr(null);
    setMade(null);
    const stroops = parseXlm(amt);
    if (!stroops || stroops < STROOPS / 10 || stroops > 100 * STROOPS) return fail("A gift must be between 0.1 XLM and 100 XLM.");
    // The link key: its secret half only ever lives in the link's #fragment.
    const sk = ed25519.utils.randomSecretKey();
    const pub = toHex(ed25519.getPublicKey(sk));
    setBusy(true);
    let asked = false;
    const show = async () => {
      const url = `${window.location.origin}/claim#k=${toHex(sk)}`;
      const qr = await qrImage(url, 240);
      setMade({ pub, url, qr, amount: stroops });
      window.dispatchEvent(new Event(GIFT_EVENT));
      void loadOpen(loadActive());
    };
    try {
      if (fund === "account") {
        const s = loadActive();
        if (!s) throw new Error("Sign in with Google to gift from your Totient Account.");
        const signed = await signNext(s, CONTRACTS.account, giftAction(pub, stroops, ttl));
        asked = true;
        await send("/api/claim", { mode: "gift", link: pub, amount: stroops, ttl, ...signed }, "The relayer did not make the gift.");
      } else {
        const addr = await connectWallet();
        asked = true;
        await callWithWallet(addr, { contract: "account", fn: "gift_from_wallet", args: [pub, stroops, ttl] });
        void openGiftsOf(addr).then(setWalletOpen);
      }
      await show();
      return true;
    } catch (e) {
      // The payment may have landed even though its reply did not.
      if (asked && (await giftIsOpen(pub))) {
        await show();
        return true;
      }
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** Runs one action on existing gifts, with its errors under `title`. */
  const run = async (title: string, action: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await action();
    } catch (e) {
      fail((e as Error).message, title);
    } finally {
      setBusy(false);
    }
  };

  /** A gift was taken back: its link is dead and its coins moved. */
  const forget = (link: string) => {
    setMade((m) => (m?.pub === link ? null : m));
    window.dispatchEvent(new Event(GIFT_EVENT));
  };

  const findWalletGifts = () =>
    run("Wallet gifts not loaded", async () => {
      const list = await openGiftsOf(await connectWallet());
      if (!list) throw new Error("Could not read your gifts from the chain. Try again in a minute.");
      setWalletOpen(list);
    });

  const cancelWithWallet = (link: string) =>
    run("Gift not cancelled", async () => {
      const addr = await connectWallet();
      await callWithWallet(addr, { contract: "account", fn: "return_to_wallet", args: [link] });
      forget(link);
      setWalletOpen(await openGiftsOf(addr));
    });

  const cancel = async (link: string) => {
    const s = loadActive();
    if (!s) return;
    await run("Gift not cancelled", async () => {
      const signed = await signNext(s, CONTRACTS.account, cancelGiftAction(link));
      await send("/api/claim", { mode: "ungift", link, ...signed }, "The relayer did not cancel the gift.");
      forget(link);
      await loadOpen(s);
    });
  };

  const copy = async () => {
    if (!made) return;
    await navigator.clipboard.writeText(made.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="card" aria-labelledby="gift-h" style={{ display: "grid", gap: 16 }}>
      <div>
        <h2 id="gift-h" className="hd" style={{ fontSize: 22, margin: "0 0 6px" }}>
          Gift XLM by link
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Send XLM to anyone, even someone with no wallet. They open the link, sign in with Google, and it lands in their Totient Account.
          Treat the link like cash: whoever opens it first and signs in gets it. You can take back an unclaimed gift.
        </p>
      </div>

      <div className="grid2" style={{ alignItems: "end" }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted" style={{ fontSize: 13 }}>
            Amount (XLM, 0.1 – 100)
          </span>
          <input value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" style={FIELD} />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted" style={{ fontSize: 13 }}>
            Link works for
          </span>
          <select value={ttl} onChange={(e) => setTtl(Number(e.target.value))} style={FIELD}>
            {TTLS.map((t) => (
              <option key={t.s} value={t.s}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="btns">
        <Button disabled={busy || !session} sentLabel="Link ready" onClick={() => make("account")}>
          {busy ? "Working…" : "Make a gift link"}
        </Button>
        <Button variant="dark" disabled={busy} sentLabel="Link ready" onClick={() => make("wallet")}>
          Make link with a wallet
        </Button>
      </div>

      {err && (
        <p className="notice err" role="alert" style={{ margin: 0 }}>
          {err}
        </p>
      )}

      {made && (
        <div className="notice" role="status" style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", margin: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={made.qr} width={140} height={140} alt="QR code for the gift link" style={{ borderRadius: 10 }} />
          <div style={{ display: "grid", gap: 8, minWidth: 0, flex: 1 }}>
            <strong>{fmtXlm(made.amount)} is waiting for whoever opens this link.</strong>
            <span className="mono" style={{ fontSize: 12, wordBreak: "break-all" }}>
              {made.url}
            </span>
            <span className="muted" style={{ fontSize: 13 }}>
              Copy it now: the secret after # is never sent to our server or stored anywhere, so it cannot be shown again.
            </span>
            <div>
              <Button variant="dark" onClick={() => void copy()}>
                {copied ? "Copied" : "Copy gift link"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {session && open && open.length > 0 && <Gifts title="Your unclaimed gifts" gifts={open} busy={busy} takeBack={cancel} />}
      {walletOpen && walletOpen.length > 0 && (
        <Gifts title="Unclaimed gifts from your Stellar wallet" gifts={walletOpen} busy={busy} takeBack={cancelWithWallet} />
      )}
      {walletOpen?.length === 0 && (
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Your Stellar wallet has no unclaimed gifts.
        </p>
      )}
      {!walletOpen && (
        <div className="btns">
          <Button variant="dark" disabled={busy} onClick={() => void findWalletGifts()}>
            Find gifts I made with a wallet
          </Button>
        </div>
      )}
    </section>
  );
}

type GiftsProps = { title: string; gifts: OpenClaim[]; busy: boolean; takeBack: (link: string) => Promise<void> };

/** Unclaimed gifts, each with a button to take it back. */
function Gifts({ title, gifts, busy, takeBack }: GiftsProps) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <h3 className="hd" style={{ fontSize: 16, margin: 0 }}>
        {title}
      </h3>
      {gifts.map((c) => (
        <div key={c.link} style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span className="mono" style={{ fontSize: 13 }}>
            {c.amount !== undefined ? fmtXlm(c.amount) : "?"} ·{" "}
            {c.status === "expired" ? "expired" : `until ${new Date((c.expires ?? 0) * 1000).toLocaleDateString()}`} · {c.link.slice(0, 10)}
            …
          </span>
          <Button variant="dark" disabled={busy} onClick={() => void takeBack(c.link)}>
            Take back
          </Button>
        </div>
      ))}
    </div>
  );
}
