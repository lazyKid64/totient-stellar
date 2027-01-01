"use client";

import { useCallback, useEffect, useState } from "react";
import RelayerStrip from "@/components/RelayerStrip";
import { read } from "@/lib/api";
import { CONTRACTS, contractUrl } from "@/lib/config";
import { type Invite, parseInvite } from "@/lib/org";
import { useSession } from "@/lib/useSession";
import { type Ballot, Closing, Tally } from "./ballot";
import MyInvite from "./MyInvite";
import NewVote from "./NewVote";

// The invite, kept in this tab so it survives the Google sign-in.
const INVITE = "totient.invite";

/** The invite in the address bar, or the one opened earlier in this tab. */
function readInvite(): Invite | null {
  const fresh = parseInvite(window.location.hash);
  try {
    if (fresh) {
      sessionStorage.setItem(INVITE, window.location.hash);
      history.replaceState(null, "", window.location.pathname);
      return fresh;
    }
    return parseInvite(sessionStorage.getItem(INVITE) ?? "");
  } catch {
    return fresh;
  }
}

/** The invite you opened, the form for a new vote, and every vote on chain. */
export default function OrgVotes() {
  const [session] = useSession();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [ballots, setBallots] = useState<Ballot[] | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const r = await read<{ ballots: Ballot[] }>("/api/org");
    if (r?.ok) {
      setBallots(r.ballots);
      setError("");
    } else setError(r?.error ?? "Could not load the votes.");
  }, []);

  useEffect(() => {
    const open = () => setInvite(readInvite());
    const t = setTimeout(() => {
      open();
      void refresh();
    }, 0);
    window.addEventListener("hashchange", open);
    return () => {
      clearTimeout(t);
      window.removeEventListener("hashchange", open);
    };
  }, [refresh]);

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {invite && <MyInvite key={`${invite.ballot}.${invite.index}`} invite={invite} session={session} onVoted={() => void refresh()} />}
      <NewVote session={session} onCreated={() => void refresh()} />
      <section className="card" aria-labelledby="all-h">
        <h2 id="all-h" className="hd" style={{ fontSize: 24, margin: 0 }}>
          Votes on chain
        </h2>
        {error && <p className="notice err">{error}</p>}
        {!error && !ballots && <p className="muted">Loading votes from chain…</p>}
        {ballots?.length === 0 && <p className="muted">No votes yet.</p>}
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {ballots?.map((b) => (
            <li key={b.id} style={{ borderTop: "1px solid var(--line)", padding: "20px 0", marginTop: 20 }}>
              <strong style={{ overflowWrap: "anywhere" }}>{b.question}</strong>
              <div className="muted" style={{ fontSize: 14, overflowWrap: "anywhere" }}>
                {b.org}. <Closing b={b} />
              </div>
              <Tally b={b} />
            </li>
          ))}
        </ul>
        <p style={{ marginBottom: 0 }}>
          <a href={contractUrl(CONTRACTS.org)} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
            Open the contract on the explorer
          </a>
        </p>
      </section>
      <RelayerStrip />
    </div>
  );
}
