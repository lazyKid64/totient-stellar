// Writes web/public/zk/srs.bin: the public points that proofs are made with,
// from Aztec's Ignition ceremony (176 participants, 2020). It holds 2^17 points
// of G1 as bb compresses them: x, with the top bit telling whether y is odd.
//
//   node tools/zk/srs.mjs
//
// A wrong file could only make proofs that fail: the contract has the
// ceremony's other half in the verifier's own code.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const URL_ = "https://aztec-ignition.s3.amazonaws.com/MAIN%20IGNITION/flat/g1.dat";
const POINTS = 2 ** 17;
const SHA256 = "fad8203ae1fd103658d4bb33b2b4cf126a28352b5de4684737cff23cc15fb94b";

const res = await fetch(URL_, { headers: { range: `bytes=0-${64 * POINTS - 1}` } });
const flat = Buffer.from(await res.arrayBuffer());
if (flat.length !== 64 * POINTS) throw new Error(`expected ${64 * POINTS} bytes, got ${flat.length}`);

const out = Buffer.alloc(32 * POINTS);
for (let i = 0; i < POINTS; i++) {
  flat.copy(out, 32 * i, 64 * i, 64 * i + 32);
  if (flat[64 * i + 63] & 1) out[32 * i] |= 0x80;
}
const hash = createHash("sha256").update(out).digest("hex");
if (hash !== SHA256) throw new Error(`unexpected points: ${hash}`);
writeFileSync(new URL("../../web/public/zk/srs.bin", import.meta.url), out);
console.log(`wrote web/public/zk/srs.bin, sha256 ${hash}`);
