// Byte-exact encoders shared with the contracts. Every field is prefixed with
// its length as 2 bytes big-endian; integers are 8 bytes big-endian. A network
// is named by its id in hex, a contract by its C... address.
import { sha256 } from "@noble/hashes/sha2.js";

const utf8 = new TextEncoder();

export function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Length-prefixed bytes. */
export function field(b: Uint8Array | string): Uint8Array {
  const bytes = typeof b === "string" ? utf8.encode(b) : b;
  if (bytes.length > 0xffff) throw new Error("field longer than 65535 bytes");
  const out = new Uint8Array(2 + bytes.length);
  out[0] = bytes.length >> 8;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

/** 8 bytes, big-endian. */
export function u64(n: number | bigint): Uint8Array {
  const v = BigInt(n);
  if (v < BigInt(0) || v > BigInt("18446744073709551615")) throw new Error("u64 out of range");
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, v, false);
  return out;
}

export function b64url(b: Uint8Array): string {
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function unb64url(s: string): Uint8Array {
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}

export function toHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function fromHex(h: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})*$/.test(h)) throw new Error("not lowercase hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16);
  return out;
}

/** The nonce Google must sign: binds network, login contract, session key and expiry. */
export function loginNonce(networkId: string, contract: string, sessionPub: Uint8Array, sessionExpiry: number): string {
  if (sessionPub.length !== 32) throw new Error("session key must be 32 bytes");
  return b64url(
    sha256(concat([field("totient/v1/nonce"), field(networkId), field(contract), field(sessionPub), field(u64(sessionExpiry))])),
  );
}

/** Marks a signed message as an action for the login contract. */
export const ACTION_TAG = "totient/v2/action";

/** The bytes a session key signs for authorize. callerContract is "" for a direct call. */
export function actionMessage(
  networkId: string,
  loginContract: string,
  callerContract: string,
  action: string,
  seq: number | bigint,
): Uint8Array {
  return concat([field(ACTION_TAG), field(networkId), field(loginContract), field(callerContract), field(action), field(u64(seq))]);
}

/** The on-chain identity of a Google account for one client ID (hex). */
export function identityOf(issuer: string, aud: string, sub: string): string {
  return toHex(sha256(concat([field("totient/v1/id"), field(issuer), field(aud), field(sub)])));
}

/** The action string the poll contract passes to authorize. */
export function voteAction(pollId: number, option: number): string {
  return `vote:${pollId}:${option}`;
}

// Action strings that the account contract passes to authorize. Amounts are in stroops.
export function sendAccountAction(to: string, stroops: number): string {
  return `account:send:${to}:${stroops}`;
}

export function transferAccountAction(toIdentity: string, stroops: number): string {
  return `account:pay:${toIdentity}:${stroops}`;
}

/** What a session signs to mint its badge. */
export const MINT_BADGE = "badge:mint";

// Claim links: one action each for claiming, making and cancelling a gift.
export function claimAction(linkPub: string): string {
  return `account:claim:${linkPub}`;
}

export function giftAction(linkPub: string, stroops: number, ttlSeconds: number): string {
  return `account:gift:${linkPub}:${stroops}:${ttlSeconds}`;
}

export function cancelGiftAction(linkPub: string): string {
  return `account:ungift:${linkPub}`;
}

/** The bytes a link key signs for the identity that claims, so nobody who
 *  sees the claim can redirect the gift. */
export function claimMessage(networkId: string, accountContract: string, linkPub: string, identity: string): Uint8Array {
  return concat([field("totient/account/claim"), field(networkId), field(accountContract), field(linkPub), field(identity)]);
}
