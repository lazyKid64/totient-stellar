import { Address, FeeBumpTransaction, type Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { NextResponse } from "next/server";
import { CONTRACTS, PASSPHRASE } from "@/lib/config";
import { STELLAR_ADDRESS } from "@/lib/formats";
import { admitRequest, admitSpend, fail } from "@/lib/guard";
import { NoRelayer, relayerInfo, sponsor } from "@/lib/relayer";
import { refusal } from "@/lib/relay";
import { build, prepare, rehearse, submit } from "@/lib/rpc";
import type { Call } from "@/lib/scval";
import { Rejected } from "@/lib/signed";
import { STROOPS } from "@/lib/xlm";

// Calls that a visitor's own wallet signs. This route builds the transaction and
// passes the signed one on. The relayer sponsors its fee when its limits allow,
// and otherwise the wallet pays, as the transaction it signed already says.

/** The functions a wallet may call, all with its address as first argument,
 *  except those that read the sender from the gift, drop or payout. */
const ALLOWED: Record<string, string[]> = {
  login: ["link_wallet", "unlink"],
  poll: ["vote_with_wallet"],
  guestbook: ["sign_with_wallet"],
  account: ["deposit", "withdraw", "gift_from_wallet", "return_to_wallet"],
  drop: ["create", "refund"],
  factory: ["create_drop", "refund_drop"],
  payout: ["create", "refund"],
};
const NO_ADDRESS = ["return_to_wallet", "refund", "refund_drop"];
/** The dearest transaction the relayer pays for here: the sender sets its fee. */
const MAX_SPONSORED = STROOPS;
/** Long enough for the person to read and approve it in the wallet. */
const APPROVAL_SECONDS = 300;

function parseCall(b: Record<string, unknown>): { call: Call; address: string } {
  const { contract, fn, args, address } = b;
  if (typeof address !== "string" || !STELLAR_ADDRESS.test(address)) throw new Rejected("bad wallet address");
  if (typeof contract !== "string" || !Object.hasOwn(ALLOWED, contract)) throw new Rejected("bad contract");
  if (typeof fn !== "string" || !ALLOWED[contract].includes(fn)) throw new Rejected("bad function");
  if (!Array.isArray(args) || args.some((a) => typeof a !== "string" && !Number.isSafeInteger(a))) throw new Rejected("bad arguments");
  const all = NO_ADDRESS.includes(fn) ? args : [address, ...args];
  return { call: { contract, fn, args: all } as Call, address };
}

/** A transaction that the wallet signed, if it calls one of our contracts. */
function parseSignedXdr(xdr: unknown): Transaction {
  if (typeof xdr !== "string") throw new Rejected("the transaction is missing");
  let tx;
  try {
    tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
  } catch {
    throw new Rejected("that is not a Stellar transaction");
  }
  if (tx instanceof FeeBumpTransaction || tx.signatures.length === 0) throw new Rejected("the transaction is not signed");
  const op = tx.operations[0];
  const target = op.type === "invokeHostFunction" && op.func.type === "hostFunctionTypeInvokeContract" && op.func.value.contractAddress;
  const ours = target && Object.values(CONTRACTS).some((id) => Address.fromScAddress(target).toString() === id);
  if (tx.operations.length !== 1 || !ours) throw new Rejected("that transaction does not call a Totient contract");
  return tx;
}

/** Whether the relayer's limits let it pay this transaction's fee. */
async function maySponsor(tx: Transaction): Promise<boolean> {
  if (Number(tx.fee) > MAX_SPONSORED) return false;
  try {
    const stop = await admitSpend({
      route: "sponsor",
      subject: tx.source,
      perSubject: 10,
      subjectWindowSec: 3600,
      globalPerHour: 200,
      fee: Number(tx.fee),
      balance: async () => (await relayerInfo()).balance,
      onceKey: `sponsor:${Buffer.from(tx.hash()).toString("hex")}`,
    });
    return stop === null;
  } catch (e) {
    if (e instanceof NoRelayer) return false;
    throw e;
  }
}

export async function POST(req: Request) {
  const a = await admitRequest(req, "wallet", 20, 32_768);
  if ("res" in a) return a.res;
  try {
    if (a.body.step === "submit") {
      const tx = parseSignedXdr(a.body.xdr);
      await rehearse(tx); // nobody pays for a call that would fail
      const sponsored = await maySponsor(tx);
      const { hash, ledger, fee, value } = await (sponsored ? sponsor(tx) : submit(tx));
      return NextResponse.json({ ok: true, sponsored, hash, ledger, fee, made: typeof value === "number" ? value : undefined });
    }
    if (a.body.step !== "build") return fail(400, "step must be build or submit");
    const { call, address } = parseCall(a.body);
    const tx = await build(await prepare(call, address), APPROVAL_SECONDS);
    return NextResponse.json({ ok: true, xdr: tx.toXDR() });
  } catch (e) {
    return refusal(e);
  }
}
