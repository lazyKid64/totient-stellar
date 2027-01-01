"use client";

import { useCallback, useEffect, useState } from "react";
import BreakIt from "@/components/BreakIt";
import ChainPreview from "@/components/ChainPreview";
import LinkWallet, { finishLink } from "@/components/LinkWallet";
import MyAccount from "@/components/MyAccount";
import NightHead from "@/components/NightHead";
import RelayerStrip from "@/components/RelayerStrip";
import Button from "@/components/ui/button";
import { promptAlertFromError } from "@/lib/alert";
import { post, type Receipt } from "@/lib/api";
import { NETWORK_NAME } from "@/lib/config";
import { googleAuthUrl, parseReturn } from "@/lib/oauth";
import { rememberFromLocation, takeReturn } from "@/lib/returnto";
import { PRIVATE_STATE } from "@/lib/zk/session";
import { type Active, loadActive, newPending, nonceFor, SESSION_EVENT, saveActive, takePending } from "@/lib/session";
import GoogleMark from "./GoogleMark";
import SignedIn, { WhatTheChainChecked } from "./SignedIn";
import Steps from "./Steps";

/** Where the person is between "not signed in" and "signed in". */
type Phase =
  | { kind: "loading" }
  | { kind: "idle"; notice?: string }
  | { kind: "working"; step: number }
  | { kind: "in"; session: Active; onChain?: boolean; notice?: string }
  | { kind: "error"; message: string };

/** The sign-in page: starts a Google sign-in, handles its answer, and shows
 *  the session it opened. */
export default function SignIn() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [autoLink, setAutoLink] = useState(false);

  const fail = useCallback((message: string, title: string) => {
    promptAlertFromError(message, title);
    setPhase({ kind: "error", message });
  }, []);

  // Google's answer is back: log in with it, or link a wallet.
  const finish = useCallback(
    async (idToken: string, state: string) => {
      const pending = takePending();
      if (!pending || pending.state !== state) {
        return fail("This sign-in did not start in this tab, so it was ignored. Please try again.", "Sign-in blocked");
      }
      if (pending.link) {
        // A wallet-link sign-in: the wallet sends the token itself.
        const a = loadActive();
        try {
          const notice = await finishLink(pending.link, idToken, pending.pub, pending.exp);
          setPhase(a ? { kind: "in", session: a, onChain: true, notice } : { kind: "idle", notice });
        } catch (e) {
          fail((e as Error).message, "Wallet link failed");
        }
        return;
      }
      setPhase({ kind: "working", step: 2 });
      const login = { token: idToken, sessionPub: pending.pub, sessionExpiry: pending.exp };
      const r = await post<Receipt & { identity: string }>("/api/login", login).catch(() => null);
      if (!r?.ok) return fail(r?.error ?? "Could not reach the relayer.", "Sign-in refused");
      const session: Active = {
        ...(pending.sk ? { sk: pending.sk } : {}),
        pub: pending.pub,
        exp: pending.exp,
        identity: r.identity,
        hash: r.hash,
        ledger: r.ledger,
        fee: r.fee,
        token: idToken,
      };
      saveActive(session);
      const back = takeReturn();
      setPhase({ kind: "in", session, onChain: true, ...(back ? { notice: `Signed in. Taking you back to ${back}…` } : {}) });
      if (back) setTimeout(() => window.location.assign(back), 1500);
    },
    [fail],
  );

  // Reads browser-only state (URL fragment, sessionStorage) once after mount.
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      await Promise.resolve();
      if (cancelled) return;
      // Google returns every sign-in here. The private ones have their own page,
      // which needs a full load to get the headers that proving needs.
      if (new URLSearchParams(window.location.hash.slice(1)).get("state")?.startsWith(PRIVATE_STATE)) {
        return window.location.replace(`/private${window.location.hash}`);
      }
      const ret = parseReturn(window.location.hash);
      if (ret) {
        history.replaceState(null, "", window.location.pathname);
        if ("error" in ret) {
          takePending();
          fail(ret.error === "access_denied" ? "Sign-in was cancelled." : `Google returned: ${ret.error}`, "Sign-in cancelled");
        } else {
          void finish(ret.idToken, ret.state);
        }
        return;
      }
      const wantsLink = new URLSearchParams(window.location.search).get("link") === "wallet";
      if (wantsLink) {
        history.replaceState(null, "", window.location.pathname);
        setAutoLink(true);
      }
      const a = loadActive();
      if (!a) {
        setPhase({ kind: "idle" });
        return;
      }
      setPhase({ kind: "in", session: a });
      // Left as "checking…" when the answer can't be read.
      const r = await fetch(`/api/session?pub=${a.pub}`)
        .then((x) => x.json())
        .catch(() => undefined);
      if (r === undefined || cancelled) return;
      setPhase({ kind: "in", session: a, onChain: Boolean(r?.ok && r.session?.identity === a.identity) });
    };
    void init();
    const onSession = () => {
      const cur = loadActive();
      setPhase((prev) => {
        return !cur && prev.kind === "in" ? { kind: "idle", notice: "Signed out." } : prev;
      });
    };
    window.addEventListener(SESSION_EVENT, onSession);
    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_EVENT, onSession);
    };
  }, [fail, finish]);

  const start = async () => {
    setPhase({ kind: "working", step: 1 });
    const p = await newPending();
    rememberFromLocation();
    window.location.assign(googleAuthUrl(`${window.location.origin}/app`, nonceFor(p), p.state));
  };

  return (
    <>
      <NightHead>
        <div className="page-banner" style={{ marginBottom: 32 }}>
          {phase.kind !== "in" && (
            <p className="kicker">
              <i aria-hidden="true" /> Verified inside a Stellar contract on {NETWORK_NAME}
            </p>
          )}
          <h1 className="hd signin-title">{phase.kind === "in" ? "You're signed in on chain" : "Sign in with Google"}</h1>
          <p className="muted page-banner__desc" style={{ margin: "0 0 28px" }}>
            {phase.kind === "in"
              ? "This tab holds a session key that the contract accepts until it expires. No wallet was needed."
              : "No wallet and no seed phrase. Google signs a token, and the Stellar contract checks that signature itself."}
          </p>
          {phase.kind === "idle" && (
            <Button size="lg" icon={<GoogleMark />} onClick={() => void start()}>
              Continue with Google
            </Button>
          )}
        </div>
      </NightHead>
      <div className="signin-grid">
        <div className="panel fade">
          <section className="card signin-main" aria-live="polite">
            {phase.kind === "loading" && <p className="muted">Loading…</p>}

            {phase.kind === "idle" && (
              <>
                <ul className="facts" aria-label="At a glance">
                  <li>
                    <b>0</b> wallets or seed phrases
                  </li>
                  <li>
                    <b>1</b> transaction to sign in
                  </li>
                  <li>
                    <b>2048</b>-bit RSA, checked on chain
                  </li>
                </ul>
                <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>
                  Totient asks Google for <span className="mono">openid</span> only, so no email, name or photo goes on chain. Google&apos;s
                  account number for you (<span className="mono">sub</span>) is public in the login transaction: your identity is a
                  pseudonym, not anonymous.
                </p>
                {phase.notice && (
                  <p className="notice" role="status" style={{ marginTop: 14 }}>
                    {phase.notice}
                  </p>
                )}
                <LinkWallet autoStart={autoLink} />
              </>
            )}

            {phase.kind === "working" && <Steps at={phase.step} />}

            {phase.kind === "in" && (
              <SignedIn
                session={phase.session}
                onChain={phase.onChain}
                notice={phase.notice}
                autoLink={autoLink}
                onLogoutFailed={(notice) => setPhase({ kind: "in", session: phase.session, onChain: true, notice })}
              />
            )}

            {phase.kind === "error" && (
              <>
                <p className="notice err" role="alert">
                  {phase.message}
                </p>
                <Button variant="dark" style={{ marginTop: 16 }} onClick={() => setPhase({ kind: "idle" })}>
                  Try again
                </Button>
              </>
            )}
          </section>
        </div>

        {phase.kind === "in" ? <MyAccount session={phase.session} /> : <ChainPreview running={phase.kind === "working"} />}
      </div>
      {phase.kind === "in" && (
        <>
          <WhatTheChainChecked session={phase.session} />
          <BreakIt session={phase.session} />
        </>
      )}
      <RelayerStrip />
    </>
  );
}
