"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import LinkWallet from "@/components/LinkWallet";
import LoginChecks from "@/components/LoginChecks";
import Button from "@/components/ui/button";
import { promptAlertFromError } from "@/lib/alert";
import { CONTRACTS, contractUrl, txUrl } from "@/lib/config";
import { peek } from "@/lib/oauth";
import { type Active, keyKind, logoutOnChain, signOut } from "@/lib/session";
import { fmtXlm } from "@/lib/xlm";
import Steps from "./Steps";

type SignedInProps = {
  session: Active;
  /** Whether the contract knows this session; undefined while checking. */
  onChain?: boolean;
  notice?: string;
  /** Open the wallet-link step right away. */
  autoLink: boolean;
  onLogoutFailed: (message: string) => void;
};

/** The main card once signed in: the session, and what to do with it. */
export default function SignedIn({ session, onChain, notice, autoLink, onLogoutFailed }: SignedInProps) {
  const router = useRouter();
  const forget = () => {
    signOut();
    router.push("/");
  };
  const logout = async () => {
    try {
      await logoutOnChain(session);
      forget();
    } catch (e) {
      promptAlertFromError(e, "On-chain sign out failed");
      onLogoutFailed((e as Error).message);
    }
  };
  return (
    <>
      <Steps at={4} />
      <dl className="kv" style={{ marginTop: 24 }}>
        <dt>Identity</dt>
        <dd title={session.identity}>{short(session.identity, 12)}</dd>
        <dt>Session key</dt>
        <dd title={session.pub}>{short(session.pub, 12)}</dd>
        <dt>Key held as</dt>
        <dd>{keyKind(session)}</dd>
        <dt>Expires in</dt>
        <dd>
          <Countdown until={session.exp} />
        </dd>
        {session.hash && (
          <>
            <dt>Login tx</dt>
            <dd title={session.hash}>
              {short(session.hash, 10)} · ledger {session.ledger.toLocaleString()} ·{" "}
              {/* A full page load, so /check gets its own policy that may reach Google. */}
              <a href={`/check?tx=${encodeURIComponent(session.hash)}`}>check it yourself</a>
            </dd>
            <dt>Fee, paid for you</dt>
            <dd>
              {fmtXlm(session.fee)} ·{" "}
              <a href={txUrl(session.hash)} target="_blank" rel="noreferrer">
                see the transaction
              </a>
            </dd>
          </>
        )}
        <dt>On chain</dt>
        <dd className={onChain === false ? "bad" : "ok"}>
          {onChain === undefined ? "checking…" : onChain ? "session found in the login contract" : "not found"}
        </dd>
      </dl>

      <div className="btns" style={{ marginTop: 24 }}>
        <Button variant="dark" href={contractUrl(CONTRACTS.login)} target="_blank" rel="noreferrer">
          View the contract
        </Button>
        <Button href="/poll">Vote in the demo poll</Button>
        <Button variant="dark" onClick={() => void logout()}>
          Sign out on chain
        </Button>
        <Button variant="dark" onClick={forget}>
          Forget this session
        </Button>
      </div>
      {notice && (
        <p className="notice" role="status" style={{ marginTop: 16 }}>
          {notice}
        </p>
      )}
      <LinkWallet optional autoStart={autoLink} />
      <SessionLinks />
    </>
  );
}

/** Every rule the login passed, recomputed in the browser from its token. */
export function WhatTheChainChecked({ session }: { session: Active }) {
  if (!session.token) return null;
  return (
    <div className="panel fade" style={{ marginTop: 24 }}>
      <section className="card" aria-labelledby="checks-title">
        <h2 id="checks-title" className="hd" style={{ fontSize: 22, margin: "0 0 6px" }}>
          What the chain checked
        </h2>
        <p className="muted" style={{ margin: "0 0 12px", fontSize: 14 }}>
          Your login transaction passed every rule below inside the contract
          {session.ledger ? ` (ledger ${session.ledger.toLocaleString()})` : ""}. Each value is recomputed here from public data so you can
          see what was checked.
        </p>
        <LoginChecks token={session.token} pub={session.pub} exp={session.exp} identity={session.identity} />
        <details className="checks" style={{ marginTop: 12, display: "block" }}>
          <summary>The token Google gave this tab, decoded</summary>
          <Claims token={session.token} />
        </details>
      </section>
    </div>
  );
}

/** Other contracts and pages that accept this session, as equal buttons. */
function SessionLinks() {
  return (
    <nav aria-labelledby="links-title" style={{ marginTop: 32, borderTop: "1px solid var(--line)", paddingTop: 24 }}>
      <h2 id="links-title" className="hd" style={{ fontSize: 22, margin: "0 0 16px" }}>
        Use this session across contracts
      </h2>
      <div className="btns">
        <Button variant="dark" href="/account">
          Totient Account
        </Button>
        <Button variant="dark" href="/guestbook">
          Guestbook
        </Button>
        <Button variant="dark" href="/lab">
          Attack Lab
        </Button>
        <Button variant="dark" href="/fees">
          Fees and limits
        </Button>
      </div>
    </nav>
  );
}

/** Header and claims of an ID token, for display. Nothing here is secret:
 *  the same token is in the public login transaction. */
function Claims({ token }: { token: string }) {
  const d = peek(token);
  if (!d) return null;
  const rows = [...Object.entries(d.header).map(([k, v]) => ["header." + k, v] as const), ...Object.entries(d.payload)];
  return (
    <dl className="kv" style={{ marginTop: 8 }}>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt>{k}</dt>
          <dd>{typeof v === "string" ? short(v, 22) : String(v)}</dd>
        </div>
      ))}
      <dt>signature</dt>
      <dd>{short(token.split(".")[2] ?? "", 16)} (256 bytes, RS256)</dd>
    </dl>
  );
}

/** The start and end of a long hash or key. */
function short(h: string, n = 10) {
  return h.length > 2 * n ? `${h.slice(0, n)}…${h.slice(-n)}` : h;
}

/** Minutes and seconds left until a time in Unix seconds. */
function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, until - now);
  return (
    <span>
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </span>
  );
}
