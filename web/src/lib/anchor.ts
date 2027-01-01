// Cashing out through a Stellar anchor: a business that takes a coin on the
// network and pays it out as money. The browser talks to the anchor itself.
//
// SEP-45 proves that the visitor controls the smart wallet, SEP-24 opens the
// anchor's own form, and a normal payment from the wallet follows. This is
// Stellar's public test anchor, which pays no real money.
import { Account, Address, MuxedAccount, scValToNative, xdr } from "@stellar/stellar-sdk";
import { PASSPHRASE } from "./config";
import type { Coin } from "./xlm";

export const ANCHOR = "testanchor.stellar.org";
const BASE = `https://${ANCHOR}`;
/** From the anchor's stellar.toml. */
const AUTH_CONTRACT = "CD3LA6RKF5D2FN2R2L57MWXLBRSEWWENE74YBEFZSSGNJRJGICFGQXMX";
const SIGNING_KEY = "GCHLHDBOKG2JWMJQBTLSL5XG6NO7ESXI2TAQKZXCXWXB5WI2X6W233PR";
/** The test anchor's limits, in either coin. */
export const MIN_CASH_OUT = 1;
export const MAX_CASH_OUT = 10;

const ASSET: Record<Coin, string> = { USDC: "USDC", XLM: "native" };

export type CashOut = {
  id: string;
  status: string;
  /** What to send, as a decimal number, and where. */
  amount_in?: string;
  withdraw_anchor_account?: string;
  withdraw_memo?: string;
  withdraw_memo_type?: string;
  message?: string;
  more_info_url?: string;
};

async function call<T>(path: string, token?: string, body?: object): Promise<T> {
  const r = await fetch(BASE + path, {
    method: body ? "POST" : "GET",
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const reply = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok || !reply) throw new Error(`The anchor refused: ${reply?.error ?? `error ${r.status}`}`);
  return reply;
}

// A list of entries has no type of its own in the SDK, but it is the tail of
// an operation that calls a contract, after the 4-byte-aligned call itself.
const HEAD = xdr.HostFunction.hostFunctionTypeUploadContractWasm(new Uint8Array()).toXdr();
const decodeEntries = (b: Uint8Array): xdr.SorobanAuthorizationEntry[] => xdr.InvokeHostFunctionOp.fromXdr(Buffer.concat([HEAD, b])).auth;
const encodeEntries = (auth: xdr.SorobanAuthorizationEntry[]): string => {
  const hostFunction = xdr.HostFunction.hostFunctionTypeUploadContractWasm(new Uint8Array());
  return Buffer.from(new xdr.InvokeHostFunctionOp({ hostFunction, auth }).toXdr()).subarray(HEAD.length).toString("base64");
};

/** Who an entry is for, or null if it is not an address's own approval. */
function signerOf(e: xdr.SorobanAuthorizationEntry): string | null {
  return e.credentials.type === "sorobanCredentialsAddress" ? Address.fromScAddress(e.credentials.value.address).toString() : null;
}

/** Whether an entry only says "this wallet is signing in at the anchor". */
function onlySignsIn({ rootInvocation: { function: f, subInvocations } }: xdr.SorobanAuthorizationEntry, wallet: string): boolean {
  if (f.type !== "sorobanAuthorizedFunctionTypeContractFn" || subInvocations.length) return false;
  const { contractAddress, functionName, args } = f.value;
  if (Address.fromScAddress(contractAddress).toString() !== AUTH_CONTRACT || String(functionName) !== "web_auth_verify") return false;
  const said = scValToNative(args[0]) as Record<string, string>;
  return (
    args.length === 1 &&
    said.account === wallet &&
    said.home_domain === ANCHOR &&
    said.web_auth_domain === ANCHOR &&
    said.web_auth_domain_account === SIGNING_KEY &&
    !("client_domain" in said)
  );
}

/** Signs in at the anchor as the wallet (SEP-45). `approve` is asked for the
 *  wallet's own entry, signed. The anchor checks it without sending it. */
export async function signInAtAnchor(
  wallet: string,
  approve: (what: xdr.SorobanAuthorizedInvocation, nonce: string) => Promise<xdr.SorobanAuthorizationEntry>,
): Promise<string> {
  const q = new URLSearchParams({ account: wallet, home_domain: ANCHOR });
  const asked = await call<{ authorization_entries: string; network_passphrase?: string }>(`/sep45/auth?${q}`);
  if (asked.network_passphrase && asked.network_passphrase !== PASSPHRASE) throw new Error("The anchor is on another network.");
  const entries = decodeEntries(Buffer.from(asked.authorization_entries, "base64"));
  if (!entries.every((e) => onlySignsIn(e, wallet))) throw new Error("The anchor asked for more than a sign-in, so nothing was signed.");
  const signed = await Promise.all(
    entries.map((e) =>
      signerOf(e) === wallet && e.credentials.type === "sorobanCredentialsAddress"
        ? approve(e.rootInvocation, String(e.credentials.value.nonce))
        : e,
    ),
  );
  return (await call<{ token: string }>("/sep45/auth", undefined, { authorization_entries: encodeEntries(signed) })).token;
}

/** Opens a cash-out (SEP-24). The person fills in the form at `url`. */
export const openCashOut = (token: string, wallet: string, coin: Coin, amount: string) =>
  call<{ id: string; url: string }>("/sep24/transactions/withdraw/interactive", token, {
    asset_code: ASSET[coin],
    account: wallet,
    amount,
  });

export const readCashOut = async (token: string, id: string): Promise<CashOut> =>
  (await call<{ transaction: CashOut }>(`/sep24/transaction?id=${encodeURIComponent(id)}`, token)).transaction;

/** The address to pay. A contract's payment can't carry a memo, so the
 *  anchor's number for it goes into the address itself (M...). */
export function payTo({ withdraw_anchor_account: account, withdraw_memo: memo, withdraw_memo_type: type }: CashOut): string {
  if (!account) throw new Error("The anchor has not said where to pay yet.");
  if (!memo) return account;
  if (type !== "id") throw new Error("The anchor wants a memo that a smart wallet can't send.");
  return new MuxedAccount(new Account(account, "0"), memo).accountId();
}
