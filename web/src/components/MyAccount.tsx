"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { read } from "@/lib/api";
import { CONTRACTS, contractUrl } from "@/lib/config";
import type { Active } from "@/lib/session";
import Button from "@/components/ui/button";

type Me = {
  session: { identity: string; expires: number; nextSeq: number } | null;
  wallet: string | null;
  guestbook: string | null;
  voted: string[];
};

type Step = { done: boolean; title: string; why: string; link?: { href: string; label: string } };

/** Everything the chain holds about this Google identity, read live. */
export default function MyAccount({ session }: { session: Active }) {
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    const r = await read<Me>(`/api/me?pub=${session.pub}`);
    setRefreshing(false);
    if (r?.ok) {
      setMe(r);
      setErr(null);
    } else setErr(r?.error ?? "Could not read the chain.");
  }, [session.pub]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const steps: Step[] = [
    {
      done: true,
      title: "Signed in with Google",
      why: "no wallet, no seed phrase, no fee from you",
      link: session.hash ? { href: `/check?tx=${encodeURIComponent(session.hash)}`, label: "check it yourself" } : undefined,
    },
    {
      done: Boolean(me?.voted.length),
      title: "Voted in a poll",
      why: "one vote per Google account, signed by your session key",
      link: { href: "/poll", label: "vote" },
    },
    {
      done: Boolean(me && me.guestbook !== null),
      title: "Signed the guestbook",
      why: "a second contract trusts the same identity",
      link: { href: "/guestbook", label: "sign" },
    },
    {
      done: Boolean(me && me.wallet !== null),
      title: "Linked a wallet (optional)",
      why: "graduate to self-custody and keep the same identity",
    },
  ];

  return (
    <div className="panel fade">
      <section className="card" aria-labelledby="me-title" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h2 id="me-title" className="hd" style={{ fontSize: 22, margin: 0 }}>
            What the chain knows about you
          </h2>
          <Button variant="dark" size="sm" disabled={refreshing} onClick={() => void load()}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>

        {err && <p className="notice err">{err}</p>}
        {!me && !err && <p className="muted">Reading the chain…</p>}
        {me && !me.session && <p className="notice">No live session for this key on chain. Sign in again.</p>}

        {me?.session && (
          <>
            <ol className="checks journey" aria-label="Your journey, from no wallet to your own wallet">
              {steps.map(({ done, title, why, link }, i) => (
                <li key={title}>
                  <span className={done ? "ok" : "muted"} aria-label={done ? "done" : "not yet"}>
                    {done ? "✓" : "○"}
                  </span>
                  <span className="rule">step {i + 1}</span>
                  <span>
                    {title}
                    <span className="val">
                      {why}
                      {link && (
                        <>
                          {" · "}
                          {/* Full page loads: /check needs its own Content-Security-Policy. */}
                          <a href={link.href}>{link.label}</a>
                        </>
                      )}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="muted" style={{ margin: 0 }}>
              Anyone can see this record on the <a href={`/verify?q=${me.session.identity}`}>public proof page</a>.
            </p>
            <dl className="kv" style={{ margin: 0 }}>
              <dt>Identity</dt>
              <dd>{me.session.identity}</dd>
              <dt>Session key</dt>
              <dd>{session.pub}</dd>
              <dt>Actions signed</dt>
              <dd>
                {me.session.nextSeq} (the next one must use sequence {me.session.nextSeq})
              </dd>
              <dt>Linked wallet</dt>
              <dd>{me.wallet ?? "none"}</dd>
              <dt>Voted in</dt>
              <dd>{me.voted.length ? me.voted.join("; ") : <Link href="/poll">no poll yet</Link>}</dd>
              <dt>Guestbook</dt>
              <dd>{me.guestbook ? `“${me.guestbook}”` : <Link href="/guestbook">not signed yet</Link>}</dd>
              <dt>Never on chain</dt>
              <dd className="ok">your email, name and photo</dd>
              <dt>Public on chain</dt>
              <dd>
                Google&apos;s account number for you (<span className="mono">sub</span>) in the login transaction, so this identity is a
                pseudonym, not anonymous
              </dd>
            </dl>

            <dl className="cp-stats">
              <div>
                <dt>Next nonce seq</dt>
                <dd>{me.session.nextSeq}</dd>
              </div>
              <div>
                <dt>Polls voted</dt>
                <dd className={me.voted.length ? "ok" : ""}>{me.voted.length}</dd>
              </div>
              <div>
                <dt>Guestbook</dt>
                <dd className={me.guestbook ? "ok" : ""}>{me.guestbook ? "signed" : "open"}</dd>
              </div>
              <div>
                <dt>Linked wallet</dt>
                <dd className={me.wallet ? "ok" : ""}>{me.wallet ? "linked" : "none"}</dd>
              </div>
            </dl>
          </>
        )}

        <p className="muted" style={{ fontSize: 13, margin: "auto 0 0", paddingTop: me?.session ? 4 : 0 }}>
          Read live with <span className="mono">session</span>, <span className="mono">link_of</span>, <span className="mono">vote_of</span>{" "}
          and <span className="mono">entry</span>. Anyone can check the same data on{" "}
          <a href={contractUrl(CONTRACTS.login)} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
            the explorer
          </a>
          .
        </p>
      </section>
    </div>
  );
}
