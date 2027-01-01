// Writes contracts/testdata/private_login.json: real proofs for the contract
// tests, made for a fixed contract address on the test ledger, with a stand-in
// for Google's key. Needs bb 6.1.0 and `npm ci` in web/.
//
//   node --experimental-strip-types tools/zk/fixture.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { check, evaluate, publicKey } from "../../web/src/lib/zk/account.ts";
import { KID, newGoogle, payloadText, sign } from "../../web/src/lib/zk/testkit.ts";
import { circuitInputs, domain, privateNonce } from "../../web/src/lib/zk/token.ts";

const root = resolve(import.meta.dirname, "../..");
const require = createRequire(join(root, "web/package.json"));
const { Noir } = require("@noir-lang/noir_js");
const { ed25519 } = await import(require.resolve("@noble/curves/ed25519.js"));

const NOW = 1_797_000_000;
// The test ledger's network id, and an address the tests deploy to.
const NETWORK = "00".repeat(32);
const CONTRACT = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
const circuit = join(root, "web/public/zk/private-login.json");

const hex = (b) => Buffer.from(b).toString("hex");
const google = newGoogle();
const secret = "07".repeat(32);
const saltKey = publicKey(secret);
const where = domain(NETWORK, CONTRACT);
const noir = new Noir(JSON.parse(readFileSync(circuit, "utf8")));

async function login(sub, seed, hd) {
  const session = ed25519.getPublicKey(new Uint8Array(32).fill(seed));
  const expires = NOW + 1800;
  const blind = new Uint8Array(32).fill(seed + 100);
  const nonce = privateNonce(where, session, expires, blind);
  const token = sign(google, payloadText({ sub, nonce, iat: NOW - 100, exp: NOW + 3500, hd }));
  const salt = evaluate(secret, sub);
  const inputs = circuitInputs({ token, where, session, expires, blind, modulus: google.modulus, saltKey, salt });
  const { witness } = await noir.execute(inputs);
  const dir = mkdtempSync(join(tmpdir(), "totient-zk-"));
  writeFileSync(join(dir, "w.gz"), witness);
  execFileSync("bb", ["prove", "-t", "evm", "-b", circuit, "-w", join(dir, "w.gz"), "-o", dir, "--write_vk", "--verify"], { stdio: "ignore" });
  const out = {
    seed,
    expires,
    identity: check(saltKey, sub, salt),
    public_inputs: hex(readFileSync(join(dir, "public_inputs"))),
    proof: hex(readFileSync(join(dir, "proof"))),
  };
  rmSync(dir, { recursive: true });
  return out;
}

const fixture = {
  contract: CONTRACT,
  kid: KID,
  modulus: hex(google.modulus),
  salt_key: saltKey.join(""),
  alice: await login("123456789012345678901", 1),
  alice_again: await login("123456789012345678901", 2),
  bob: await login("98765432109876543210", 3, "example.com"),
};
writeFileSync(join(root, "contracts/testdata/private_login.json"), JSON.stringify(fixture, null, 1) + "\n");
console.log("wrote contracts/testdata/private_login.json");
