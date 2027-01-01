import "server-only";
import { accountBalanceOf, accountSessionSpent, giftInfo, giftsBy, readAccountStats, readSession } from "./chain";
import { CONTRACTS, NETWORK_ID } from "./config";
import { cancelGiftAction, claimAction, claimMessage, giftAction } from "./encoding";
import { HEX32, SIGNATURE } from "./formats";
import type { Call } from "./scval";
import { asObject, isInt, parseSigned, Rejected, requireLiveSession, type Signed, signedAction, verifySignature } from "./signed";
import { fmtXlm, STROOPS } from "./xlm";

export type ClaimTxInput = Signed & { link: string } & (
    { mode: "claim"; linkSig: string } | { mode: "gift"; amount: number; ttl: number } | { mode: "ungift" }
  );

// The account contract's own limits: stroops, seconds and links per sender.
const MIN_GIFT = STROOPS / 10;
const MAX_GIFT = 100 * STROOPS;
const MIN_TTL = 3600;
const MAX_TTL = 30 * 24 * 3600;
const MAX_OPEN_GIFTS = 10;

/** Parses and strictly validates a claim-link request body. */
export function parseClaimTx(body: unknown): ClaimTxInput {
  const b = asObject(body);
  const { mode, link } = b;
  if (mode !== "claim" && mode !== "gift" && mode !== "ungift") throw new Rejected("mode must be claim, gift or ungift");
  if (typeof link !== "string" || !HEX32.test(link)) throw new Rejected("link key must be 32 bytes of lowercase hex");
  const base = { link, ...parseSigned(b) };
  if (mode === "claim") {
    const { linkSig } = b;
    if (typeof linkSig !== "string" || !SIGNATURE.test(linkSig)) throw new Rejected("link signature must be 64 bytes of lowercase hex");
    return { mode, ...base, linkSig };
  }
  if (mode === "gift") {
    const { amount, ttl } = b;
    if (!isInt(amount, MIN_GIFT, MAX_GIFT)) throw new Rejected(`a gift must be ${fmtXlm(MIN_GIFT)} to ${fmtXlm(MAX_GIFT)}`);
    if (!isInt(ttl, MIN_TTL, MAX_TTL)) throw new Rejected("a claim link must last 1 hour to 30 days");
    return { mode, ...base, amount, ttl };
  }
  return { mode, ...base };
}

/** The action string the session key signs for a request. */
function actionOf(v: ClaimTxInput): string {
  if (v.mode === "claim") return claimAction(v.link);
  if (v.mode === "gift") return giftAction(v.link, v.amount, v.ttl);
  return cancelGiftAction(v.link);
}

/** Off-chain precheck matching the account contract, so the person sees a clear
 *  reason for a claim, gift or cancel it would refuse. Returns the identity. */
export async function precheckClaimTx(v: ClaimTxInput, now = Math.floor(Date.now() / 1000)): Promise<string> {
  if (!signedAction(v, CONTRACTS.account, actionOf(v))) throw new Rejected("session signature does not match this request");
  const [s, stats, info] = await Promise.all([readSession(v.sessionPub), readAccountStats(), giftInfo(v.link)]);
  requireLiveSession(s, v.seq, now);

  if (v.mode === "gift") {
    if (info.status !== "none") throw new Rejected("this link key was already used", 409);
    const [bal, spent, open] = await Promise.all([accountBalanceOf(s.identity), accountSessionSpent(v.sessionPub), giftsBy(s.identity)]);
    if (v.amount > bal) throw new Rejected("insufficient balance", 409);
    if (spent + v.amount > stats.maxSessionSpend)
      throw new Rejected("a session can spend at most 50 XLM; sign in again for a new one", 409);
    if (open.length >= MAX_OPEN_GIFTS) throw new Rejected("at most 10 open gifts per sender", 409);
    return s.identity;
  }
  if (info.status !== "open" && info.status !== "expired") {
    if (info.status === "used") throw new Rejected("this link was already claimed or cancelled", 409);
    throw new Rejected("no gift was ever made for this link", 404);
  }
  const bal = await accountBalanceOf(s.identity);
  if (bal + info.amount > stats.maxBalance) throw new Rejected("your balance would pass the 100 XLM cap: spend some first", 409);
  if (v.mode === "ungift") {
    if (info.sender !== s.identity) throw new Rejected("only the account that made this link can cancel it", 403);
    return s.identity;
  }
  if (info.status === "expired" || now >= info.expires) throw new Rejected("this claim link has expired", 410);
  if (!verifySignature(v.linkSig, claimMessage(NETWORK_ID, CONTRACTS.account, v.link, s.identity), v.link)) {
    throw new Rejected("the link signature does not match this link and account");
  }
  return s.identity;
}

/** The contract call for a checked request. */
export function giftCall(v: ClaimTxInput): Call {
  const signed = [v.sessionPub, v.seq, v.sig];
  if (v.mode === "claim") return { contract: "account", fn: "claim_gift", args: [v.link, v.linkSig, ...signed] };
  if (v.mode === "gift") return { contract: "account", fn: "gift_from_account", args: [v.link, v.amount, v.ttl, ...signed] };
  return { contract: "account", fn: "return_to_account", args: [v.link, ...signed] };
}
