"use client";

import { useEffect, useState } from "react";
import TextField, { FIELD } from "@/app/account/TextField";
import { useWallet } from "@/app/wallet/useWallet";
import Button from "@/components/ui/button";
import { ANCHOR, type CashOut as Status, MAX_CASH_OUT, MIN_CASH_OUT, openCashOut, payTo, readCashOut } from "@/lib/anchor";
import type { Receipt } from "@/lib/api";
import { txUrl } from "@/lib/config";
import { signInHref } from "@/lib/returnto";
import { type Coin, fmtCoin, parseXlm, STROOPS } from "@/lib/xlm";

const POLL_MS = 4000;

/** The anchor's status, in plain words. */
const SAID: Record<string, string> = {
  incomplete: "Waiting for you to finish the anchor's form.",
  pending_user_transfer_start: "The anchor is ready for your payment.",
  pending_user_transfer_complete: "The anchor has your payment.",
  pending_anchor: "The anchor is working on it.",
  pending_external: "The anchor is paying out.",
  pending_stellar: "The payment is on its way on Stellar.",
  completed: "Done. A real anchor would now have paid your bank account.",
  error: "The anchor reports an error.",
  expired: "The anchor closed this request.",
};
const ENDED = new Set(["completed", "error", "expired", "refunded"]);

type Order = { token: string; id: string; url: string; coin: Coin };

/** The three steps of a cash-out: sign in, the anchor's form, the payment. */
export default function CashOut() {
  const { session, wallet, error, act, enterAnchor, refresh } = useWallet();
  const [coin, setCoin] = useState<Coin>("USDC");
  const [amount, setAmount] = useState("2");
  const [order, setOrder] = useState<Order | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [paid, setPaid] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const ended = status !== null && ENDED.has(status.status);
  useEffect(() => {
    if (!order || ended) return;
    const look = () =>
      readCashOut(order.token, order.id)
        .then(setStatus)
        .catch(() => undefined); // the next look may work
    void look();
    const timer = setInterval(look, POLL_MS);
    return () => clearInterval(timer);
  }, [order, ended]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await action();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    const units = parseXlm(amount);
    if (!units || units < MIN_CASH_OUT * STROOPS || units > MAX_CASH_OUT * STROOPS)
      return setErr(`The test anchor takes ${MIN_CASH_OUT} to ${MAX_CASH_OUT} ${coin} at a time.`);
    if (units > wallet!.balances[coin]) return setErr(`Your smart wallet holds ${fmtCoin(wallet!.balances[coin], coin)}.`);
    return run(async () => {
      const token = await enterAnchor();
      const { id, url } = await openCashOut(token, wallet!.address, coin, String(units / STROOPS));
      if (!url.startsWith("https://")) throw new Error("The anchor sent a form that is not secure.");
      setOrder({ token, id, url, coin });
    });
  };

  const due = status?.status === "pending_user_transfer_start" ? parseXlm(status.amount_in ?? "") : null;
  const pay = () =>
    run(async () => {
      if (!due || !status || !order || due > MAX_CASH_OUT * STROOPS) throw new Error("The anchor asked for an amount over its limit.");
      setPaid(await act({ kind: "send", coin: order.coin, to: payTo(status), amount: due }));
      await refresh();
    });

  if (!session)
    return (
      <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <h2 className="hd">Open your smart wallet</h2>
        <Button size="lg" href={signInHref("/cashout")}>
          Sign in with Google
        </Button>
      </section>
    );
  if (!wallet) return <p className="muted">{error ?? "Reading your wallet…"}</p>;
  if (!wallet.made)
    return (
      <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <h2 className="hd">You need a smart wallet first</h2>
        <Button href="/wallet">Create my wallet</Button>
      </section>
    );

  return (
    <section className="card" aria-labelledby="co-h" style={{ display: "grid", gap: 14 }}>
      <h2 id="co-h" className="hd" style={{ margin: 0 }}>
        {order ? "Your cash-out" : "How much?"}
      </h2>
      {!order && (
        <>
          <p style={{ margin: 0 }}>
            You have <strong>{fmtCoin(wallet.balances.USDC, "USDC")}</strong> and {fmtCoin(wallet.balances.XLM, "XLM")}.
          </p>
          <label style={{ display: "grid", gap: 6 }}>
            <span className="muted" style={{ fontSize: 13 }}>
              Coin
            </span>
            <select value={coin} onChange={(e) => setCoin(e.target.value as Coin)} style={FIELD}>
              <option>USDC</option>
              <option>XLM</option>
            </select>
          </label>
          <div>
            <TextField
              id="co-amount"
              label={`Amount (${MIN_CASH_OUT} – ${MAX_CASH_OUT} ${coin})`}
              value={amount}
              onChange={setAmount}
              below={0}
            />
          </div>
          <div className="btns">
            <Button disabled={busy} onClick={() => void start()}>
              {busy ? "Signing in at the anchor…" : "Continue"}
            </Button>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Your smart wallet signs in at {ANCHOR} itself. Nothing is sent until you approve the payment.
          </p>
        </>
      )}
      {order && (
        <>
          <p role="status" style={{ margin: 0 }}>
            {(status && SAID[status.status]) ?? "Working…"}
          </p>
          {status?.status === "incomplete" && (
            <p style={{ margin: 0 }}>
              <a href={order.url} target="_blank" rel="noreferrer">
                Open the anchor&apos;s form
              </a>{" "}
              in a new tab and fill it in with made-up details. Then come back here.
            </p>
          )}
          {due && !paid && (
            <div className="btns">
              <Button disabled={busy} onClick={() => void pay()}>
                {busy ? "Sending…" : `Pay the anchor ${fmtCoin(due, order.coin)}`}
              </Button>
            </div>
          )}
          {paid && (
            <p className="notice" style={{ margin: 0 }}>
              Sent to the anchor, and you paid no fee.{" "}
              <a href={txUrl(paid.hash)} target="_blank" rel="noreferrer">
                See the transaction
              </a>
            </p>
          )}
          {ended && (
            <div className="btns">
              <Button
                variant="dark"
                onClick={() => {
                  setOrder(null);
                  setStatus(null);
                  setPaid(null);
                }}
              >
                Start another
              </Button>
            </div>
          )}
        </>
      )}
      {err && (
        <p className="notice err" role="alert" style={{ margin: 0 }}>
          {err}
        </p>
      )}
    </section>
  );
}
