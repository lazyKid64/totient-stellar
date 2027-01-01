"use client";

import { useState } from "react";
import { promptAlertFromError } from "@/lib/alert";
import { nextSeq, post, SESSION_GONE } from "@/lib/api";
import { CONTRACTS } from "@/lib/config";
import { signAction as guestbookAction } from "@/lib/guestbook";
import { type Active, loadLast, signAction } from "@/lib/session";
import SignedBytes from "./SignedBytes";
import Button from "./ui/button";

type Result = { kind: "ok" | "err"; text: string; detail?: string };
type Attack = "replay" | "reuse" | "cross";

// The guestbook entry that the cross-contract attack signs for the wrong contract.
const CROSS_MESSAGE = "signed for the poll, sent to the guestbook";
const CROSS_ACTION = guestbookAction(CROSS_MESSAGE);

/** Real attacks built from this tab's own session, sent to the live contracts so the
 *  user can watch the contract refuse each one. */
export default function BreakIt({ session }: { session: Active }) {
  const [busy, setBusy] = useState<Attack | null>(null);
  const [res, setRes] = useState<Partial<Record<Attack, Result>>>({});
  const [cross, setCross] = useState<{ seq: number; sig: string } | null>(null);
  const lastVote = typeof window === "undefined" ? null : loadLast("Vote");

  const show = (kind: Attack, result: Result) => setRes((s) => ({ ...s, [kind]: result }));
  const fail = (kind: Attack, text: string, title: string) => {
    show(kind, { kind: "err", text });
    promptAlertFromError(text, title);
  };

  const attack = async (kind: Attack, body: Record<string, unknown>) => {
    setBusy(kind);
    try {
      const r = await post<{ refused: boolean; reason: string }>("/api/break", { kind, ...body });
      if (!r?.ok) fail(kind, r?.error ?? "The request failed.", "Attack request failed");
      else if (!r.refused) fail(kind, "The contract accepted it. That should never happen: please report it.", "Unexpected result");
      else
        show(kind, {
          kind: "ok",
          text: `Refused by the contract: ${r.reason}`,
          detail: "Stellar runs a transaction before it takes it, so this one never reached a ledger and cost nothing.",
        });
    } catch {
      fail(kind, "Could not reach the relayer.", "Relayer error");
    } finally {
      setBusy(null);
    }
  };

  const runCross = async () => {
    const seq = await nextSeq(session.pub).catch(() => null);
    if (seq === null) return fail("cross", SESSION_GONE, "Session unavailable");
    const sig = await signAction(session, CONTRACTS.poll, CROSS_ACTION, seq);
    setCross({ seq, sig });
    await attack("cross", { message: CROSS_MESSAGE, sessionPub: session.pub, seq, sig });
  };

  const rows: { id: Attack; title: string; what: string; rule: string; run: () => void; disabled?: string }[] = [
    {
      id: "replay",
      title: "Replay my sign-in token",
      what: "Sends the exact Google token you just used to login again, as someone who copied it would.",
      rule: "rule 16: each token logs in once",
      run: () => void attack("replay", { token: session.token, sessionPub: session.pub, sessionExpiry: session.exp }),
      disabled: session.token ? undefined : "Sign in again in this tab to try this.",
    },
    {
      id: "reuse",
      title: "Reuse my last vote signature",
      what: "Resends your last vote, same signature and sequence number, as a relayer trying to count it twice.",
      rule: "rule 18: each signature works once",
      run: () =>
        lastVote &&
        void attack("reuse", {
          pollId: Number(lastVote.args[0]),
          option: Number(lastVote.args[1]),
          sessionPub: session.pub,
          seq: lastVote.seq,
          sig: lastVote.sig,
        }),
      disabled: lastVote ? undefined : "Vote in the demo poll first, then come back.",
    },
    {
      id: "cross",
      title: "Spend a poll signature in another contract",
      what: "Your session key signs an action for the poll contract, then it is sent to the guestbook contract instead.",
      rule: "rule 18: the signature names the contract that may use it",
      run: () => void runCross(),
    },
  ];

  return (
    <div id="break" className="panel fade" style={{ marginTop: 24, scrollMarginTop: 90 }}>
      <section className="card" aria-labelledby="break-title">
        <h2 id="break-title" className="hd" style={{ fontSize: 22, margin: "0 0 6px" }}>
          Try to break it
        </h2>
        <p className="muted" style={{ margin: "0 0 16px" }}>
          Each button sends a real attack built from your own session to the live contracts. Watch them refuse it, and see why.
        </p>
        <div style={{ display: "grid", gap: 16 }}>
          {rows.map((r) => {
            const result = res[r.id];
            return (
              <div key={r.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
                  <div style={{ maxWidth: 560 }}>
                    <strong>{r.title}</strong>
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                      {r.what} <span className="mono">({r.rule})</span>
                    </p>
                  </div>
                  <Button variant="dark" disabled={busy !== null || Boolean(r.disabled)} onClick={r.run}>
                    {busy === r.id ? "Sending…" : "Try it"}
                  </Button>
                </div>
                {r.disabled && (
                  <p className="muted" style={{ margin: "8px 0 0", fontSize: 13 }}>
                    {r.disabled}
                  </p>
                )}
                {r.id === "cross" && cross && (
                  <div style={{ marginTop: 12 }}>
                    <SignedBytes callerContract={CONTRACTS.poll} action={CROSS_ACTION} seq={cross.seq} sig={cross.sig} />
                  </div>
                )}
                {result && (
                  <p className={result.kind === "err" ? "notice err" : "notice"} role="status" style={{ marginTop: 12 }}>
                    <span className={result.kind === "ok" ? "ok" : undefined}>{result.text}</span>
                    {result.detail && (
                      <span className="mono muted" style={{ display: "block", fontSize: 12, marginTop: 4 }}>
                        {result.detail}
                      </span>
                    )}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
