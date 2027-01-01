// The private identity of a Google account, as circuits/private-login/src/
// identity.nr defines it. The salt service runs `evaluate` with its secret key;
// the browser runs `check` on the answer before it spends time on a proof.
import { weierstrass } from "@noble/curves/abstract/weierstrass.js";
import { bytesToNumberBE, numberToBytesBE } from "@noble/curves/utils.js";
import { sha512 } from "@noble/hashes/sha2.js";
import { hmac } from "@noble/hashes/hmac.js";
import { P, poseidon2 } from "./poseidon2.ts";

/** Tries of map_to_curve. */
export const TRIES = 32;

/** Grumpkin, the curve whose coordinates are BN254 scalars: y² = x³ − 17. */
const Grumpkin = weierstrass({
  p: P,
  n: 0x30644e72e131a029b85045b68181585d97816a916871ca8d3c208c16d87cfd47n,
  h: 1n,
  a: 0n,
  b: P - 17n,
  Gx: 1n,
  Gy: 17631683881184975370165255887551781615748388533673675138860n,
});
type Point = InstanceType<typeof Grumpkin>;
const N = Grumpkin.Fn.ORDER;
const Fp = Grumpkin.Fp;

const tag = (name: string) => bytesToNumberBE(new TextEncoder().encode(`totient/zk/${name}`));
const TAG_ACCOUNT = tag("account");
const TAG_CURVE = tag("curve");
const TAG_PROOF = tag("proof");
const TAG_IDENTITY = tag("identity");

const hex = (n: bigint) => n.toString(16).padStart(64, "0");
const num = (h: string) => {
  if (!/^[0-9a-f]{64}$/.test(h)) throw new Error("not 32 bytes of hex");
  return BigInt(`0x${h}`);
};

/** What the salt service answers. Every number is 32 bytes of hex. */
export type Salt = { point: [string, string]; challenge: string; response: string };

/** An account number's digits as one number in base 256. */
export function subjectField(sub: string): bigint {
  if (!/^[0-9]{1,24}$/.test(sub)) throw new Error("unexpected Google account number");
  return bytesToNumberBE(new TextEncoder().encode(sub));
}

/** The first of H(seed, 0), H(seed, 1), ... that is a point's x, and for every
 *  try the root that shows whether it is one. */
export function mapToCurve(sub: string): { point: Point; roots: bigint[] } {
  const seed = poseidon2([TAG_ACCOUNT, subjectField(sub)]);
  let point: Point | undefined;
  const roots = Array.from({ length: TRIES }, (_, i) => {
    const x = poseidon2([TAG_CURVE, seed, BigInt(i)]);
    const y2 = Fp.create(x * x * x - 17n);
    const isPoint = Fp.pow(y2, (P - 1n) / 2n) === 1n;
    const root = Fp.sqrt(isPoint ? y2 : Fp.mul(5n, y2));
    // Both roots work in the circuit; service and browser must take the same.
    const y = root < P - root ? root : P - root;
    if (isPoint) point ??= Grumpkin.fromAffine({ x, y });
    return y;
  });
  if (!point) throw new Error("this account number maps to no point");
  return { point, roots };
}

function challenge(key: Point, p: Point, y: Point, r1: Point, r2: Point): bigint {
  return poseidon2([TAG_PROOF, ...[key, p, y, r1, r2].flatMap((q) => [q.x, q.y])]);
}

/** The service's public key, x and y in hex. */
export function publicKey(secret: string): [string, string] {
  const k = Grumpkin.BASE.multiply(num(secret));
  return [hex(k.x), hex(k.y)];
}

/** What the service computes for an account number, with a Chaum-Pedersen proof
 *  that it used its key. The caller must have checked that the person asking
 *  owns the account. */
export function evaluate(secret: string, sub: string): Salt {
  const k = num(secret);
  const { point: p } = mapToCurve(sub);
  const y = p.multiply(k);
  // A nonce derived from the key and the input cannot repeat for another input.
  const w = (bytesToNumberBE(hmac(sha512, numberToBytesBE(k, 32), numberToBytesBE(p.x, 32))) % (N - 1n)) + 1n;
  const c = challenge(Grumpkin.BASE.multiply(k), p, y, Grumpkin.BASE.multiply(w), p.multiply(w));
  return { point: [hex(y.x), hex(y.y)], challenge: hex(c), response: hex((((w - c * k) % N) + N) % N) };
}

/** Checks the service's answer as the circuit will, and returns the identity. */
export function check(key: [string, string], sub: string, salt: Salt): string {
  const k = Grumpkin.fromAffine({ x: num(key[0]), y: num(key[1]) });
  const y = Grumpkin.fromAffine({ x: num(salt.point[0]), y: num(salt.point[1]) });
  k.assertValidity();
  y.assertValidity();
  const { point: p } = mapToCurve(sub);
  const c = num(salt.challenge);
  const s = num(salt.response);
  const sum = (a: Point, b: Point) => a.multiplyUnsafe(s).add(b.multiplyUnsafe(c));
  if (s >= N || challenge(k, p, y, sum(Grumpkin.BASE, k), sum(p, y)) !== c) {
    throw new Error("the salt service's answer does not match its public key");
  }
  return hex(poseidon2([TAG_IDENTITY, y.x]));
}
