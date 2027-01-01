import "server-only";
import { ballotCount, ballotVoted, inviteUsed, readBallot, readSession } from "./chain";
import { NETWORK_ID, CONTRACTS } from "./config";
import { fromHex } from "./encoding";
import { HEX32, SIGNATURE } from "./formats";
import {
  createAction,
  invited,
  inviteMessage,
  MAX_DURATION,
  MAX_INVITES,
  MAX_OPTIONS,
  MIN_INVITES,
  MIN_OPTIONS,
  type NewBallot,
  orgVoteAction,
} from "./org";
import type { Call } from "./scval";
import { isInt, parseSigned, Rejected, requireSeq, type Signed, signedAction, verifySignature } from "./signed";

export type OrgInput =
  | ({ mode: "create"; ballot: NewBallot } & Signed)
  | ({ mode: "vote"; id: number; option: number; index: number; invitePub: string; proof: string; inviteSig: string } & Signed);

const PROOF_RE = /^(?:[0-9a-f]{64}){1,10}$/;

/** Checks a text field the way the contract does. */
function text(what: string, v: unknown, max: number): string {
  // Controls, format characters (bidi, zero-width), separators other than a plain space.
  if (typeof v !== "string" || !v || v.trim() !== v || Buffer.byteLength(v) > max || /[\p{C}\p{Zl}\p{Zp}]|(?! )\p{Zs}/u.test(v))
    throw new Rejected(`${what} must be 1 to ${max} bytes of plain text`);
  return v;
}

/** Parses and checks the shape of a company-vote request. */
export function parseOrg(b: Record<string, unknown>): OrgInput {
  const signed = parseSigned(b);
  if (b.mode === "create") {
    const { options, root, invites, duration } = b;
    if (!Array.isArray(options) || options.length < MIN_OPTIONS || options.length > MAX_OPTIONS)
      throw new Rejected(`need ${MIN_OPTIONS} to ${MAX_OPTIONS} options`);
    const opts = options.map((o) => text("each option", o, 80));
    if (typeof root !== "string" || !HEX32.test(root)) throw new Rejected("bad invite root");
    if (!isInt(invites, MIN_INVITES, MAX_INVITES)) throw new Rejected(`need ${MIN_INVITES} to ${MAX_INVITES} invites`);
    if (!isInt(duration, 60, MAX_DURATION)) throw new Rejected("a vote must last 1 minute to 30 days");
    return {
      mode: "create",
      ballot: {
        org: text("the organiser's name", b.org, 60),
        question: text("the question", b.question, 200),
        options: opts,
        root,
        invites,
        duration,
      },
      ...signed,
    };
  }
  if (b.mode === "vote") {
    const { id, option, index, invitePub, proof, inviteSig } = b;
    if (!isInt(id, 1, 1_000_000) || !isInt(option, 0, 7) || !isInt(index, 0, MAX_INVITES - 1))
      throw new Rejected("bad vote, option or invite number");
    if (typeof invitePub !== "string" || !HEX32.test(invitePub) || typeof proof !== "string" || !PROOF_RE.test(proof))
      throw new Rejected("bad invite");
    if (typeof inviteSig !== "string" || !SIGNATURE.test(inviteSig)) throw new Rejected("bad invite signature");
    return { mode: "vote", id, option, index, invitePub, proof, inviteSig, ...signed };
  }
  throw new Rejected("mode must be create or vote");
}

/** Every check of the contract, done off chain first so the person sees a clear
 *  reason for a call that would fail. Returns the identity. */
export async function precheckOrg(v: OrgInput, now = Math.floor(Date.now() / 1000)): Promise<string> {
  const action = v.mode === "create" ? createAction(v.ballot) : orgVoteAction(v.id, v.option, v.index);
  if (!signedAction(v, CONTRACTS.org, action)) throw new Rejected("session signature does not match this request");
  const s = await readSession(v.sessionPub);
  if (!s || now >= s.expires) throw new Rejected("your session has ended: sign in again", 401);
  requireSeq(s, v.seq);
  if (v.mode === "create") return s.identity;
  if (v.id > (await ballotCount())) throw new Rejected("no such vote", 404);
  const b = await readBallot(v.id);
  if (!b.open) throw new Rejected("this vote is closed", 409);
  if (v.option >= b.options.length) throw new Rejected("no such option");
  if (!invited(b.root, b.invites, v.index, fromHex(v.invitePub), v.proof)) throw new Rejected("this invite is not for this vote", 403);
  if (!verifySignature(v.inviteSig, inviteMessage(NETWORK_ID, CONTRACTS.org, v.id, v.index, s.identity), v.invitePub))
    throw new Rejected("the invite key did not sign for this account", 403);
  const [used, voted] = await Promise.all([inviteUsed(v.id, v.index), ballotVoted(v.id, s.identity)]);
  if (voted) throw new Rejected("this Google account already voted", 409);
  if (used) throw new Rejected("this invite was already used", 409);
  return s.identity;
}

/** The contract call for a checked request. */
export function orgCall(v: OrgInput): Call {
  const signed = [v.sessionPub, v.seq, v.sig];
  if (v.mode === "create") return { contract: "org", fn: "create", args: [v.ballot, ...signed] };
  const invite = { index: v.index, key: v.invitePub, proof: v.proof, sig: v.inviteSig };
  return { contract: "org", fn: "vote", args: [v.id, v.option, invite, ...signed] };
}
