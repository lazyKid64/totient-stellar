import { Account, Contract, Keypair, nativeToScVal, TransactionBuilder } from "@stellar/stellar-sdk/base";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { CLIENT_ID, CONTRACTS, NETWORK_ID, PASSPHRASE } from "./config";
import { fromHex, identityOf, loginNonce, toHex } from "./encoding";
import { checkLogin, decodeLoginCall, googleModulus, normalizeHash, verifyRs256 } from "./txcheck";

const NOW = 1_797_000_000;
const SESSION = "ab".repeat(32);
const ENDS = NOW + 1800;
const IDENTITY = identityOf("https://accounts.google.com", CLIENT_ID, "42");

let token: string;
let modulus: string;
let login: { xdr: string; hash: string };

function call(contract: string, fn: string): { xdr: string; hash: string } {
  const bytes = (b: Uint8Array) => nativeToScVal(Buffer.from(b), { type: "bytes" });
  const args = [bytes(new TextEncoder().encode(token)), bytes(fromHex(SESSION)), nativeToScVal(ENDS, { type: "u64" })];
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), { fee: "100", networkPassphrase: PASSPHRASE })
    .addOperation(new Contract(contract).call(fn, ...args))
    .setTimeout(0)
    .build();
  return { xdr: tx.toXDR(), hash: toHex(tx.hash()) };
}

beforeAll(async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256", { modulusLength: 2048 });
  const nonce = loginNonce(NETWORK_ID, CONTRACTS.login, fromHex(SESSION), ENDS);
  token = await new SignJWT({ iss: "https://accounts.google.com", aud: CLIENT_ID, sub: "42", iat: NOW, exp: NOW + 3600, nonce })
    .setProtectedHeader({ alg: "RS256", kid: "k1", typ: "JWT" })
    .sign(privateKey);
  modulus = googleModulus({ keys: [{ kid: "k1", n: (await exportJWK(publicKey)).n }] }, "k1")!;
  login = call(CONTRACTS.login, "login");
});

describe("reading a transaction", () => {
  it("takes a hash in hex and refuses anything else", () => {
    expect(normalizeHash(` 0x${login.hash.toUpperCase()} `)).toBe(login.hash);
    for (const bad of ["", "abc", login.hash.slice(1), "z".repeat(64)]) expect(normalizeHash(bad)).toBeNull();
  });

  it("finds the login call, and only in the login contract", () => {
    expect(decodeLoginCall(login.xdr)).toMatchObject({ fn: "login", token, sessionPub: SESSION, sessionExpiry: ENDS });
    expect(() => decodeLoginCall(call(CONTRACTS.poll, "login").xdr)).toThrow(/not a sign-in/);
    expect(() => decodeLoginCall("AAAA")).toThrow();
  });
});

describe("verifyRs256", () => {
  it("accepts the real signature, and no other payload or key", async () => {
    expect(await verifyRs256(token, fromHex(modulus))).toBe(true);
    const [h, p, s] = token.split(".");
    expect(await verifyRs256([h, (p[0] === "e" ? "f" : "e") + p.slice(1), s].join("."), fromHex(modulus))).toBe(false);
    const other = fromHex(modulus);
    other[100] ^= 1;
    expect(await verifyRs256(token, other)).toBe(false);
  });
});

describe("checkLogin", () => {
  const check = (changed: Partial<Parameters<typeof checkLogin>[0]> = {}) =>
    checkLogin({
      hashHex: login.hash,
      xdr: login.xdr,
      identity: IDENTITY,
      chainModulusHex: modulus,
      googleModulusHex: modulus,
      closedAt: NOW + 5,
      ...changed,
    });
  const failed = async (changed: Parameters<typeof check>[0]) => (await check(changed)).checks.filter((c) => !c.ok).map((c) => c.rule);
  const unverified = async (changed: Parameters<typeof check>[0]) =>
    (await check(changed)).checks.filter((c) => c.unverified).map((c) => c.rule);

  it("passes every rule for an honest login", async () => {
    expect(await check()).toMatchObject({ hashMatches: true, signatureValid: true, googleMatch: "match", kid: "k1" });
    expect(await failed({})).toEqual([]);
    expect(await unverified({})).toEqual([]);
  });

  it("flags another transaction, and a registry key that is not Google's", async () => {
    expect((await check({ hashHex: "0".repeat(64) })).hashMatches).toBe(false);
    expect(await failed({ googleModulusHex: "ff".repeat(256) })).toEqual(["5"]);
  });

  it("calls a check it could not run unverified, not passed", async () => {
    expect(await unverified({ googleModulusHex: null })).toEqual(["5"]);
    expect(await unverified({ googleModulusHex: undefined, closedAt: null })).toEqual(["5", "12", "15"]);
  });

  it("compares the token's times with the ledger's", async () => {
    expect(await failed({ closedAt: NOW + 3600 })).toEqual(["12", "15"]);
    expect(await failed({ closedAt: NOW - 120 })).toEqual(["12"]);
  });
});
