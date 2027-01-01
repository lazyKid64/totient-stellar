import { createPublicKey } from "node:crypto";
import { createLocalJWKSet } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { CONTRACTS, NETWORK_ID } from "../config";
import { fromHex, loginNonce } from "../encoding";
import { saltFor, saltSubject } from "./salt";
import { KID, newGoogle, payloadText, sign } from "./testkit";
import { domain, privateNonce } from "./token";

const google = newGoogle();
const keys = createLocalJWKSet({
  keys: [{ ...createPublicKey(google.key).export({ format: "jwk" }), kid: KID, alg: "RS256", use: "sig" } as never],
});
const now = 1_797_000_000;
const sessionPub = "ab".repeat(32);
const sessionExpiry = now + 1800;
const blind = "cd".repeat(32);
const sub = "123456789012345678901";
const privately = (where = CONTRACTS.privateLogin) =>
  privateNonce(domain(NETWORK_ID, where), fromHex(sessionPub), sessionExpiry, fromHex(blind));
const token = (nonce: string, change = {}, signer = google) =>
  sign(signer, payloadText({ sub, nonce, iat: now - 5, exp: now + 3595, ...change }));
const ask = (body: object) => saltSubject({ token: token(privately()), sessionPub, sessionExpiry, blind, ...body }, now, keys);

describe("who may ask the salt service", () => {
  it("answers the browser that started the sign-in", async () => {
    expect(await ask({})).toBe(sub);
  });
  it("refuses a token copied from a public sign-in, which is on chain for all to read", async () => {
    const copied = token(loginNonce(NETWORK_ID, CONTRACTS.login, fromHex(sessionPub), sessionExpiry));
    await expect(ask({ token: copied })).rejects.toThrow(/not made for a private sign-in/);
  });
  it("refuses a token without the secret blind, or for another key, time or contract", async () => {
    const no = /not made for a private sign-in/;
    await expect(ask({ blind: "ce".repeat(32) })).rejects.toThrow(no);
    await expect(ask({ sessionPub: "ac".repeat(32) })).rejects.toThrow(no);
    await expect(ask({ sessionExpiry: sessionExpiry - 1 })).rejects.toThrow(no);
    await expect(ask({ token: token(privately(CONTRACTS.login)) })).rejects.toThrow(no);
  });
  it("refuses an expired token and one that Google did not sign", async () => {
    await expect(ask({ token: token(privately(), { iat: now - 4000, exp: now - 400 }) })).rejects.toThrow(/rejected/);
    await expect(ask({ token: token(privately(), {}, newGoogle()) })).rejects.toThrow(/rejected/);
  });
});

describe("the salt key", () => {
  beforeAll(() => void delete process.env.SALT_SECRET);
  it("must be the one the contract knows", () => {
    expect(() => saltFor(sub)).toThrow(/not set up/);
    process.env.SALT_SECRET = "07".repeat(32);
    expect(() => saltFor(sub)).toThrow(/not set up/);
  });
});
