"use client";

import { useEffect, useState } from "react";
import ShareOfVotes from "@/components/ShareOfVotes";
import { send } from "@/lib/api";
import { timeLeft } from "@/lib/org";
import { showDate } from "./ClosesAt";

/** One vote, as the contract reports it. `closes` is in Unix seconds. */
export type Ballot = {
  id: number;
  org: string;
  question: string;
  options: string[];
  counts: number[];
  invites: number;
  closes: number;
  open: boolean;
};
/** Sends a vote or a new ballot to the chain. */
export const relayOrg = (body: object) => send<{ id: number; ledger: number }>("/api/org", body, "The relayer did not send this.");

/** The time, refreshed every 30 s. 0 before the page has loaded. */
function useNow(): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const every = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, []);
  return now;
}

/** When a vote closes or closed, as a sentence. */
export function Closing({ b }: { b: Ballot }) {
  const now = useNow();
  // The chain counts from its own clock, a few seconds behind: show the minute the organiser chose.
  const at = showDate(Math.round(b.closes / 60) * 60_000);
  if (!b.open) return <>Closed {at}.</>;
  return (
    <>
      Closes {at}
      {now > 0 && ` (${timeLeft(b.closes * 1000, now)})`}.
    </>
  );
}

/** "Yes won with 3 votes." once a vote is closed. */
function outcome(b: Ballot): string {
  const top = Math.max(...b.counts);
  if (!top) return "Nobody voted.";
  const won = b.options.filter((_, i) => b.counts[i] === top);
  return won.length > 1 ? `Tied: ${won.join(", ")}.` : `${won[0]} won with ${top} ${top === 1 ? "vote" : "votes"}.`;
}

/** The votes for each option, and the turnout. */
export function Tally({ b }: { b: Ballot }) {
  const total = b.counts.reduce((a, c) => a + c, 0);
  const turnout = Math.round((total / b.invites) * 100);
  return (
    <>
      {!b.open && <p style={{ margin: "14px 0 0", overflowWrap: "anywhere" }}>{outcome(b)}</p>}
      <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "grid", gap: 12 }}>
        {b.options.map((o, i) => {
          const pct = total ? Math.round((b.counts[i] / total) * 100) : 0;
          return (
            <li key={i}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, marginBottom: 6 }}>
                <span style={{ overflowWrap: "anywhere" }}>{o}</span>
                <span className="muted">
                  {b.counts[i]} ({pct}%)
                </span>
              </div>
              <ShareOfVotes pct={pct} />
            </li>
          );
        })}
      </ul>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 18, fontSize: 14 }}>
        <span className="muted" style={{ flex: "none" }}>
          Turnout {total} of {b.invites} ({turnout}%)
        </span>
        <div style={{ flex: 1, height: 4, borderRadius: 2, background: "var(--line)" }} aria-hidden="true">
          <div style={{ width: `${turnout}%`, height: "100%", borderRadius: 2, background: "var(--mark)" }} />
        </div>
      </div>
    </>
  );
}
