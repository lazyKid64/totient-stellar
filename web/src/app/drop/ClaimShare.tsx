"use client";

import { useCallback, useState } from "react";
import Button from "@/components/ui/button";
import { read, type Receipt, send, where } from "@/lib/api";
import { CONTRACTS, txUrl } from "@/lib/config";
import { claimDropAction, dropHash, type DropRef, type DropView, openDrop } from "@/lib/drop";
import { signInHref } from "@/lib/returnto";
import { type Active, loadActive, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { fmtCoin } from "@/lib/xlm";
import ShareDrop from "./ShareDrop";

type Loaded = { drop: DropView; got: boolean };

/** One drop: claim a share, try a second time, share the link. */
export default function ClaimShare({ at }: { at: DropRef }) {
  const { coin, id } = at;
  const [data, setData] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ text: string; hash: string } | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(
    async (s: Active | null) => {
      const r = await read<Loaded>(`/api/drop?id=${id}&coin=${coin}${s ? `&who=${s.identity}` : ""}`);
      if (r?.ok) setData(r);
      else setErr(r?.error ?? "Could not read this drop from the chain.");
    },
    [id, coin],
  );
  const [session] = useSession(load);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    setRefused(null);
    try {
      await action();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      await load(loadActive());
    }
  };

  const claim = async () => {
    const s = loadActive();
    if (!s) throw new Error("Your session has ended. Sign in again.");
    const signed = await signNext(s, coin === "XLM" ? CONTRACTS.drop : CONTRACTS.factory, claimDropAction(at));
    return send<Receipt>("/api/drop", { id, coin, ...signed }, "The relayer did not submit the claim.");
  };

  if (!data) return <p className="muted">{err ?? "Looking up the drop on chain…"}</p>;
  const { drop, got } = data;
  const left = drop.people - drop.claimed;
  const ended = drop.status === "ended" || drop.status === "returned";

  const claimFirst = () =>
    run(async () => {
      const r = await claim();
      setDone({
        text: `${fmtCoin(drop.share, coin)} is in your ${coin === "XLM" ? "Totient Account" : "smart wallet"}, ${where(r)}. You paid nothing.`,
        hash: r.hash,
      });
    });
  const claimAgain = () =>
    run(async () => {
      const again = await claim().then(
        () => null,
        (e: Error) => e.message,
      );
      if (again) setRefused(again);
    });
  const refund = () =>
    run(async () => {
      const r = await callWithWallet(
        await connectWallet(),
        coin === "XLM" ? { contract: "drop", fn: "refund", args: [id] } : { contract: "factory", fn: "refund_drop", args: [id] },
      );
      setDone({ text: `The unclaimed ${coin} went back to the sender, ${where(r)}.`, hash: r.hash });
    });

  let step: React.ReactNode;
  if (got)
    step = (
      <>
        <p style={{ margin: 0 }}>
          <strong>You have your share.</strong> This Google account cannot claim another one, from any browser.
        </p>
        <div className="btns">
          <Button href={coin === "XLM" ? "/account" : "/wallet"}>{coin === "XLM" ? "Open my account" : "Open my wallet"}</Button>
          {session && (
            <Button variant="dark" disabled={busy} onClick={() => void claimAgain()}>
              {busy ? "Trying…" : "Try to claim again"}
            </Button>
          )}
        </div>
      </>
    );
  else if (ended)
    step = (
      <>
        <p style={{ margin: 0 }}>This drop has ended.</p>
        {drop.status === "ended" && left > 0 && (
          <Button variant="dark" disabled={busy} onClick={() => void refund()}>
            {busy ? "Working…" : "Return the rest to the sender"}
          </Button>
        )}
      </>
    );
  else if (left === 0) step = <p style={{ margin: 0 }}>Every share is claimed.</p>;
  else if (session)
    step = (
      <Button size="lg" disabled={busy} onClick={() => void claimFirst()}>
        {busy ? "Claiming…" : `Claim my ${fmtCoin(drop.share, coin)}`}
      </Button>
    );
  else
    step = (
      <Button size="lg" href={signInHref(`/drop#${dropHash(at)}`)}>
        Sign in with Google to claim
      </Button>
    );

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section className="card" aria-labelledby="drop-h" style={{ display: "grid", gap: 16, justifyItems: "start" }}>
        <div>
          <h2 id="drop-h" className="hd" style={{ margin: "0 0 6px", overflowWrap: "anywhere" }}>
            {drop.title}
          </h2>
          <p style={{ margin: 0, fontSize: 18 }}>
            <strong>{fmtCoin(drop.share, coin)}</strong> for each person. {left} of {drop.people} shares left.
          </p>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            {ended ? "Ended" : "Ends"} {new Date(drop.ends * 1000).toLocaleString()} · from{" "}
            <span className="mono">
              {drop.sender.slice(0, 6)}…{drop.sender.slice(-4)}
            </span>
          </p>
        </div>
        <progress value={drop.claimed} max={drop.people} aria-label="Shares claimed" style={{ width: "100%", accentColor: "var(--ink)" }} />
        {step}
        {done && (
          <p className="notice" role="status" style={{ margin: 0 }}>
            {done.text}{" "}
            <a href={txUrl(done.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </p>
        )}
        {refused && (
          <p className="notice" role="status" style={{ margin: 0 }}>
            <strong>Refused:</strong> {refused}.
          </p>
        )}
        {err && (
          <p className="notice err" role="alert" style={{ margin: 0 }}>
            {err}
          </p>
        )}
      </section>
      <section className="card">
        <ShareDrop at={at} />
      </section>
      <div>
        <Button variant="dark" onClick={() => openDrop(null)}>
          See all drops, or make your own
        </Button>
      </div>
    </div>
  );
}
