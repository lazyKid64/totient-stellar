// Re-checks a Totient login transaction in the browser, from raw bytes.
//
// The server only relays two public things: the transaction bytes the node
// stored, and the key modulus the registry holds. Neither has to be trusted:
// the bytes must hash to the transaction hash the user typed, and the modulus
// is compared with the key Google itself publishes, fetched by the browser
// straight from Google. Everything else (decoding, the RS256 signature, the
// numbered rules) runs here.
import { Address, FeeBumpTransaction, scValToNative, type Transaction, TransactionBuilder } from "@stellar/stellar-sdk/base";
import { CLIENT_ID, CONTRACTS, LINK_SUFFIX, MAX_SESSION_SECONDS, NETWORK_ID, PASSPHRASE } from "./config";
import { b64url, fromHex, toHex } from "./encoding";
import { type Check, loginChecks, when } from "./inspect";
import { peek } from "./oauth";

// The login contract allows a token issued up to this many seconds in the future (libs/jwt MAX_CLOCK_SKEW).
const MAX_CLOCK_SKEW = 60;

/** A transaction hash typed by a user, as 64 lowercase hex characters. */
export function normalizeHash(input: string): string | null {
  const s = input.trim().replace(/^0x/, "").toLowerCase();
  return /^[0-9a-f]{64}$/.test(s) ? s : null;
}

export type LoginCall = {
  fn: "login" | "link_wallet";
  contract: string;
  /** Who sent and paid for the transaction. */
  source: string;
  /** The wallet to link, for link_wallet. */
  wallet?: string;
  token: string;
  sessionPub: string;
  sessionExpiry: number;
};

function parseTransaction(xdr: string): Transaction {
  const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
  return tx instanceof FeeBumpTransaction ? tx.innerTransaction : tx;
}

/** Finds the login or link_wallet call in a transaction (base64 XDR). */
export function decodeLoginCall(xdr: string): LoginCall {
  const tx = parseTransaction(xdr);
  const seen: string[] = [];
  for (const op of tx.operations) {
    if (op.type !== "invokeHostFunction" || op.func.type !== "hostFunctionTypeInvokeContract") {
      seen.push(op.type);
      continue;
    }
    const call = op.func.value;
    const contract = Address.fromScAddress(call.contractAddress).toString();
    const fn = String(call.functionName);
    seen.push(`${fn} on ${contract}`);
    if (contract !== CONTRACTS.login || (fn !== "login" && fn !== "link_wallet")) continue;
    const args = call.args.map((v) => scValToNative(v) as unknown);
    const wallet = fn === "link_wallet" ? String(args.shift()) : undefined;
    const [token, session, expires] = args as [Uint8Array, Uint8Array, bigint];
    return {
      fn,
      contract,
      source: tx.source,
      wallet,
      token: new TextDecoder().decode(token),
      sessionPub: toHex(session),
      sessionExpiry: Number(expires),
    };
  }
  throw new Error(
    `This transaction is ${seen.length ? seen.join(", ") : "empty"}, not a sign-in. This page checks Totient sign-ins (login or link_wallet); a vote or guestbook entry is checked on chain by authorize, and its signer shows on the public proof page.`,
  );
}

function base64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function b64urlToBytes(s: string): Uint8Array {
  return base64ToBytes(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
}

/** Verifies an RS256 JWT signature with WebCrypto against a raw 2048-bit modulus (e = 65537). */
export async function verifyRs256(token: string, modulus: Uint8Array): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "RSA", n: b64url(modulus), e: "AQAB", alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]) as BufferSource, signed as BufferSource);
}

/** The modulus Google publishes for kid, as hex, or null if Google no longer lists it. */
export function googleModulus(jwks: { keys?: { kid?: string; n?: string }[] }, kid: string): string | null {
  const k = jwks.keys?.find((x) => x.kid === kid);
  return k?.n ? toHex(b64urlToBytes(k.n)) : null;
}

/** Strips the leading zero bytes some encoders add, so two moduli compare by value. */
function trimHex(h: string): string {
  return h.toLowerCase().replace(/^(00)+/, "");
}

export type Verdict = {
  call: LoginCall;
  kid: string;
  hashMatches: boolean;
  signatureValid: boolean;
  googleMatch: "match" | "mismatch" | "unlisted" | "unavailable";
  checks: Check[];
};

/** Runs every browser-side check on a login transaction. */
export async function checkLogin(opts: {
  hashHex: string;
  /** The transaction envelope, as base64 XDR. */
  xdr: string;
  identity: string;
  chainModulusHex: string;
  googleModulusHex: string | null | undefined;
  /** When the ledger with the transaction closed, in Unix seconds, if known. */
  closedAt?: number | null;
}): Promise<Verdict> {
  const hashMatches = toHex(parseTransaction(opts.xdr).hash()) === opts.hashHex;
  const call = decodeLoginCall(opts.xdr);
  const kid = String(peek(call.token)?.header.kid ?? "");
  const signatureValid = /^[0-9a-f]{512}$/.test(trimHex(opts.chainModulusHex).padStart(512, "0"))
    ? await verifyRs256(call.token, fromHex(trimHex(opts.chainModulusHex).padStart(512, "0"))).catch(() => false)
    : false;
  const googleMatch =
    opts.googleModulusHex === undefined
      ? "unavailable"
      : opts.googleModulusHex === null
        ? "unlisted"
        : trimHex(opts.googleModulusHex) === trimHex(opts.chainModulusHex)
          ? "match"
          : "mismatch";
  const nonceContract = call.wallet ? call.contract + LINK_SUFFIX + call.wallet : call.contract;
  const checks = loginChecks({
    token: call.token,
    sessionPub: call.sessionPub,
    sessionExpiry: call.sessionExpiry,
    identity: opts.identity,
    networkId: NETWORK_ID,
    loginContract: nonceContract,
    clientId: CLIENT_ID,
  }).map((c) => {
    if (c.rule === "5") {
      return {
        ...c,
        title: "Key from the on-chain registry",
        value: `kid ${kid.slice(0, 12)}… modulus read from the registry; Google's own list: ${googleMatch}`,
        ok: googleMatch !== "mismatch",
        unverified: googleMatch === "unlisted" || googleMatch === "unavailable",
      };
    }
    const tok = peek(call.token)?.payload ?? {};
    const iat = Number(tok.iat);
    const exp = Number(tok.exp);
    const now = opts.closedAt;
    if (c.rule === "12") {
      if (!now) return { ...c, value: `${c.value}; ledger time unknown, so not compared`, unverified: true };
      return {
        ...c,
        value: `ledger time ${when(now)}: token issued ${when(iat)}, expires ${when(exp)} (${Math.round((exp - iat) / 60)} min lifetime, limit 60)`,
        ok: c.ok && now < exp && iat <= now + MAX_CLOCK_SKEW,
      };
    }
    if (c.rule === "15") {
      if (!now) return { ...c, value: `${c.value}; ledger time unknown, so not compared`, unverified: true };
      return {
        ...c,
        value: `session ends ${when(call.sessionExpiry)}, ${Math.round((call.sessionExpiry - now) / 60)} min after the ledger, not after the token`,
        ok: c.ok && call.sessionExpiry > now && call.sessionExpiry <= now + MAX_SESSION_SECONDS,
      };
    }
    if (c.rule === "16") {
      return {
        ...c,
        value: "the chain accepted this transaction, so the token's nonce was unused; sending the same token again fails",
        ok: true,
      };
    }
    if (c.rule === "6–9") {
      return {
        ...c,
        title: "RS256 signature, re-verified in this browser",
        value: signatureValid ? "valid (WebCrypto, RSASSA-PKCS1-v1_5 SHA-256)" : "INVALID",
        ok: signatureValid,
      };
    }
    return c;
  });
  return { call, kid, hashMatches, signatureValid, googleMatch, checks };
}
