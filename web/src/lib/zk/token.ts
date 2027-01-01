// Turns a Google token into the inputs of the private sign-in circuit
// (circuits/private-login). The layout is the one payload.nr reads.
import { sha256 } from "@noble/hashes/sha2.js";
import { mapToCurve, type Salt } from "./account.ts";

const MAX_PAYLOAD = 540;
const LIMBS = 18;

const HEADER = /^\{"alg":"RS256","kid":"([0-9a-f]{40})","typ":"JWT"\}$/;
/** Google's claims in Google's order; `hd` only for Google Workspace accounts. */
const PAYLOAD =
  /^\{"iss":"https:\/\/accounts\.google\.com","azp":"([\w.-]+)","aud":"\1","sub":"(\d{1,24})"(?:,"hd":"([a-zA-Z0-9.-]{1,64})")?,"nonce":"([0-9a-f]{64})","nbf":\d{10},"iat":(\d{10}),"exp":(\d{10}),/;

export type PrivateToken = { kid: string; aud: string; sub: string; nonce: string; issued: number; expires: number };
/** The inputs as Noir takes them: numbers in decimal or 0x hex. */
export type Inputs = Record<string, unknown>;

const utf8 = new TextEncoder();
const num = (b: Uint8Array) => b.reduce((n, x) => (n << 8n) | BigInt(x), 0n);
const field = (n: bigint) => `0x${n.toString(16)}`;

function decode(part: string): Uint8Array {
  const s = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

const text = (part: string) => new TextDecoder().decode(decode(part));

/** Reads a token the circuit can prove, or throws. Checks no signature. */
export function readToken(token: string): PrivateToken {
  const parts = token.split(".");
  const header = parts.length === 3 && HEADER.exec(text(parts[0]));
  const payload = header && PAYLOAD.exec(text(parts[1]));
  if (!payload || parts[1].length > (MAX_PAYLOAD / 3) * 4) {
    throw new Error("Google's token has a format that private sign-in does not know");
  }
  const [, aud, sub, , nonce, iat, exp] = payload;
  return { kid: header[1], aud, sub, nonce, issued: Number(iat), expires: Number(exp) };
}

/** Names the network and the private login contract inside the nonce. */
export function domain(networkId: string, contract: string): bigint {
  const parts = ["totient/v1/private-login", networkId, contract].flatMap((s) => {
    const b = utf8.encode(s);
    return [b.length >> 8, b.length & 255, ...b];
  });
  return num(sha256(Uint8Array.from(parts)).subarray(0, 31));
}

const bytes = (n: bigint, length: number) => Uint8Array.from({ length }, (_, i) => Number((n >> BigInt(8 * (length - 1 - i))) & 255n));

/** The nonce for Google: it commits to the contract, the session key and its
 *  expiry, and `blind` keeps Google from recognising the key on chain. */
export function privateNonce(where: bigint, session: Uint8Array, expires: number, blind: Uint8Array): string {
  if (session.length !== 32 || blind.length !== 32) throw new Error("the session key and the blind are 32 bytes");
  const message = [utf8.encode("totient/zk/nonce"), bytes(where, 31), session, bytes(BigInt(expires), 8), blind];
  const hash = sha256(Uint8Array.from(message.flatMap((b) => [...b])));
  return Array.from(hash, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** A 2048-bit number in 120-bit limbs, least significant first. */
export const limbs = (n: bigint) => Array.from({ length: LIMBS }, (_, i) => field((n >> BigInt(120 * i)) & ((1n << 120n) - 1n)));

export function circuitInputs(a: {
  token: string;
  where: bigint;
  session: Uint8Array;
  expires: number;
  blind: Uint8Array;
  modulus: Uint8Array;
  saltKey: [string, string];
  salt: Salt;
}): Inputs {
  const { kid, sub } = readToken(a.token);
  const [, claims, signature] = a.token.split(".");
  const payload = decode(claims);
  const padded = new Uint8Array(MAX_PAYLOAD);
  padded.set(payload);
  const hd = PAYLOAD.exec(new TextDecoder().decode(payload))?.[3] ?? "";
  const n = num(a.modulus);
  const s = BigInt(`0x${a.salt.response}`);
  return {
    domain: field(a.where),
    session: [field(num(a.session.subarray(0, 16))), field(num(a.session.subarray(16)))],
    expires: a.expires,
    modulus: limbs(n),
    salt_key: a.saltKey.map((h) => `0x${h}`),
    kid: [...utf8.encode(kid)],
    claims: [...padded],
    claims_chars: claims.length,
    sub_len: sub.length,
    domain_len: hd.length,
    signature: limbs(num(decode(signature))),
    redc: limbs((1n << 4102n) / n),
    blind: [...a.blind],
    salt: {
      roots: mapToCurve(sub).roots.map(field),
      point: a.salt.point.map((h) => `0x${h}`),
      challenge: `0x${a.salt.challenge}`,
      response: [field(s & ((1n << 128n) - 1n)), field(s >> 128n)],
    },
  };
}
