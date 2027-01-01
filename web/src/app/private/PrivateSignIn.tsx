"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GoogleMark from "@/app/app/GoogleMark";
import Steps from "@/app/app/Steps";
import RelayerStrip from "@/components/RelayerStrip";
import Button from "@/components/ui/button";
import { promptAlertFromError } from "@/lib/alert";
import { type Receipt, send } from "@/lib/api";
import { SALT_KEY, txUrl } from "@/lib/config";
import { fromHex } from "@/lib/encoding";
import { parseReturn } from "@/lib/oauth";
import { fmtXlm } from "@/lib/xlm";
import { check, type Salt } from "@/lib/zk/account";
import { loadPrivate, onPrivate, type PrivateSession, savePrivate, setPrivateWorking } from "@/lib/zk/active";
import { DOMAIN, endPrivate, type PrivatePending, startPrivate, takePrivatePending } from "@/lib/zk/session";
import { circuitInputs, readToken } from "@/lib/zk/token";
import PrivatePoll from "./PrivatePoll";

const STEPS = [
  "Google signs a token for a one-time session key",
  "Our server gives your account its secret number",
  "Your browser makes the proof, which is the longest step",
  "The contract checks the proof and opens the session",
];

type Phase =
  | { kind: "loading" }
  | { kind: "idle" }
  | { kind: "working"; step: number }
  | { kind: "in"; session: PrivateSession }
  | { kind: "error"; message: string };

/** Turns Google's token into a proof here, and signs in with the proof. */
async function signIn(token: string, pending: PrivatePending, onStep: (step: number) => void): Promise<PrivateSession> {
  const { kid, sub } = readToken(token);
  const sessionInfo = { sessionPub: pending.pub, sessionExpiry: pending.exp };
  onStep(1);
  const [{ salt }, { modulus }] = await Promise.all([
    send<{ salt: Salt }>("/api/private/salt", { token, blind: pending.blind, ...sessionInfo }, "The secret number did not arrive."),
    fetch(`/api/modulus?kid=${kid}`)
      .then((r) => r.json() as Promise<{ ok: boolean; modulus: string; error?: string }>)
      .then((r) => (r.ok ? r : Promise.reject(new Error(r.error ?? "Could not read Google's key from the chain.")))),
  ]);
  // Refuses a number that did not come from the service's published key.
  const identity = check(SALT_KEY, sub, salt);

  onStep(2);
  const began = performance.now();
  const { prove } = await import("@/lib/zk/prove");
  const proof = await prove(
    circuitInputs({
      token,
      where: DOMAIN,
      session: fromHex(pending.pub),
      expires: pending.exp,
      blind: fromHex(pending.blind),
      modulus: fromHex(modulus),
      saltKey: SALT_KEY,
      salt,
    }),
  );
  const proving = Math.round(performance.now() - began);

  onStep(3);
  const r = await send<Receipt>("/api/private/login", { kid, identity, proof, ...sessionInfo }, "The sign-in was refused.");
  const { hash, ledger, fee } = r;
  return { ...(pending.sk ? { sk: pending.sk } : {}), pub: pending.pub, exp: pending.exp, identity, hash, ledger, fee, proving };
}

/** The private sign-in, the session it opened, and a poll to use it in. */
export default function PrivateSignIn() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  const fail = useCallback((message: string) => {
    promptAlertFromError(message, "Private sign-in failed");
    setPhase({ kind: "error", message });
  }, []);

  // Reads Google's answer, or an open session, once after mount.
  useEffect(() => {
    const first = setTimeout(async () => {
      const ret = parseReturn(window.location.hash);
      if (!ret) {
        const session = loadPrivate();
        return setPhase(session ? { kind: "in", session } : { kind: "idle" });
      }
      // The token leaves the address bar, and the history, at once.
      history.replaceState(null, "", window.location.pathname);
      const pending = takePrivatePending();
      if ("error" in ret) {
        return fail(ret.error === "access_denied" ? "Sign-in was cancelled." : `Google returned: ${ret.error}`);
      }
      if (!pending || pending.state !== ret.state) {
        return fail("This sign-in did not start in this tab, so it was ignored. Please try again.");
      }
      setPrivateWorking(true);
      try {
        const session = await signIn(ret.idToken, pending, (step) => setPhase({ kind: "working", step }));
        savePrivate(session);
        setPhase({ kind: "in", session });
      } catch (e) {
        fail((e as Error).message);
      } finally {
        setPrivateWorking(false);
      }
    }, 0);
    return () => clearTimeout(first);
  }, [fail]);

  // The navbar can end the session too.
  useEffect(() => onPrivate(() => setPhase((p) => (p.kind === "in" && !loadPrivate() ? { kind: "idle" } : p))), []);

  // Back from Google with the browser's Back button: nothing is running.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setPrivateWorking(false);
      setPhase((p) => (p.kind === "working" && p.step === 0 ? { kind: "idle" } : p));
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const start = () => {
    setPhase({ kind: "working", step: 0 });
    setPrivateWorking(true);
    return startPrivate();
  };

  const signOut = async (session: PrivateSession) => {
    await endPrivate(session).catch((e) => promptAlertFromError(e, "On-chain sign out failed"));
  };

  return (
    <>
      <div className="panel fade">
        <section className="card" aria-live="polite" aria-label="Private sign-in">
          {phase.kind === "loading" && <p className="muted">Loading…</p>}
          {(phase.kind === "idle" || phase.kind === "error") && (
            <>
              {phase.kind === "error" && (
                <p className="notice err" role="alert" style={{ margin: "0 0 20px" }}>
                  {phase.message}
                </p>
              )}
              <Button size="lg" icon={<GoogleMark />} onClick={() => void start()}>
                {phase.kind === "error" ? "Try again" : "Sign in privately"}
              </Button>
              <ul className="facts" aria-label="At a glance">
                <li>
                  <b>0</b> account numbers on chain
                </li>
                <li>
                  <b>9 KB</b> proof, made in your browser
                </li>
                <li>
                  <b>1</b> vote per Google account, still
                </li>
              </ul>
            </>
          )}
          {phase.kind === "working" && <Working step={phase.step} />}
          {phase.kind === "in" && <SignedIn session={phase.session} onSignOut={() => signOut(phase.session)} />}
        </section>
      </div>
      <PrivatePoll session={phase.kind === "in" ? phase.session : null} />
      <RelayerStrip />
    </>
  );
}

/** Shows that a sign-in is running, and for how long. */
function Working({ step }: { step: number }) {
  const top = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    // Back from Google the page starts at its title, which can fill the screen.
    top.current?.scrollIntoView({ block: "center" });
    const began = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 250);
    return () => clearInterval(timer);
  }, []);

  return (
    <div ref={top}>
      <h2 className="hd" style={{ fontSize: 24, margin: "0 0 8px" }}>
        {step === 0 ? "Opening Google…" : "Signing you in privately…"}
      </h2>
      {step > 0 && (
        <p className="muted" style={{ margin: "0 0 18px" }}>
          This takes about 10 to 30 seconds, or up to a minute on a phone. Keep this tab open.
          <span aria-hidden="true"> {seconds} s so far.</span>
        </p>
      )}
      <div className="progress" aria-hidden="true">
        <i />
      </div>
      <Steps at={step} steps={STEPS} />
    </div>
  );
}

function SignedIn({ session, onSignOut }: { session: PrivateSession; onSignOut: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h2 className="hd" style={{ fontSize: 24, margin: "0 0 18px" }}>
        You&apos;re signed in, and the chain doesn&apos;t know who you are
      </h2>
      <dl className="kv">
        <dt>Private identity</dt>
        <dd className="mono">{session.identity}</dd>
        <dt>Proof made in</dt>
        <dd>{(session.proving / 1000).toFixed(1)} seconds, in this browser</dd>
        <dt>Session ends</dt>
        <dd>{new Date(session.exp * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</dd>
        <dt>Login transaction</dt>
        <dd>
          <a href={txUrl(session.hash)} target="_blank" rel="noreferrer">
            see everything that is public
          </a>{" "}
          · fee {fmtXlm(session.fee)}, paid for you
        </dd>
      </dl>
      <div className="btns" style={{ marginTop: 24 }}>
        <Button
          variant="dark"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onSignOut();
          }}
        >
          {busy ? "Signing out…" : "Sign out on chain"}
        </Button>
      </div>
    </>
  );
}
