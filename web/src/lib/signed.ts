import "server-only";
import { ed25519 } from "@noble/curves/ed25519.js";
import type { ChainSession } from "./chain";
import { NETWORK_ID, CONTRACTS, type LoginContract } from "./config";
import { actionMessage, fromHex } from "./encoding";
import { HEX32, SIGNATURE } from "./formats";

// The checks every signed request shares. The relayer pays for what it sends,
// so a route checks off chain first what the contract will check again on chain.

/** A request refused for a reason the caller may see. */
export class Rejected extends Error {
  constructor(
    message: string,
    /** The HTTP status to answer with. */
    readonly status = 400,
  ) {
    super(message);
  }
}

/** What every signed request carries: the session key, its next sequence
 *  number and its signature over the action. */
export type Signed = { sessionPub: string; seq: number; sig: string };

/** Whether v is a whole number from min to max. */
export function isInt(v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number {
  return Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
}

/** The request body as fields to check one by one. */
export function asObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object") throw new Rejected("body must be a JSON object");
  return body as Record<string, unknown>;
}

/** Checks the shape of a request's signed fields. */
export function parseSigned({ sessionPub, seq, sig }: Record<string, unknown>): Signed {
  if (typeof sessionPub !== "string" || !HEX32.test(sessionPub)) throw new Rejected("bad session key");
  if (!isInt(seq, 0)) throw new Rejected("bad sequence number");
  if (typeof sig !== "string" || !SIGNATURE.test(sig)) throw new Rejected("signature must be 64 bytes of lowercase hex");
  return { sessionPub, seq, sig };
}

/** Whether pub signed msg (signature and key in hex). */
export function verifySignature(sig: string, msg: Uint8Array, pub: string): boolean {
  return ed25519.verify(fromHex(sig), msg, fromHex(pub));
}

/** Whether the session key signed this action for callerContract. */
export function signedAction(s: Signed, callerContract: string, action: string, login: LoginContract = "login"): boolean {
  return verifySignature(s.sig, actionMessage(NETWORK_ID, CONTRACTS[login], callerContract, action, s.seq), s.sessionPub);
}

/** Refuses a session that is missing, over, or at another sequence number. */
export function requireLiveSession(session: ChainSession | null, seq: number, now: number): asserts session is ChainSession {
  if (!session) throw new Rejected("no session for this key: sign in again", 401);
  if (now >= session.expires) throw new Rejected("session expired: sign in again", 401);
  requireSeq(session, seq);
}

/** Refuses a sequence number the contract would not accept next. */
export function requireSeq(session: ChainSession, seq: number): void {
  if (session.nextSeq !== seq) throw new Rejected(`wrong sequence number: expected ${session.nextSeq}`, 409);
}
