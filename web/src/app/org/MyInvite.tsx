"use client";

import { useCallback, useEffect, useState } from "react";
import { ed25519 } from "@noble/curves/ed25519.js";
import Notice, { type Note } from "@/components/Notice";
import Button from "@/components/ui/button";
import { read } from "@/lib/api";
import { NETWORK_ID, CONTRACTS } from "@/lib/config";
import { fromHex, toHex } from "@/lib/encoding";
import { type Invite, inviteMessage, orgVoteAction } from "@/lib/org";
import { signInHref } from "@/lib/returnto";
import { type Active, loadActive, signNext } from "@/lib/session";
import { type Ballot, Closing, relayOrg, Tally } from "./ballot";

type MyInviteProps = { invite: Invite; session: Active | null; onVoted: () => void };

/** The vote behind an invite link, with its one chance to vote. */
export default function MyInvite({ invite, session, onVoted }: MyInviteProps) {
  const [state, setState] = useState<{ ballot: Ballot; used: boolean } | null>(null);
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  const load = useCallback(async () => {
    const r = await read<{ ballot: Ballot; used: boolean }>(`/api/org?id=${invite.ballot}&index=${invite.index}`);
    if (r?.ok) setState({ ballot: r.ballot, used: r.used });
    else setNote({ kind: "err", text: r?.error ?? "Could not read this vote from the chain." });
  }, [invite]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const vote = async () => {
    const s = loadActive();
    if (!s || choice === null) return;
    setBusy(true);
    setNote(null);
    try {
      const sk = fromHex(invite.sk);
      const r = await relayOrg({
        mode: "vote",
        id: invite.ballot,
        option: choice,
        index: invite.index,
        invitePub: toHex(ed25519.getPublicKey(sk)),
        proof: invite.proof,
        inviteSig: toHex(ed25519.sign(inviteMessage(NETWORK_ID, CONTRACTS.org, invite.ballot, invite.index, s.identity), sk)),
        ...(await signNext(s, CONTRACTS.org, orgVoteAction(invite.ballot, choice, invite.index))),
      });
      setNote({ kind: "ok", text: `Your vote is counted in ledger ${r.ledger.toLocaleString()}. This link can't be used again.` });
      await load();
      onVoted();
    } catch (e) {
      setNote({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const b = state?.ballot;
  return (
    <section className="card" aria-labelledby="invite-h">
      <h2 id="invite-h" className="hd" style={{ fontSize: 24, margin: 0, overflowWrap: "anywhere" }}>
        {b ? b.question : "Your invite"}
      </h2>
      {!b && !note && <p className="muted">Reading your invite…</p>}
      {b && (
        <>
          <p className="muted" style={{ overflowWrap: "anywhere" }}>
            From {b.org}. You hold one of {b.invites} invites. <Closing b={b} />
          </p>
          {!state.used && b.open ? (
            session ? (
              <>
                <fieldset style={{ border: 0, padding: 0, margin: "16px 0", display: "grid", gap: 10 }}>
                  <legend className="muted" style={{ padding: 0, marginBottom: 10 }}>
                    Choose one
                  </legend>
                  {b.options.map((o, i) => (
                    <label key={i} style={{ display: "flex", gap: 10, alignItems: "center", overflowWrap: "anywhere" }}>
                      <input type="radio" name="choice" checked={choice === i} onChange={() => setChoice(i)} disabled={busy} />
                      {o}
                    </label>
                  ))}
                </fieldset>
                <Button disabled={busy || choice === null} onClick={() => void vote()}>
                  {busy ? "Voting…" : "Vote"}
                </Button>
              </>
            ) : (
              <Button href={signInHref("/org")}>Sign in with Google to vote</Button>
            )
          ) : (
            <>
              {state.used && note?.kind !== "ok" && <p className="notice">This invite was already used.</p>}
              <Tally b={b} />
            </>
          )}
          <p className="muted" style={{ fontSize: 14, margin: "16px 0 0" }}>
            The organiser&apos;s name and domain are not verified. Votes are public on the chain. If the organiser remembers who got this
            link, they can see how you voted. The organiser makes every link, so they could also vote with unused ones, and anyone can pass
            a link on: treat results as a poll among people the organiser trusts, not a secure election.
          </p>
        </>
      )}
      <Notice note={note} style={{ marginTop: 16 }} />
    </section>
  );
}
