// The private session of this tab, kept apart from the public one: they have
// different identities, and nothing on chain should show that both are one person.
import type { Receipt } from "../api";
import { CONTRACTS, NETWORK_ID } from "../config";
import { fromHex, toHex } from "../encoding";
import { forgetKey, newKey, type NewKey, newState } from "../session";
import { domain, privateNonce } from "./token";

/** Starts the state of a private sign-in, so /app can tell it from its own. */
export const PRIVATE_STATE = "zk.";

export type PrivatePending = NewKey & { state: string; blind: string };
export type PrivateSession = NewKey & Receipt & { identity: string; /** Time the proof took, in ms. */ proving: number };

// sessionStorage keys.
const PENDING = "totient.private.pending";
const ACTIVE = "totient.private.session";

/** The network and contract that a private sign-in is for. */
export const DOMAIN = domain(NETWORK_ID, CONTRACTS.privateLogin);

/** Starts a private sign-in: a session key, and the nonce that hides it. */
export async function newPrivatePending(): Promise<{ state: string; nonce: string }> {
  const blind = crypto.getRandomValues(new Uint8Array(32));
  const p: PrivatePending = { ...(await newKey()), state: PRIVATE_STATE + newState(), blind: toHex(blind) };
  sessionStorage.setItem(PENDING, JSON.stringify(p));
  return { state: p.state, nonce: privateNonce(DOMAIN, fromHex(p.pub), p.exp, blind) };
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** Reads and forgets the private sign-in that was started in this tab. */
export function takePrivatePending(): PrivatePending | null {
  const p = read<PrivatePending>(PENDING);
  sessionStorage.removeItem(PENDING);
  return p;
}

export function savePrivate(s: PrivateSession) {
  sessionStorage.setItem(ACTIVE, JSON.stringify(s));
}

/** The private session of this tab, or null once it has expired. */
export function loadPrivate(): PrivateSession | null {
  const s = read<PrivateSession>(ACTIVE);
  if (s && s.exp > Date.now() / 1000) return s;
  sessionStorage.removeItem(ACTIVE);
  return null;
}

/** Forgets the private session and its key in this browser. */
export function forgetPrivate() {
  forgetKey(read<PrivateSession>(ACTIVE));
  sessionStorage.removeItem(ACTIVE);
}
