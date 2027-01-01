"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Note } from "@/components/Notice";
import RelayerStrip from "@/components/RelayerStrip";
import SignedBytes from "@/components/SignedBytes";
import Button from "@/components/ui/button";
import { promptAlertFromError } from "@/lib/alert";
import { read } from "@/lib/api";
import { CONTRACTS, contractUrl } from "@/lib/config";
import { HEX32 } from "@/lib/formats";
import { fmtXlm } from "@/lib/xlm";
import { type Active, loadActive } from "@/lib/session";
import { useSession } from "@/lib/useSession";
import DepositForm from "./DepositForm";
import { GIFT_EVENT, MOVED_EVENT } from "./events";
import SendForm from "./SendForm";

/** The account contract's own figures, in stroops where they are amounts. */
export type Stats = {
  maxTotal: number;
  total: number;
  deposits: number;
  sends: number;
  transfers: number;
  giftsMade: number;
};
type Trace = { action: string; seq: number; sig: string };

/** What the deposit and send forms share: one action at a time, one result. */
export type Actions = {
  busy: boolean;
  /** Runs an action; its text is shown once it is on chain. True if it worked. */
  run: (errorTitle: string, action: () => Promise<string>) => Promise<true | undefined>;
  /** Refuses what was typed, before anything is sent. */
  refuse: (title: string, text: string) => void;
};

/** The signed-in person's balance, and the forms that move it. */
export default function Account() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [sessionSpent, setSessionSpent] = useState<number | null>(null);
  const [readFailed, setReadFailed] = useState(false);
  const [depositTo, setDepositTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [trace, setTrace] = useState<Trace | null>(null);

  const refresh = useCallback(async (active: Active | null) => {
    const query = new URLSearchParams(active ? { id: active.identity, pub: active.pub } : {});
    const r = await read<{ stats: Stats; balance: number | null; sessionSpent: number | null }>(`/api/account?${query}`);
    // A failed read shows as "unavailable", never as an old or zero balance.
    setReadFailed(!r?.ok);
    if (r?.ok) setStats(r.stats);
    setBalance(r?.ok ? r.balance : null);
    setSessionSpent(r?.ok ? r.sessionSpent : null);
  }, []);

  const onSession = useCallback(
    (active: Active | null) => {
      // A pay link (?to=) names who gets the deposit; otherwise it is you.
      const payee = new URLSearchParams(window.location.search).get("to")?.trim().toLowerCase() ?? "";
      const deposit = HEX32.test(payee) ? payee : active?.identity;
      if (deposit) setDepositTo((typed) => typed || deposit);
      void refresh(active);
    },
    [refresh],
  );
  const [session, syncSession] = useSession(onSession);
  useEffect(() => {
    window.addEventListener(GIFT_EVENT, syncSession);
    return () => window.removeEventListener(GIFT_EVENT, syncSession);
  }, [syncSession]);

  const fail = (title: string, text: string) => {
    setNote({ kind: "err", text });
    promptAlertFromError(text, title);
  };
  const actions: Actions = {
    busy,
    refuse: fail,
    run: async (errorTitle, action) => {
      setBusy(true);
      setNote(null);
      setTrace(null);
      try {
        setNote({ kind: "ok", text: await action() });
        await refresh(loadActive());
        window.dispatchEvent(new Event(MOVED_EVENT));
        return true;
      } catch (e) {
        fail(errorTitle, (e as Error).message);
      } finally {
        setBusy(false);
      }
    },
  };

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <p className="notice">
        <strong>Hard security caps:</strong> Balances are capped at <strong>100 XLM</strong> per Google identity and <strong>50 XLM</strong>{" "}
        per browser session, with <strong>10,000 XLM</strong> in the whole contract, because the team still holds all three attester keys
        and could theoretically forge a login after the public delay. This is an unaudited beta: if the key registry is paused, nothing can
        move until two attesters unpause it, and if you lose your Google account only a linked wallet can still withdraw. This is testnet
        XLM, which has no value.
      </p>

      <div className="grid2">
        <div className="panel fade">
          <section className="card" aria-labelledby="acc-bal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
              <h2 id="acc-bal" className="hd" style={{ fontSize: 22, margin: "0 0 10px" }}>
                Your Totient Account
              </h2>
              <a
                href={contractUrl(CONTRACTS.account)}
                target="_blank"
                rel="noreferrer"
                className="muted"
                style={{ fontSize: 13, textDecoration: "underline" }}
              >
                view on the explorer
              </a>
            </div>
            {session ? (
              <Balance session={session} balance={balance} sessionSpent={sessionSpent} readFailed={readFailed} />
            ) : (
              <p className="muted" style={{ margin: "0 0 16px" }}>
                <Link href="/app" style={{ textDecoration: "underline" }}>
                  Sign in with Google
                </Link>{" "}
                to see your balance, copy your shareable pay link, and send XLM without a wallet.
              </p>
            )}
            <DepositForm session={session} stats={stats} to={depositTo} setTo={setDepositTo} actions={actions} />
          </section>
        </div>

        <div className="panel fade">
          <SendForm session={session} stats={stats} note={note} actions={actions} onExpired={syncSession} onSigned={setTrace} />
        </div>
      </div>
      {trace && (
        <details className="card signed-panel">
          <summary>See exactly what you signed</summary>
          <SignedBytes callerContract={CONTRACTS.account} action={trace.action} seq={trace.seq} sig={trace.sig} />
        </details>
      )}
      <RelayerStrip />
    </div>
  );
}

type BalanceProps = { session: Active; balance: number | null; sessionSpent: number | null; readFailed: boolean };

/** Balance, session limit, identity, and the link that others pay you with. */
function Balance({ session, balance, sessionSpent, readFailed }: BalanceProps) {
  const [copied, setCopied] = useState(false);
  const copyPayLink = async () => {
    const url = `${window.location.origin}/account?to=${session.identity}`;
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <>
      <dl className="kv" style={{ margin: "0 0 18px" }}>
        <dt>Balance</dt>
        <dd className="ok">
          {balance === null ? (
            <span className="muted">{readFailed ? "Unavailable: could not read the chain" : "Reading…"}</span>
          ) : (
            <>
              {fmtXlm(balance)} <span className="muted mono">({balance.toLocaleString()} stroops)</span>
            </>
          )}
        </dd>
        <dt>Session spent</dt>
        <dd>{sessionSpent === null ? "—" : fmtXlm(sessionSpent)} / 50 XLM limit</dd>
        <dt>Your Identity</dt>
        <dd className="mono" style={{ overflowWrap: "anywhere" }}>
          {session.identity}
        </dd>
      </dl>
      <Button variant="dark" style={{ width: "100%" }} onClick={() => void copyPayLink()}>
        {copied ? "Copied pay link ✓" : "Copy shareable pay link"}
      </Button>
    </>
  );
}
