import "server-only";
import { hasVoted, readPoll, readSession } from "./chain";
import { CONTRACTS } from "./config";
import { voteAction } from "./encoding";
import type { Call } from "./scval";
import { asObject, isInt, parseSigned, Rejected, requireLiveSession, type Signed, signedAction } from "./signed";

export type VoteInput = { pollId: number; option: number } & Signed;

/** Parses and checks a vote request's shape. */
export function parseVote(body: unknown): VoteInput {
  const b = asObject(body);
  const { pollId, option } = b;
  if (!isInt(pollId, 1, 1_000_000)) throw new Rejected("bad poll id");
  if (!isInt(option, 0, 7)) throw new Rejected("bad option");
  return { pollId, option, ...parseSigned(b) };
}

/** Whether the session key signed this vote. */
export function signedVote(v: VoteInput): boolean {
  return signedAction(v, CONTRACTS.poll, voteAction(v.pollId, v.option));
}

/** The contract call for a vote. */
export function voteCall(v: VoteInput): Call {
  return { contract: "poll", fn: "vote", args: [v.pollId, v.option, v.sessionPub, v.seq, v.sig] };
}

/** Everything the poll and login contracts check, done off chain first so the
 *  relayer does not pay for a vote that would fail. Returns the identity. */
export async function precheckVote(v: VoteInput, now = Math.floor(Date.now() / 1000)): Promise<string> {
  if (!signedVote(v)) throw new Rejected("session signature does not match this vote");
  const [s, poll] = await Promise.all([readSession(v.sessionPub), readPoll(v.pollId)]);
  requireLiveSession(s, v.seq, now);
  if (!poll.open) throw new Rejected("this poll is closed", 409);
  if (v.option >= poll.options.length) throw new Rejected("no such option");
  if (await hasVoted(v.pollId, s.identity)) throw new Rejected("this Google account already voted in this poll", 409);
  return s.identity;
}
