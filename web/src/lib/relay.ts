import "server-only";
import { NextResponse } from "next/server";
import { admitSpend, fail, type SpendLimits } from "./guard";
import { NoRelayer, prepareRelay, relayPrepared, relayerInfo } from "./relayer";
import { type RawCall, Refused } from "./rpc";
import type { Call } from "./scval";
import { Rejected } from "./signed";

/** The answer to a request that failed: a check's reason, the contract's
 *  reason, a missing relayer, or otherwise an outage. */
export function refusal(e: unknown, outage = "could not reach the Stellar network, try again in a minute"): NextResponse {
  if (e instanceof Rejected) return fail(e.status, e.message);
  if (e instanceof Refused) return fail(422, e.message);
  if (e instanceof NoRelayer) return fail(503, e.message);
  return fail(502, outage);
}

/** Sends a checked request through the relayer: a simulation first, which also
 *  prices it, then the spend limits, then the transaction. extra adds fields
 *  to the answer from the value the contract returned. */
export async function relay(
  call: Call | RawCall,
  limits: Omit<SpendLimits, "fee" | "balance">,
  extra?: (value: unknown) => Record<string, unknown>,
): Promise<NextResponse> {
  try {
    const p = await prepareRelay(call);
    const stop = await admitSpend({ ...limits, fee: p.fee, balance: async () => (await relayerInfo()).balance });
    if (stop) return stop;
    const { hash, ledger, fee, value } = await relayPrepared(p);
    return NextResponse.json({ ok: true, ...extra?.(value), hash, ledger, fee });
  } catch (e) {
    return refusal(e);
  }
}
