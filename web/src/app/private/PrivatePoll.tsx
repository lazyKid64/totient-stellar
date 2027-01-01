"use client";

import { useCallback, useEffect, useState } from "react";
import Notice, { type Note } from "@/components/Notice";
import ShareOfVotes from "@/components/ShareOfVotes";
import Button from "@/components/ui/button";
import { promptAlertFromError } from "@/lib/alert";
import { read, type Receipt, send, where } from "@/lib/api";
import { CONTRACTS } from "@/lib/config";
import { voteAction } from "@/lib/encoding";
import { signNext } from "@/lib/session";
import type { PrivateSession } from "@/lib/zk/session";

type Poll = { id: number; question: string; options: string[]; counts: number[]; open: boolean };

/** The polls that accept private sign-ins only. */
export default function PrivatePoll({ session }: { session: PrivateSession | null }) {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<(Note & { poll: number }) | null>(null);

  const refresh = useCallback(async () => {
    const r = await read<{ polls: Poll[] }>("/api/polls?private=1");
    if (r?.ok) setPolls(r.polls);
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const every = setInterval(() => void refresh(), 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [refresh]);

  const vote = async (poll: number, option: number) => {
    if (!session) return;
    setBusy(true);
    setNote(null);
    try {
      const signed = await signNext(session, CONTRACTS.privatePoll, voteAction(poll, option), undefined, "privateLogin");
      const r = await send<Receipt>("/api/vote", { private: true, pollId: poll, option, ...signed }, "The vote failed.");
      setNote({ poll, kind: "ok", text: `Vote counted ${where(r)}. The poll knows that one Google account voted, and not which one.` });
      await refresh();
    } catch (e) {
      const text = (e as Error).message;
      setNote({ poll, kind: "err", text });
      promptAlertFromError(text, "Vote refused");
    } finally {
      setBusy(false);
    }
  };

  return polls.map((p) => {
    const total = p.counts.reduce((a, b) => a + b, 0);
    return (
      <section key={p.id} className="card fade" aria-labelledby={`private-${p.id}`} style={{ marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "baseline" }}>
          <h2 id={`private-${p.id}`} className="hd" style={{ fontSize: 22, margin: 0 }}>
            {p.question}
          </h2>
          <span className="pill">
            {p.open ? "private poll" : "closed"} · {total} vote{total === 1 ? "" : "s"}
          </span>
        </div>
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
                <Button
                  variant="dark"
                  size="sm"
                  disabled={!session || !p.open || busy}
                  onClick={() => vote(p.id, i)}
                  aria-label={`Vote privately for ${o}`}
                >
                  Vote
                </Button>
              </li>
            );
          })}
        </ul>
        {!session && (
          <p className="muted" style={{ margin: "16px 0 0", fontSize: 14 }}>
            Sign in privately above to vote.
          </p>
        )}
        {note?.poll === p.id && <Notice note={note} style={{ marginTop: 16 }} />}
      </section>
    );
  });
}
