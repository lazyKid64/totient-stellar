"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Notice, { type Note } from "@/components/Notice";
import RelayerStrip from "@/components/RelayerStrip";
import ShareOfVotes from "@/components/ShareOfVotes";
import SharePoll from "@/components/SharePoll";
import SignedBytes from "@/components/SignedBytes";
import Button from "@/components/ui/button";
import { WALLET_MISSING, callWithWallet, connectWallet, hasWallet } from "@/lib/wallet";
import { promptAlertFromError } from "@/lib/alert";
import { read, type Receipt, send, where } from "@/lib/api";
import { CONTRACTS } from "@/lib/config";
import { voteAction } from "@/lib/encoding";
import { signInHref } from "@/lib/returnto";
import { loadActive, saveLast, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";

type Poll = { id: number; question: string; options: string[]; counts: number[]; closes: number; open: boolean };
type Trace = { action: string; seq: number; sig: string };

/** Every poll, with a vote button per option. */
export default function Polls() {
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [session, syncSession] = useSession();
  const [busy, setBusy] = useState<number | null>(null);
  const [note, setNote] = useState<(Note & { pollId: number }) | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [trace, setTrace] = useState<(Trace & { pollId: number }) | null>(null);

  const refresh = useCallback(async () => {
    const b = await read<{ polls: Poll[] }>("/api/polls");
    if (b?.ok) {
      setPolls(b.polls);
      setLoadError(null);
    } else setLoadError(b?.error ?? "Could not load the polls.");
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const every = setInterval(() => void refresh(), 10_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [refresh]);

  // A shared link (/poll#poll-N) scrolls to its poll once the polls load.
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !polls?.length) return;
    const m = /^#poll-(\d+)$/.exec(window.location.hash);
    if (!m) return;
    scrolled.current = true;
    document.getElementById(`poll-${m[1]}`)?.scrollIntoView({ block: "start" });
  }, [polls]);

  /** Runs one vote, and shows its result under the poll. */
  const run = async (pollId: number, errorTitle: string, action: () => Promise<string>) => {
    setBusy(pollId);
    setNote(null);
    setTrace(null);
    try {
      setNote({ pollId, kind: "ok", text: await action() });
      await refresh();
      return true;
    } catch (e) {
      const text = (e as Error).message;
      setNote({ pollId, kind: "err", text });
      promptAlertFromError(text, errorTitle);
    } finally {
      setBusy(null);
    }
  };

  const vote = async (p: Poll, option: number) => {
    const s = loadActive();
    if (!s) return syncSession();
    return run(p.id, "Vote refused", async () => {
      const action = voteAction(p.id, option);
      const signed = await signNext(s, CONTRACTS.poll, action);
      const { seq, sig } = signed;
      setTrace({ pollId: p.id, action, seq, sig });
      const r = await send<Receipt>("/api/vote", { pollId: p.id, option, ...signed }, "The vote failed.");
      saveLast({ contract: CONTRACTS.poll, fn: "Vote", args: [String(p.id), String(option)], action, seq, sig });
      return `Vote counted ${where(r)}. The poll contract asked the login contract who signed it, and got your identity back. Try reusing this signature on the Sign in page.`;
    });
  };

  const voteWithWallet = async (p: Poll, option: number) => {
    if (!(await hasWallet())) {
      promptAlertFromError(WALLET_MISSING);
      return setNote({ pollId: p.id, kind: "err", text: WALLET_MISSING });
    }
    return run(p.id, "Wallet vote refused", async () => {
      await callWithWallet(await connectWallet(), {
        contract: "poll",
        fn: "vote_with_wallet",
        args: [p.id, option],
      });
      return "Vote recorded from your linked wallet: the poll contract looked up its Google identity with identity_of.";
    });
  };

  if (loadError) return <p className="notice err">{loadError}</p>;
  if (!polls) return <p className="muted">Loading polls from chain…</p>;
  if (polls.length === 0) return <p className="notice">No polls yet.</p>;

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {!session && (
        <p className="notice">
          <Link
            href={signInHref(typeof window === "undefined" ? "/poll" : window.location.pathname + window.location.hash)}
            style={{ textDecoration: "underline" }}
          >
            Sign in with Google
          </Link>{" "}
          to vote. Results are public either way.
        </p>
      )}
      {polls.map((p) => {
        const total = p.counts.reduce((a, b) => a + b, 0);
        return (
          <div key={p.id} className="panel fade">
            <section className="card" aria-labelledby={`poll-${p.id}`}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "baseline" }}>
                <h2 id={`poll-${p.id}`} className="hd" style={{ fontSize: 24, margin: 0 }}>
                  {p.question}
                </h2>
                <span className="pill">
                  {p.open ? "open" : "closed"} · {total} vote{total === 1 ? "" : "s"}
                </span>
              </div>
              <SharePoll id={p.id} question={p.question} />
              <ul style={{ listStyle: "none", padding: 0, margin: "20px 0 0", display: "grid", gap: 12 }}>
                {p.options.map((o, i) => {
                  const pct = total ? Math.round((p.counts[i] / total) * 100) : 0;
                  return (
                    <li key={o} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "center" }}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}>
                          <span>{o}</span>
                          <span className="mono muted">
                            {p.counts[i]} · {pct}%
                          </span>
                        </div>
                        <ShareOfVotes pct={pct} />
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <Button
                          variant="dark"
                          size="sm"
                          disabled={!session || !p.open || busy !== null}
                          sentLabel="Voted"
                          onClick={() => vote(p, i)}
                          aria-label={`Vote for ${o}`}
                        >
                          {busy === p.id ? "…" : "Vote"}
                        </Button>
                        <Button
                          variant="dark"
                          size="sm"
                          disabled={!p.open || busy !== null}
                          sentLabel="Voted"
                          onClick={() => voteWithWallet(p, i)}
                          title="Vote directly using a wallet linked to your Google identity"
                          aria-label={`Vote with linked wallet for ${o}`}
                        >
                          Wallet
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {trace?.pollId === p.id && (
                <div className="trace">
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                    What your session key signed for this vote:
                  </p>
                  <SignedBytes callerContract={CONTRACTS.poll} action={trace.action} seq={trace.seq} sig={trace.sig} />
                </div>
              )}
              {note?.pollId === p.id && <Notice note={note} style={{ marginTop: 16 }} />}
            </section>
          </div>
        );
      })}
      <RelayerStrip />
    </div>
  );
}
