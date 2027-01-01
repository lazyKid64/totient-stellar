"use client";

import { useState } from "react";
import TextField, { FIELD } from "@/app/account/TextField";
import Button from "@/components/ui/button";
import { type Receipt, where } from "@/lib/api";
import { contractUrl, txUrl } from "@/lib/config";
import { ANY_ADDRESS } from "@/lib/formats";
import { canUsePasskeys, makePasskey } from "@/lib/passkey";
import { signInHref } from "@/lib/returnto";
import { type Coin, fmtCoin, parseXlm } from "@/lib/xlm";
import { useWallet } from "./useWallet";

type Done = { text: string; receipt: Receipt };

/** Balances, payments and the passkey of the signed-in account's wallet. */
export default function SmartWallet() {
  const { session, wallet, error, make, finish, act, refresh } = useWallet();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [coin, setCoin] = useState<Coin>("USDC");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");

  const run = async (text: string, action: () => Promise<Receipt>) => {
    setBusy(true);
    setErr(null);
    setDone(null);
    try {
      setDone({ text, receipt: await action() });
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pay = () => {
    const units = parseXlm(amount);
    const address = to.trim();
    if (!ANY_ADDRESS.test(address)) return setErr("Enter a Stellar address that starts with G, C or M.");
    if (!units) return setErr("Enter an amount, with at most 7 decimals.");
    return run(`Sent ${fmtCoin(units, coin)}`, () => act({ kind: "send", coin, to: address, amount: units }));
  };

  const addPasskey = () => run("Passkey set", async () => act({ kind: "set_passkey", ...(await makePasskey(session!.identity)) }));

  if (!session)
    return (
      <section className="card" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <h2 className="hd">Open it with Google</h2>
        <Button size="lg" href={signInHref("/wallet")}>
          Sign in with Google
        </Button>
      </section>
    );
  if (!wallet) return <p className="muted">{error ?? "Reading your wallet…"}</p>;

  const { address, made, balances, credential, recovery, recoverable } = wallet;
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section className="card" aria-labelledby="sw-h" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <h2 id="sw-h" className="hd" style={{ margin: 0 }}>
          Balance
        </h2>
        <p style={{ margin: 0, fontSize: 26 }}>
          <strong>{fmtCoin(balances.USDC, "USDC")}</strong> · {fmtCoin(balances.XLM, "XLM")}
        </p>
        <p className="mono" style={{ margin: 0, fontSize: 12, overflowWrap: "anywhere" }}>
          {address}
        </p>
        <div className="btns">
          <Button variant="dark" onClick={() => void navigator.clipboard.writeText(address).then(() => setCopied(true))}>
            {copied ? "Address copied" : "Copy address"}
          </Button>
          {!made && (
            <Button disabled={busy} onClick={() => void run("Wallet created", make)}>
              {busy ? "Working…" : "Create my wallet"}
            </Button>
          )}
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          {made ? (
            <a href={contractUrl(address)} target="_blank" rel="noreferrer">
              See the wallet on the explorer
            </a>
          ) : (
            "This address is already yours and can be paid now. Create the wallet, for free, to send from it."
          )}
        </p>
        {done && (
          <p className="notice" role="status" style={{ margin: 0 }}>
            {done.text} {where(done.receipt)}. You paid no fee.{" "}
            <a href={txUrl(done.receipt.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </p>
        )}
        {err && (
          <p className="notice err" role="alert" style={{ margin: 0 }}>
            {err}
          </p>
        )}
      </section>

      {made && (
        <section className="card" aria-labelledby="sw-send" style={{ display: "grid", gap: 14 }}>
          <h2 id="sw-send" className="hd" style={{ fontSize: 22, margin: 0 }}>
            Send
          </h2>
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
            <TextField id="sw-to" label="To (G... or C... address)" value={to} onChange={setTo} code below={0} />
          </div>
          <div>
            <TextField id="sw-amount" label={`Amount (${coin})`} value={amount} onChange={setAmount} below={0} />
          </div>
          <div className="btns">
            <Button disabled={busy} onClick={() => void pay()}>
              {busy ? "Working…" : `Send ${coin}`}
            </Button>
            <a className="muted" href="/cashout">
              Or cash out through a test anchor
            </a>
          </div>
        </section>
      )}

      {made && (
        <section className="card" aria-labelledby="sw-key" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
          <h2 id="sw-key" className="hd" style={{ fontSize: 22, margin: 0 }}>
            Passkey
          </h2>
          {credential ? (
            <>
              <p style={{ margin: 0 }}>
                <strong>On.</strong> Nothing leaves this wallet without your passkey, even if someone gets into your Google account.
              </p>
              {recovery && (
                <p className="notice" style={{ margin: 0 }}>
                  Someone signed in as you asked to remove the passkey. It can be removed after {new Date(recovery * 1000).toLocaleString()}
                  . If that was not you, cancel it with your passkey.
                </p>
              )}
              <div className="btns">
                {recoverable && (
                  <Button disabled={busy} onClick={() => void run("Passkey removed", finish)}>
                    Remove the lost passkey
                  </Button>
                )}
                {recovery && (
                  <Button disabled={busy} onClick={() => void run("Removal cancelled", () => act({ kind: "cancel_recovery" }))}>
                    Cancel the removal
                  </Button>
                )}
                <Button variant="dark" disabled={busy} onClick={() => void run("Passkey removed", () => act({ kind: "remove_passkey" }))}>
                  Turn it off
                </Button>
                {!recovery && (
                  <Button variant="dark" disabled={busy} onClick={() => void run("Removal asked for", () => act({ kind: "recover" }))}>
                    I lost my passkey
                  </Button>
                )}
              </div>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                If you lose it, your Google login can ask for its removal. That takes three days, so you have time to stop a thief.
              </p>
            </>
          ) : (
            <>
              <p style={{ margin: 0 }}>
                Add your face, fingerprint or a security key. Then a stolen Google login alone can&apos;t move your money.
              </p>
              {canUsePasskeys() ? (
                <Button disabled={busy} onClick={() => void addPasskey()}>
                  {busy ? "Working…" : "Add a passkey"}
                </Button>
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  This browser has no passkeys.
                </p>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
