// Poseidon2, the hash the private sign-in circuit uses. It gives the same
// result as `Poseidon2::hash(input, N)` in Noir: a sponge with rate 3 whose
// capacity starts as the input's length.
import { DIAGONAL, ROUND_CONSTANTS } from "./constants.ts";

/** The BN254 scalar field, which Noir calls Field. */
export const P = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;
const FULL = 4;

const sbox = (x: bigint) => {
  const s = (x * x) % P;
  return (((s * s) % P) * x) % P;
};

function external([a, b, c, d]: bigint[]): bigint[] {
  const t0 = a + b;
  const t1 = c + d;
  const t2 = 2n * b + t1;
  const t3 = 2n * d + t0;
  const t4 = 4n * t1 + t3;
  const t5 = 4n * t0 + t2;
  return [t3 + t5, t5, t2 + t4, t4].map((x) => x % P);
}

export function permute(input: bigint[]): bigint[] {
  let s = external(input);
  ROUND_CONSTANTS.forEach((rc, round) => {
    if (round < FULL || round >= ROUND_CONSTANTS.length - FULL) {
      s = external(s.map((x, i) => sbox(x + rc[i])));
    } else {
      s[0] = sbox(s[0] + rc[0]);
      const sum = s[0] + s[1] + s[2] + s[3];
      s = s.map((x, i) => (x * DIAGONAL[i] + sum) % P);
    }
  });
  return s;
}

export function poseidon2(input: bigint[]): bigint {
  let s = [0n, 0n, 0n, BigInt(input.length) << 64n];
  for (let i = 0; i < input.length; i += 3) {
    s = permute(s.map((x, j) => (j < 3 ? (x + (input[i + j] ?? 0n)) % P : x)));
  }
  return s[0];
}
