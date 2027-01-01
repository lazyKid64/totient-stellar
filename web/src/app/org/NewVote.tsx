"use client";

import { useEffect, useState } from "react";
import Notice, { type Note } from "@/components/Notice";
import Button from "@/components/ui/button";
import { signInHref } from "@/lib/returnto";
import type { Active } from "@/lib/session";
import InviteLinks from "./InviteLinks";
import VoteForm, { type MadeLinks } from "./VoteForm";

// The links just made, kept in this tab so a reload does not lose them.
const LINKS = "totient.orgLinks";

/** Opens a vote, then hands over its invite links. */
export default function NewVote({ session, onCreated }: { session: Active | null; onCreated: () => void }) {
  const [note, setNote] = useState<Note | null>(null);
  const [links, setLinks] = useState<MadeLinks | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const v = sessionStorage.getItem(LINKS);
        if (v) setLinks(JSON.parse(v));
      } catch {
        // nothing saved
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const made = (m: MadeLinks, text: string) => {
    setLinks(m);
    try {
      sessionStorage.setItem(LINKS, JSON.stringify(m));
    } catch {
      // too large or blocked: the links stay on the page
    }
    setNote({ kind: "ok", text });
    onCreated();
  };

  return (
    <section className="card" aria-labelledby="new-h">
      <h2 id="new-h" className="hd" style={{ fontSize: 24, margin: 0 }}>
        Open a vote
      </h2>
      {session ? (
        <VoteForm onMade={made} />
      ) : (
        <div style={{ display: "grid", gap: 16, justifyItems: "start", marginTop: 12 }}>
          <p className="muted" style={{ margin: 0 }}>
            Sign in first. You need no wallet and pay no fee.
          </p>
          <Button href={signInHref("/org")}>Sign in with Google</Button>
        </div>
      )}
      <Notice note={note} style={{ marginTop: 16 }} />
      {links && <InviteLinks key={links.urls[0]} links={links} onBlocked={(text) => setNote({ kind: "err", text })} />}
    </section>
  );
}
