// The Merkle trees of company votes and list payouts. A node is
// SHA-256(0x01 || left || right); each contract says what its leaves are.
import { sha256 } from "@noble/hashes/sha2.js";
import { concat, fromHex, toHex } from "./encoding";

/** SHA-256(0x00 || parts): a leaf never looks like a node. */
export const leafOf = (...parts: Uint8Array[]) => sha256(concat([new Uint8Array([0]), ...parts]));
const node = (l: Uint8Array, r: Uint8Array) => sha256(concat([new Uint8Array([1]), l, r]));

/** The root over leaves, padded with zeros to a power of two, and the proof
 *  (hex siblings, leaf first) of each. */
export function treeOf(leaves: Uint8Array[]): { root: string; proofs: string[] } {
  let width = 1;
  while (width < leaves.length) width *= 2;
  const levels = [Array.from({ length: width }, (_, i) => leaves[i] ?? new Uint8Array(32))];
  while (levels[levels.length - 1].length > 1) {
    const l = levels[levels.length - 1];
    levels.push(Array.from({ length: l.length / 2 }, (_, i) => node(l[2 * i], l[2 * i + 1])));
  }
  const proofs = leaves.map((_, i) =>
    levels
      .slice(0, -1)
      .map((l, d) => toHex(l[(i >> d) ^ 1]))
      .join(""),
  );
  return { root: toHex(levels[levels.length - 1][0]), proofs };
}

/** Whether leaf is number index of count under root (the contracts' rule). */
export function inTree(root: string, count: number, index: number, leaf: Uint8Array, proof: string): boolean {
  if (!Number.isSafeInteger(index) || index < 0 || index >= count) return false;
  let h = leaf;
  let i = index;
  let at = 0;
  for (let width = 1; width < count; width *= 2) {
    const sib = proof.slice(at, at + 64);
    if (sib.length !== 64) return false;
    h = i % 2 === 0 ? node(h, fromHex(sib)) : node(fromHex(sib), h);
    i = Math.floor(i / 2);
    at += 64;
  }
  return at === proof.length && toHex(h) === root;
}
