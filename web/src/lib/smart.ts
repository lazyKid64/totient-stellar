// The smart wallet, in the browser and on the server. Both build the same
// authorization from the same few fields, so the browser signs something it
// made itself, and never bytes that a server handed it.
import { Address, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { CONTRACTS, NETWORK_ID } from "./config";
import { fromHex, toHex } from "./encoding";
import type { Coin } from "./xlm";

/** The token contract of each coin. */
export const COIN_CONTRACTS: Record<Coin, string> = { XLM: CONTRACTS.xlm, USDC: CONTRACTS.usdc };

/** What the owner can have the wallet do. */
export type WalletOp =
  | { kind: "send"; coin: Coin; to: string; amount: number }
  | { kind: "set_passkey"; key: string; credential: string }
  | { kind: "remove_passkey" }
  | { kind: "recover" }
  | { kind: "cancel_recovery" };

/** Makes one approval different from any other: a random number (as text,
 *  since it has 63 bits) and the last ledger it works in. */
export type Once = { nonce: string; until: number };

/** A passkey's answer, in hex. */
export type Assertion = { authenticatorData: string; clientData: string; signature: string };
export type Approval = { sessionPub: string; seq: number; sig: string; passkey?: Assertion };

const bytes = (h: string) => nativeToScVal(Buffer.from(fromHex(h)));
const address = (a: string) => Address.fromString(a).toScVal();

/** The contract call behind an operation. */
function callOf(wallet: string, op: WalletOp): xdr.InvokeContractArgs {
  const call = (id: string, fn: string, args: xdr.ScVal[]) =>
    new xdr.InvokeContractArgs({ contractAddress: Address.fromString(id).toScAddress(), functionName: fn, args });
  if (op.kind === "send") {
    const amount = nativeToScVal(BigInt(op.amount), { type: "i128" });
    return call(COIN_CONTRACTS[op.coin], "transfer", [address(wallet), address(op.to), amount]);
  }
  return call(wallet, op.kind, op.kind === "set_passkey" ? [bytes(op.key), bytes(op.credential)] : []);
}

export function hostFunction(wallet: string, op: WalletOp): xdr.HostFunction {
  return xdr.HostFunction.hostFunctionTypeInvokeContract(callOf(wallet, op));
}

/** One call, and nothing that it calls in turn. */
function only(call: xdr.InvokeContractArgs): xdr.SorobanAuthorizedInvocation {
  return new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call),
    subInvocations: [],
  });
}

/** What the network will ask the wallet to approve, in hex: a hash over the
 *  network, the call with its arguments, and when it stops working. */
export const walletPayload = (wallet: string, op: WalletOp, once: Once): string => payloadOf(only(callOf(wallet, op)), once);

export function payloadOf(invocation: xdr.SorobanAuthorizedInvocation, once: Once): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeSorobanAuthorization(
    new xdr.HashIdPreimageSorobanAuthorization({
      networkId: fromHex(NETWORK_ID),
      nonce: BigInt(once.nonce),
      signatureExpirationLedger: once.until,
      invocation,
    }),
  );
  return toHex(hash(preimage.toXdr()));
}

/** What the session key signs for the wallet contract. */
export const walletAction = (payload: string) => `wallet:${payload}`;

function struct(fields: Record<string, xdr.ScVal>): xdr.ScVal {
  const entry = (key: string) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: "symbol" }), val: fields[key] });
  return xdr.ScVal.scvMap(Object.keys(fields).sort().map(entry));
}

/** The signed authorization that goes into the transaction. */
export const authorization = (wallet: string, op: WalletOp, once: Once, by: Approval): xdr.SorobanAuthorizationEntry =>
  entryOf(wallet, only(callOf(wallet, op)), once, by);

export function entryOf(
  wallet: string,
  rootInvocation: xdr.SorobanAuthorizedInvocation,
  once: Once,
  by: Approval,
): xdr.SorobanAuthorizationEntry {
  const p = by.passkey;
  const passkey =
    p && struct({ authenticator_data: bytes(p.authenticatorData), client_data: bytes(p.clientData), signature: bytes(p.signature) });
  const signature = struct({
    session: bytes(by.sessionPub),
    seq: nativeToScVal(BigInt(by.seq), { type: "u64" }),
    sig: bytes(by.sig),
    passkey: xdr.ScVal.scvVec(passkey ? [passkey] : []),
  });
  const credentials = new xdr.SorobanAddressCredentials({
    address: Address.fromString(wallet).toScAddress(),
    nonce: BigInt(once.nonce),
    signatureExpirationLedger: once.until,
    signature,
  });
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(credentials),
    rootInvocation,
  });
}
