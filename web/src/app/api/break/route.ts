import { NextResponse } from "next/server";
import { readSession } from "@/lib/chain";
import { CONTRACTS } from "@/lib/config";
import { GOOGLE_TOKEN, HEX32 } from "@/lib/formats";
import { admitRequest, fail, get, hit, sha256hex } from "@/lib/guard";
import { signAction } from "@/lib/guestbook";
import { refusal } from "@/lib/relay";
import { prepareRelay } from "@/lib/relayer";
import { Refused } from "@/lib/rpc";
import type { Call } from "@/lib/scval";
import { parseSigned, Rejected, signedAction } from "@/lib/signed";
import { parseVote, signedVote, voteCall } from "@/lib/vote";

// "Try to break it": runs a real attack built from the caller's own session
// against the live contracts, so they can watch the contract refuse it. Stellar
// runs every transaction before it is paid for, and a refused one never gets
// into a ledger, so this asks the network for that answer and sends nothing.
// The Attack Lab is the place for attacks that are recorded on chain.

type Body = Record<string, unknown>;

/** Signing in again with the token that opened this session. */
async function replayedLogin({ token, sessionPub, sessionExpiry }: Body): Promise<Call> {
  if (typeof token !== "string" || !GOOGLE_TOKEN.test(token)) throw new Rejected("bad token");
  if (typeof sessionPub !== "string" || !HEX32.test(sessionPub)) throw new Rejected("bad session key");
  if (!Number.isSafeInteger(sessionExpiry)) throw new Rejected("bad session expiry");
  if (!(await readSession(sessionPub))) throw new Rejected("this session is not signed in, so there is nothing to replay", 409);
  // Only the token that actually opened this session can be replayed, so
  // this route cannot be used to relay other tokens' logins.
  if ((await get(`tok:${sessionPub}`)) !== sha256hex(token))
    throw new Rejected("only the token this session signed in with (in this browser) can be replayed", 409);
  return { contract: "login", fn: "login", args: [token, sessionPub, sessionExpiry as number] };
}

/** Sending a vote whose signature was already used. */
async function reusedVote(b: Body): Promise<Call> {
  const v = parseVote(b);
  const session = await readSession(v.sessionPub);
  if (!session) throw new Rejected("this session is not signed in", 409);
  if (v.seq >= session.nextSeq) throw new Rejected("that signature has not been used yet, so this would not be a replay", 409);
  if (!signedVote(v)) throw new Rejected("that is not a vote signature from this session");
  return voteCall(v);
}

/** Using a signature made for the poll contract in the guestbook. */
async function crossContractSignature(b: Body): Promise<Call> {
  const { message } = b;
  if (typeof message !== "string" || message.length < 1 || message.length > 140) throw new Rejected("bad message");
  const s = parseSigned(b);
  if (!(await readSession(s.sessionPub))) throw new Rejected("this session is not signed in", 409);
  // The signature must be one made for the poll contract: that is the attack.
  if (!signedAction(s, CONTRACTS.poll, signAction(message))) throw new Rejected("that is not a poll-contract signature from this session");
  return { contract: "guestbook", fn: "sign", args: [message, s.sessionPub, s.seq, s.sig] };
}

const ATTACKS: Record<string, (b: Body) => Promise<Call>> = { replay: replayedLogin, reuse: reusedVote, cross: crossContractSignature };

export async function POST(req: Request) {
  const a = await admitRequest(req, "break", 4);
  if ("res" in a) return a.res;
  const kind = a.body.kind;
  if (typeof kind !== "string" || !Object.hasOwn(ATTACKS, kind)) return fail(400, "kind must be replay, reuse or cross");
  try {
    const call = await ATTACKS[kind](a.body);
    if (!(await hit(`break:all`, 600, 3600))) return fail(429, "too many attacks at once, try again in a few minutes");
    await prepareRelay(call);
    return NextResponse.json({ ok: true, refused: false, reason: "the contract accepted it" });
  } catch (e) {
    if (e instanceof Refused) return NextResponse.json({ ok: true, refused: true, reason: e.message });
    return refusal(e);
  }
}
