// The private session of this tab, and what the navbar needs to know about it.
// Kept apart from session.ts, so that other pages don't load the proof's code.
import { useEffect, useState } from "react";
import type { Receipt } from "../api";
import { forgetKey, type NewKey } from "../session";

export type PrivateSession = NewKey & Receipt & { identity: string; /** Time the proof took, in ms. */ proving: number };

/** "working" while a private sign-in runs in this page. */
export type PrivateState = { session: PrivateSession | null; working: boolean };

const ACTIVE = "totient.private.session";
const EVENT = "totient:private";

let working = false;

const notify = () => window.dispatchEvent(new Event(EVENT));

function read(): PrivateSession | null {
  try {
    return JSON.parse(sessionStorage.getItem(ACTIVE) ?? "null") as PrivateSession | null;
  } catch {
    return null;
  }
}

export function setPrivateWorking(on: boolean) {
  working = on;
  notify();
}

export function savePrivate(s: PrivateSession) {
  sessionStorage.setItem(ACTIVE, JSON.stringify(s));
  notify();
}

/** The private session of this tab, or null once it has expired. */
export function loadPrivate(): PrivateSession | null {
  const s = read();
  if (s && s.exp > Date.now() / 1000) return s;
  sessionStorage.removeItem(ACTIVE);
  return null;
}

/** Forgets the private session and its key in this browser. */
export function forgetPrivate() {
  forgetKey(read());
  sessionStorage.removeItem(ACTIVE);
  notify();
}

/** Calls `f` whenever a private session starts or ends. Returns its undo. */
export function onPrivate(f: () => void): () => void {
  window.addEventListener(EVENT, f);
  return () => window.removeEventListener(EVENT, f);
}

/** The private session, kept up to date. Empty on the first render, because
 *  the server cannot know it. */
export function usePrivate(): PrivateState {
  const [state, setState] = useState<PrivateState>({ session: null, working: false });
  useEffect(() => {
    const sync = () => setState({ session: loadPrivate(), working });
    const first = setTimeout(sync, 0);
    const undo = onPrivate(sync);
    window.addEventListener("focus", sync);
    return () => {
      clearTimeout(first);
      undo();
      window.removeEventListener("focus", sync);
    };
  }, []);
  return state;
}
