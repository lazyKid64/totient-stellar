import "server-only";
import { Keypair, type Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { withRelayerLock } from "./guard";
import { PASSPHRASE } from "./config";
import { build, type Prepared, prepare, type RawCall, type Receipt, server, submit } from "./rpc";
import type { Call } from "./scval";

// The relayer signs and pays for transactions on behalf of users who have no
// wallet. Its secret key comes only from the server environment
// (RELAYER_SECRET); it is never sent to the browser or committed.

export class NoRelayer extends Error {}

/** Stroops per operation offered for a sponsored transaction. */
const SPONSOR_BASE_FEE = "1000";

let key: Keypair | null = null;

function relayerKey(): Keypair {
  if (key) return key;
  const secret = process.env.RELAYER_SECRET?.trim();
  if (!secret) throw new NoRelayer("the relayer is not configured on this server (RELAYER_SECRET is unset)");
  try {
    return (key = Keypair.fromSecret(secret));
  } catch {
    // Never echo the value; only say that it was refused.
    throw new NoRelayer("the relayer key is invalid (RELAYER_SECRET is not a Stellar secret key)");
  }
}

/** Runs and prices a call as the relayer, without sending it. */
export async function prepareRelay(call: Call | RawCall): Promise<Prepared> {
  return prepare(call, relayerKey().publicKey());
}

let queue: Promise<unknown> = Promise.resolve();

/** Sends a prepared call and waits for its ledger. Calls run one at a time, in
 *  this process and (through a Redis lock) across server instances, so the
 *  relayer's sequence numbers never collide. */
export function relayPrepared(p: Prepared): Promise<Receipt & { value: unknown }> {
  const run = async () => {
    const tx = await build(p);
    tx.sign(relayerKey());
    return submit(tx);
  };
  const locked = () => withRelayerLock(run);
  const next = queue.then(locked, locked);
  queue = next.catch(() => undefined);
  return next;
}

/** Sends a transaction that someone's own wallet signed, with the relayer
 *  paying its fee (a Stellar fee bump). The signed transaction itself cannot
 *  change, and it uses the wallet's sequence number, so no lock is needed. */
export function sponsor(signed: Transaction): Promise<Receipt & { value: unknown }> {
  const tx = TransactionBuilder.buildFeeBumpTransaction(relayerKey(), SPONSOR_BASE_FEE, signed, PASSPHRASE);
  tx.sign(relayerKey());
  return submit(tx);
}

let info: { at: number; v: { address: string; balance: number } } | null = null;

/** The relayer's address and balance in stroops (cached 30 s), shown so users
 *  can see who pays for their transactions. */
export async function relayerInfo(): Promise<{ address: string; balance: number }> {
  if (info && Date.now() - info.at < 30_000) return info.v;
  const address = relayerKey().publicKey();
  const entry = await server.getAccountEntry(address).catch(() => null);
  const v = { address, balance: entry ? Number(entry.balance) : 0 };
  info = { at: Date.now(), v };
  return v;
}
