"use client";

import { ed25519 } from "@noble/curves/ed25519.js";
import { useCallback, useState } from "react";
import Notice from "@/components/Notice";
import Button from "@/components/ui/button";
import { read, type Receipt, send, where } from "@/lib/api";
import { CONTRACTS, NETWORK_ID, txUrl } from "@/lib/config";
import { fromHex, toHex } from "@/lib/encoding";
import { claimSlipAction, type PayoutView, type Slip, slipMessage } from "@/lib/payout";
import { signInHref } from "@/lib/returnto";
import { type Active, loadActive, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";
import { fmtCoin } from "@/lib/xlm";

type Loaded = { payout: PayoutView; row?: number | null; wallets?: (string | null)[] };

/** One person's row of a payout: sign in, and the money is theirs. */
export default function ClaimSlip({ slip }: { slip: Slip }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ text: string; hash: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(
    async (s: Active | null) => {
      const r = await read<Loaded>(`/api/payout?id=${slip.payout}${s ? `&who=${s.identity}` : ""}`);
      if (r?.ok) setData(r);
      else setErr(r?.error ?? "Could not read this payout from the chain.");
    },
    [slip.payout],
  );
  const [session] = useSession(load);

  const claim = async () => {
    const s = loadActive();
    if (!s) return setErr("Your session has ended. Sign in again.");
    setBusy(true);
    setErr(null);
    try {
      const { payout: id, index, amount, proof } = slip;
      const sk = fromHex(slip.sk);
      const link = {
        key: toHex(ed25519.getPublicKey(sk)),
        slipSig: toHex(ed25519.sign(slipMessage(NETWORK_ID, CONTRACTS.payout, id, index, s.identity), sk)),
      };
      const signed = await signNext(s, CONTRACTS.payout, claimSlipAction(id, index));
      const r = await send<Receipt>(
        "/api/payout",
        { id, index, amount, proof, ...link, ...signed },
        "The relayer did not submit the claim.",
      );
      setDone({ text: `The money is in your smart wallet, ${where(r)}. You paid nothing.`, hash: r.hash });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      await load(loadActive());
    }
  };

  if (!data) return <p className="muted">{err ?? "Looking up your payout on chain…"}</p>;
  const { payout: p, row, wallets } = data;
  const amount = fmtCoin(slip.amount, p.coin);
  const mine = typeof row === "number";

  let step: React.ReactNode;
  if (mine)
    step = (
      <>
        <p style={{ margin: 0 }}>
          <strong>{row === slip.index ? "You have been paid." : "You already used another link of this payout."}</strong> Each Google
          account is paid once.
        </p>
        <Button href="/wallet">Open my wallet</Button>
      </>
    );
  else if (wallets?.[slip.index]) step = <p style={{ margin: 0 }}>This link was already used.</p>;
  else if (p.status !== "open") step = <p style={{ margin: 0 }}>This payout has ended. Ask the sender for a new one.</p>;
  else if (session)
    step = (
      <Button size="lg" disabled={busy} onClick={() => void claim()}>
        {busy ? "Claiming…" : `Get my ${amount}`}
      </Button>
    );
  else
    step = (
      <Button size="lg" href={signInHref("/payout")}>
        Sign in with Google to get paid
      </Button>
    );

  return (
    <section className="card" aria-labelledby="slip-h" style={{ display: "grid", gap: 16, justifyItems: "start" }}>
      <div>
        <h2 id="slip-h" className="hd" style={{ margin: "0 0 6px", overflowWrap: "anywhere" }}>
          {p.title}
        </h2>
        <p style={{ margin: 0, fontSize: 18 }}>
          <strong>{amount}</strong> for you.
        </p>
        <p className="muted" style={{ margin: "6px 0 0", fontSize: 13, overflowWrap: "anywhere" }}>
          Sent by <span className="mono">{p.sender}</span>. Nobody has checked who that is. Open until{" "}
          {new Date(p.ends * 1000).toLocaleString()}.
        </p>
      </div>
      {step}
      {done && (
        <p className="notice" role="status" style={{ margin: 0 }}>
          {done.text}{" "}
          <a href={txUrl(done.hash)} target="_blank" rel="noreferrer">
            See the transaction
          </a>
        </p>
      )}
      <Notice note={err ? { kind: "err", text: err } : null} style={{ margin: 0 }} />
      <p className="muted" style={{ fontSize: 14, margin: 0 }}>
        The money goes to your own smart wallet, which only your Google account controls. The sender can see its address, so they can pay
        you there again.
      </p>
    </section>
  );
}
