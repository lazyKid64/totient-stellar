// Runs the compiled private sign-in circuit on honest inputs and on attacks.
// An attack must make witness generation fail, so that no proof can exist. The
// stand-in for Google signs whatever a test wants, also tokens the real Google
// never would.
import { readFileSync } from "node:fs";
import { Noir } from "@noir-lang/noir_js";
import { describe, expect, it } from "vitest";
import { check, evaluate, mapToCurve, publicKey } from "./account";
import { CLIENT, newGoogle, payloadText, sign } from "./testkit";
import { circuitInputs, domain, type Inputs, limbs, privateNonce } from "./token";

const noir = new Noir(JSON.parse(readFileSync("public/zk/private-login.json", "utf8")));
const google = newGoogle();
const secret = "07".repeat(32);
const saltKey = publicKey(secret);
const where = domain("ab".repeat(32), "CONTRACT");
const session = new Uint8Array(32).fill(0xfe);
const blind = new Uint8Array(32).fill(3);
const NOW = 1_797_000_000;
const expires = NOW + 1800;
const sub = "123456789012345678901";
const nonce = privateNonce(where, session, expires, blind);
const honest = { sub, nonce, iat: NOW, exp: NOW + 3599 };

function inputsFor(token: string, account = sub): Inputs {
  const salt = evaluate(secret, account);
  return circuitInputs({ token, where, session, expires, blind, modulus: google.modulus, saltKey, salt });
}
const honestInputs = () => inputsFor(sign(google, payloadText(honest)));
const run = async (inputs: Inputs) => (await noir.execute(inputs as never)).returnValue;
const refused = (inputs: Inputs, why: string | RegExp) => expect(run(inputs)).rejects.toThrow(why);

/** The inputs of an honest token, but with another payload signed by Google. */
function withPayload(payload: string, more: Inputs = {}): Inputs {
  const [, claims, signature] = sign(google, payload).split(".");
  const padded = [...Buffer.from(payload), ...new Array(540).fill(0)].slice(0, 540);
  const s = BigInt(`0x${Buffer.from(signature, "base64url").toString("hex")}`);
  return { ...honestInputs(), claims: padded, claims_chars: claims.length, signature: limbs(s), ...more };
}

describe("honest sign-ins", () => {
  it.each([
    ["a Google account", honest],
    ["a Google Workspace account", { ...honest, hd: "example.com" }],
    ["the longest domain", { ...honest, hd: `${"a".repeat(60)}.com` }],
    ["a short account number", { ...honest, sub: "7" }],
    ["the longest account number", { ...honest, sub: "9".repeat(24) }],
    ["a token that lives exactly an hour", { ...honest, exp: NOW + 3600 }],
    ["a session that ends with the token", { ...honest, exp: expires }],
  ])("accepts %s", async (_, claims) => {
    const id = await run(inputsFor(sign(google, payloadText(claims)), claims.sub));
    expect(BigInt(id as string)).toBe(BigInt(`0x${check(saltKey, claims.sub, evaluate(secret, claims.sub))}`));
  });
});

describe("forged tokens", () => {
  it("refuses a token signed by another key", () => refused(inputsFor(sign(newGoogle(), payloadText(honest))), "bad signature"));

  it("refuses an account number changed after signing", () => {
    const i = honestInputs();
    const claims = [...(i.claims as number[])];
    claims[208] = 0x32;
    return refused({ ...i, claims }, "bad signature");
  });

  it("refuses signatures that need no key", async () => {
    for (const s of [0n, 1n]) await refused({ ...honestInputs(), signature: limbs(s) }, "bad signature");
  });

  it("refuses a signature over another key id", () =>
    refused({ ...honestInputs(), kid: [...Buffer.from("0".repeat(40))] }, "bad signature"));

  it("refuses a key id that could end its JSON string", () =>
    refused({ ...honestInputs(), kid: [...Buffer.from(`","alg":"none","x":"${"a".repeat(20)}`)] }, "key id"));
});

describe("tokens Google signed for something else", () => {
  it("refuses another app, issuer or claim order", async () => {
    const text = payloadText(honest);
    for (const payload of [
      text.replaceAll(CLIENT, CLIENT.replace("1", "2")),
      text.replace(`"aud":"${CLIENT}"`, `"aud":"${CLIENT.replace("1", "2")}"`),
      text.replace("accounts.google.com", "accounts.goog1e.com"),
      text.replace(`{"iss"`, `{"xss"`),
    ]) {
      await refused(withPayload(payload), "issuer or audience");
    }
  });

  it("refuses the nonce of a public sign-in", () =>
    refused(withPayload(payloadText({ ...honest, nonce: "TnoKWMD7hjz85YJnUvfr89ooVDwGrcbvWHKc93yWV8A" })), /format|wrong nonce/));

  it("refuses claims smuggled in through the nonce", async () => {
    // A site chooses its nonce freely, but Google escapes the quotes in it.
    const fake = `x","nonce":"${nonce}`.replaceAll('"', '\\"');
    await refused(withPayload(payloadText({ ...honest, nonce: fake })), /format|wrong nonce/);
    const domain = `,"nonce":"${fake}`;
    await refused(withPayload(payloadText({ ...honest, nonce: fake }), { domain_len: domain.length }), /format|domain/);
  });
});

describe("a token for another sign-in", () => {
  it("refuses another session, expiry, contract or blind", async () => {
    const i = honestInputs();
    for (const change of [{ session: ["0x1", "0x2"] }, { expires: expires - 1 }, { domain: "0x5" }, { blind: new Array(32).fill(4) }]) {
      await refused({ ...i, ...change }, "wrong nonce");
    }
    await refused({ ...i, session: [...(i.session as string[])].reverse().map((_, k) => `0x${k}`) }, "wrong nonce");
  });

  it("refuses a session that outlives the token", () =>
    refused(inputsFor(sign(google, payloadText({ ...honest, iat: NOW - 1801, exp: NOW + 1799 }))), "session outlives the token"));

  it("refuses odd token times", async () => {
    await refused(inputsFor(sign(google, payloadText({ ...honest, exp: NOW + 3601 }))), "token lives too long");
    await refused(inputsFor(sign(google, payloadText({ ...honest, iat: NOW + 5000, exp: NOW + 4000 }))), "token times");
  });
});

describe("tricks with the layout", () => {
  it("refuses claims written after the signed part", async () => {
    // Google signed only the start; the rest is the attacker's. The claims that
    // the circuit reads are the first 357 bytes, up to the comma after "exp".
    const full = payloadText(honest);
    expect(full.slice(345, 357)).toBe(`:${honest.exp},`);
    for (const cut of [208, 231, 240, 300, 354, 355, 356]) {
      const inputs = withPayload(full.slice(0, cut));
      const claims = [...Buffer.from(full), ...new Array(540).fill(0)].slice(0, 540);
      await refused({ ...inputs, claims }, /claims outside the signed part|bad signature/);
      if (cut % 3 === 0) await refused({ ...inputs, claims }, "claims outside the signed part");
    }
  });

  it("refuses wrong lengths", async () => {
    const i = honestInputs();
    for (const sub_len of [0, 25]) await refused({ ...i, sub_len }, "account number length");
    await refused({ ...i, sub_len: 20 }, "format");
    await refused({ ...i, sub_len: 22 }, "account number");
    await refused({ ...i, domain_len: 5 }, "format");
    await refused({ ...i, domain_len: 65 }, "domain length");
    await refused({ ...i, claims_chars: 721 }, "payload too long");
    await refused({ ...i, claims_chars: (i.claims_chars as number) + 1 }, "bad signature");
    await refused({ ...i, claims_chars: (i.claims_chars as number) - 1 }, "bad signature");
    const work = inputsFor(sign(google, payloadText({ ...honest, hd: "example.com" })));
    for (const domain_len of [0, 10, 12]) await refused({ ...work, domain_len }, /format|domain/);
  });

  it("refuses a domain or account number with other characters", async () => {
    await refused(withPayload(payloadText({ ...honest, hd: 'a"b' }), { domain_len: 3 }), "domain");
    await refused(withPayload(payloadText({ ...honest, sub: "12345678901234567890x" })), "account number");
  });
});

describe("the private identity", () => {
  const salted = (change: object) => {
    const i = honestInputs();
    return { ...i, salt: { ...(i.salt as object), ...change } };
  };

  it("refuses an answer for another account or key", async () => {
    const other = inputsFor(sign(google, payloadText({ ...honest, sub: "5" })), "5").salt as { roots: string[] };
    const { roots } = honestInputs().salt as { roots: string[] };
    await refused(salted({ ...other, roots }), "salt proof");
    await refused(salted({ roots: other.roots }), "wrong root");
    await refused({ ...honestInputs(), salt_key: publicKey("08".repeat(32)).map((h) => `0x${h}`) }, "salt proof");
    await refused({ ...honestInputs(), salt_key: ["0x0", "0x0"] }, "not on the curve");
  });

  it("refuses a changed point, challenge or response", async () => {
    await refused(salted({ point: ["0x0", "0x0"] }), "not on the curve");
    const g = publicKey("01".padStart(64, "0")).map((h) => `0x${h}`);
    await refused(salted({ point: g }), "salt proof");
    await refused(salted({ challenge: "0x1" }), "salt proof");
    await refused(salted({ response: ["0x1", "0x1"] }), "salt proof");
  });

  it("cannot skip to a later point of the same account", async () => {
    // Every try is shown to be a point or not, and the first point counts.
    const { roots } = mapToCurve(sub);
    for (let i = 0; i < 4; i++) {
      const bad = roots.map((r, k) => `0x${(k === i ? r + 1n : r).toString(16)}`);
      await refused(salted({ roots: bad }), "wrong root");
      await refused(salted({ roots: roots.map((r, k) => `0x${(k === i ? 0n : r).toString(16)}`) }), "wrong root");
    }
  });

  it("gives the same identity for either root of the point", async () => {
    // The prover may negate a root. That must not make a second identity.
    const i = honestInputs();
    const P = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;
    const negate = (h: string) => `0x${(P - BigInt(h)).toString(16)}`;
    const salt = i.salt as { roots: string[]; point: string[] };
    await refused(salted({ roots: salt.roots.map(negate) }), "salt proof");
    await refused(salted({ roots: salt.roots.map(negate), point: [salt.point[0], negate(salt.point[1])] }), "salt proof");
  });
});
