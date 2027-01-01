import "server-only";
import { scValToNative } from "@stellar/stellar-sdk";
import { CONTRACTS, FROM_LEDGER } from "./config";
import type { AccountEvent } from "./history";
import { server } from "./rpc";

/** The most ledgers the RPC server searches in one request. */
const WINDOW = 10_000;
const PAGE = 200;

let cache: { at: number; events: AccountEvent[] } | null = null;
let inflight: Promise<AccountEvent[]> | null = null;

async function readWindow(startLedger: number, endLedger: number): Promise<AccountEvent[]> {
  const filters = [{ type: "contract" as const, contractIds: [CONTRACTS.account] }];
  const out: AccountEvent[] = [];
  let r = await server.getEvents({ startLedger, endLedger, filters, limit: PAGE });
  for (;;) {
    for (const e of r.events) {
      const data = scValToNative(e.value) as AccountEvent["data"];
      out.push({ topics: e.topic.map((t) => scValToNative(t)), data, ledger: e.ledger, tx: e.txHash, time: Date.parse(e.ledgerClosedAt) });
    }
    if (r.events.length < PAGE) return out;
    r = await server.getEvents({ cursor: r.cursor, filters, limit: PAGE });
  }
}

/** Every event of the account contract that the RPC server still has, which is
 *  the last 7 days. One read serves everyone for 10 seconds. */
export async function readAccountEvents(): Promise<AccountEvent[]> {
  if (cache && Date.now() - cache.at < 10_000) return cache.events;
  inflight ??= (async () => {
    const { latestLedger, oldestLedger } = await server.getHealth();
    const windows: Promise<AccountEvent[]>[] = [];
    // The oldest ledgers are about to be dropped, so those are skipped.
    for (let start = Math.max(FROM_LEDGER, oldestLedger + 50); start <= latestLedger; start += WINDOW) {
      windows.push(readWindow(start, Math.min(start + WINDOW, latestLedger + 1)));
    }
    return (await Promise.all(windows)).flat();
  })().finally(() => (inflight = null));
  const events = await inflight;
  cache = { at: Date.now(), events };
  return events;
}
