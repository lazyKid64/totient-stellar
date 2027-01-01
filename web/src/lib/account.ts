import "server-only";
import { accountBalanceOf, accountSessionSpent, knownIdentity, readAccountStats, readSession } from "./chain";
import { CONTRACTS } from "./config";
import { sendAccountAction, transferAccountAction } from "./encoding";
import { STELLAR_ADDRESS, HEX32 } from "./formats";
import type { Call } from "./scval";
import { asObject, isInt, parseSigned, Rejected, requireLiveSession, type Signed, signedAction } from "./signed";
import { fmtXlm, STROOPS } from "./xlm";

export type AccountTxInput = {
  mode: "send" | "transfer";
  to: string;
  amount: number;
} & Signed;

// The account contract's own limits, in stroops.
const MAX_SESSION_SPEND = 50 * STROOPS;
const MIN_SEND = STROOPS / 100;

/** Parses and strictly validates an account Send / Transfer request body. */
export function parseAccountTx(body: unknown): AccountTxInput {
  const b = asObject(body);
  const { mode, to, amount } = b;
  if (mode !== "send" && mode !== "transfer") throw new Rejected("mode must be send or transfer");
  if (typeof to !== "string") throw new Rejected("recipient is required");
  if (mode === "send" && !STELLAR_ADDRESS.test(to)) throw new Rejected("recipient must be a valid G... address");
  if (mode === "transfer" && !HEX32.test(to)) throw new Rejected("recipient must be a 64-char hex identity");
  if (!isInt(amount, MIN_SEND, MAX_SESSION_SPEND)) {
    throw new Rejected(`the amount must be ${fmtXlm(MIN_SEND)} to ${fmtXlm(MAX_SESSION_SPEND)}`);
  }
  return { mode, to, amount, ...parseSigned(b) };
}

/** Off-chain precheck matching the account contract, so that bad requests are refused
 *  with a clear reason and cost nothing: invalid signatures, wrong sequences, insufficient balances, or cap breaches. */
export async function precheckAccountTx(v: AccountTxInput, now = Math.floor(Date.now() / 1000)): Promise<string> {
  const action = v.mode === "send" ? sendAccountAction(v.to, v.amount) : transferAccountAction(v.to, v.amount);
  if (!signedAction(v, CONTRACTS.account, action)) throw new Rejected("session signature does not match this transfer");
  const [s, stats, spent] = await Promise.all([readSession(v.sessionPub), readAccountStats(), accountSessionSpent(v.sessionPub)]);
  requireLiveSession(s, v.seq, now);
  if (v.mode === "transfer" && v.to === s.identity) throw new Rejected("cannot transfer to self");
  if (spent + v.amount > stats.maxSessionSpend) {
    throw new Rejected("a session can spend at most 50 XLM; sign in again for a new one", 409);
  }
  const srcBal = await accountBalanceOf(s.identity);
  if (v.amount > srcBal) throw new Rejected("insufficient balance", 409);
  if (v.mode === "transfer") {
    // A transfer to an identity nobody owns would lock the coins for good.
    if (!(await knownIdentity(v.to))) throw new Rejected("no Google account with this identity has ever signed in to Totient", 409);
    const dstBal = await accountBalanceOf(v.to);
    if (dstBal + v.amount > stats.maxBalance) {
      throw new Rejected("the recipient's account can hold at most 100 XLM", 409);
    }
  }
  return s.identity;
}

/** The contract call for a checked request. */
export function accountCall(v: AccountTxInput): Call {
  return { contract: "account", fn: v.mode, args: [v.to, v.amount, v.sessionPub, v.seq, v.sig] };
}
