// Makes the salt service's key, or prints the public half of SALT_SECRET.
//
//   node --experimental-strip-types tools/zk/salt_key.mjs new
//   SALT_SECRET=<64 hex> node --experimental-strip-types tools/zk/salt_key.mjs public
import { randomBytes } from "node:crypto";
import { publicKey } from "../../web/src/lib/zk/account.ts";

const ORDER = 0x30644e72e131a029b85045b68181585d97816a916871ca8d3c208c16d87cfd47n;

if (process.argv[2] === "new") {
  const secret = (BigInt(`0x${randomBytes(48).toString("hex")}`) % (ORDER - 1n)) + 1n;
  console.log(secret.toString(16).padStart(64, "0"));
} else {
  console.log(publicKey(process.env.SALT_SECRET ?? "").join(""));
}
