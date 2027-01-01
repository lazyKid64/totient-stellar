import "server-only";
import { Account, Contract, type FeeBumpTransaction, rpc, scValToNative, type Transaction, TransactionBuilder } from "@stellar/stellar-sdk";
import { PASSPHRASE, RPC_URL } from "./config";
import { refusalReason } from "./errors";
import { type Call, encodeCall } from "./scval";

// Every exchange with the Stellar RPC server. Only our server talks to it, so
// pages need no access to another host.

export const server = new rpc.Server(RPC_URL);

/** A contract call that the contract refused, with the reason. */
export class Refused extends Error {}

/** What the network is offered above the resource fee, in stroops. */
const INCLUSION_FEE = 1_000;
/** Resource fees can rise a little between simulation and the next ledger. */
const MARGIN = 1.15;
/** Any account can be the source of a simulation; nothing checks it. */
const READER = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

type Simulated = rpc.Api.SimulateTransactionSuccessResponse;

function transaction(source: Account, call: Call, timeout = 60): Transaction {
  const { id, args } = encodeCall(call);
  return new TransactionBuilder(source, { fee: String(INCLUSION_FEE), networkPassphrase: PASSPHRASE })
    .addOperation(new Contract(id).call(call.fn, ...args))
    .setTimeout(timeout)
    .build();
}

async function simulate(call: Call, source: string): Promise<Simulated> {
  const r = await server.simulateTransaction(transaction(new Account(source, "0"), call));
  if (rpc.Api.isSimulationError(r)) throw new Refused(refusalReason(r.error));
  return r;
}

/** The value a read-only function returns, as plain JavaScript. */
export async function view<T>(contract: Call["contract"], fn: string, ...args: Call["args"]): Promise<T> {
  return scValToNative((await simulate({ contract, fn, args }, READER)).result!.retval) as T;
}

/** Runs a signed transaction without sending it. Throws Refused if it would fail. */
export async function rehearse(tx: Transaction): Promise<void> {
  const r = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(r)) throw new Refused(refusalReason(r.error));
}

/** A call the network has run and priced, but not recorded. */
export type Prepared = { call: Call; source: string; simulation: Simulated; /** In stroops. */ fee: number };

/** Runs a call from `source` without sending it. Throws Refused if the
 *  contract refuses it, so nobody pays for a call that would fail. */
export async function prepare(call: Call, source: string): Promise<Prepared> {
  const simulation = await simulate(call, source);
  const resources = Math.ceil(Number(simulation.minResourceFee) * MARGIN);
  simulation.minResourceFee = String(resources);
  simulation.transactionData.setResourceFee(resources);
  return { call, source, simulation, fee: resources + INCLUSION_FEE };
}

/** The unsigned transaction of a prepared call. */
export async function build(p: Prepared, timeout?: number): Promise<Transaction> {
  const account = await server.getAccount(p.source);
  return rpc.assembleTransaction(transaction(account, p.call, timeout), p.simulation).build();
}

/** A transaction in a ledger. `fee` is in stroops. */
export type Receipt = { hash: string; ledger: number; fee: number };

/** Sends a signed transaction and waits for its ledger, which takes about 5
 *  seconds. Throws if it is not accepted or fails there. */
export async function submit(tx: Transaction | FeeBumpTransaction): Promise<Receipt & { value: unknown }> {
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
    throw new Refused(
      sent.status === "TRY_AGAIN_LATER"
        ? "the network is busy, try again in a few seconds"
        : `the network did not accept the transaction (${sent.errorResult?.result.type ?? sent.status})`,
    );
  }
  const r = await server.pollTransaction(sent.hash, { attempts: 40, sleepStrategy: () => 1_000 });
  if (r.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new Error("timed out waiting for the transaction");
  if (r.status === rpc.Api.GetTransactionStatus.FAILED) throw new Refused("the transaction failed in its ledger, so it changed nothing");
  return {
    hash: sent.hash,
    ledger: r.ledger,
    fee: Number(r.resultXdr.feeCharged),
    value: r.returnValue && scValToNative(r.returnValue),
  };
}
