// Starts and ends the private sign-in, kept apart from the public one: they have
// different identities, and nothing on chain should show that both are one person.
import { send } from "../api";
import { CONTRACTS, NETWORK_ID } from "../config";
import { fromHex, toHex } from "../encoding";
import { googleAuthUrl } from "../oauth";
import { newKey, type NewKey, newState, signNext } from "../session";
import { forgetPrivate, type PrivateSession } from "./active";
import { domain, privateNonce } from "./token";

/** Starts the state of a private sign-in, so /app can tell it from its own. */
export const PRIVATE_STATE = "zk.";

export type PrivatePending = NewKey & { state: string; blind: string };

// sessionStorage key.
const PENDING = "totient.private.pending";

/** The network and contract that a private sign-in is for. */
export const DOMAIN = domain(NETWORK_ID, CONTRACTS.privateLogin);

/** Starts a private sign-in: a session key, and the nonce that hides it. */
export async function newPrivatePending(): Promise<{ state: string; nonce: string }> {
  const blind = crypto.getRandomValues(new Uint8Array(32));
  const p: PrivatePending = { ...(await newKey()), state: PRIVATE_STATE + newState(), blind: toHex(blind) };
  sessionStorage.setItem(PENDING, JSON.stringify(p));
  return { state: p.state, nonce: privateNonce(DOMAIN, fromHex(p.pub), p.exp, blind) };
}

/** Reads and forgets the private sign-in that was started in this tab. */
export function takePrivatePending(): PrivatePending | null {
  const p = sessionStorage.getItem(PENDING);
  sessionStorage.removeItem(PENDING);
  try {
    return JSON.parse(p ?? "null") as PrivatePending | null;
  } catch {
    return null;
  }
}

/** Goes to Google for a private sign-in. Google comes back to /app, which
 *  hands the answer to /private. */
export async function startPrivate() {
  const { state, nonce } = await newPrivatePending();
  window.location.assign(googleAuthUrl(`${window.location.origin}/app`, nonce, state));
}

/** Ends the private session on chain, and forgets it here in any case. Throws
 *  if the chain could not be told. */
export async function endPrivate(session: PrivateSession) {
  try {
    const signed = await signNext(session, "", "totient:logout", "This session is no longer on chain.", "privateLogin");
    await send("/api/logout", { private: true, ...signed }, "The relayer did not end the session.");
  } finally {
    forgetPrivate();
  }
}
