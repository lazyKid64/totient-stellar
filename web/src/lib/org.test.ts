import { ed25519 } from "@noble/curves/ed25519.js";
import { describe, expect, it } from "vitest";
import { CONTRACTS, NETWORK_ID } from "./config";
import { fromHex, toHex } from "./encoding";
import {
  cleanDomain,
  createAction,
  formError,
  inviteFragment,
  invited,
  inviteMessage,
  makeInvites,
  merkle,
  organiserText,
  parseInvite,
  timeLeft,
  voteDuration,
} from "./org";
import { parseOrg } from "./orgcheck";
import { Rejected } from "./signed";
import v from "./vectors.json";

describe("company votes", () => {
  it("builds the contract's Merkle tree and invite message", () => {
    expect(merkle(v.org.pubs.map(fromHex))).toEqual({ root: v.org.root, proofs: v.org.proofs });
    expect(toHex(inviteMessage(NETWORK_ID, CONTRACTS.org, 1, 1, v.identities[0].identity))).toBe(v.org.invite);
  });

  it("makes invites that only fit their own place", () => {
    for (const n of [2, 3, 8, 1024]) {
      const { root, keys } = makeInvites(n);
      const pub = ed25519.getPublicKey(fromHex(keys[n - 1].sk));
      expect(invited(root, n, n - 1, pub, keys[n - 1].proof)).toBe(true);
      expect(invited(root, n, n - 2, pub, keys[n - 1].proof)).toBe(false);
      expect(invited(root, n, n, pub, keys[n - 1].proof)).toBe(false);
      const invite = { ballot: 7, index: n - 1, ...keys[n - 1] };
      expect(parseInvite(`#${inviteFragment(invite)}`)).toEqual(invite);
    }
    for (const bad of ["", "#i=1.2", "#i=1.2.abc.def", "#k=" + "a".repeat(64)]) expect(parseInvite(bad)).toBeNull();
  });

  it("commits to every field of a new vote", () => {
    const b = { org: "Acme", question: "Q?", options: ["Yes", "No"], root: "ab".repeat(32), invites: 5, duration: 3600 };
    const seen = [
      b,
      { ...b, org: "Acm" },
      { ...b, question: "eQ?" },
      { ...b, invites: 6 },
      { ...b, duration: 3601 },
      { ...b, root: "ac".repeat(32) },
    ];
    expect(new Set(seen.map(createAction)).size).toBe(seen.length);
  });

  it("refuses malformed requests", () => {
    const signed = { sessionPub: "ab".repeat(32), seq: 0, sig: "cd".repeat(64) };
    const c = {
      mode: "create",
      org: "Acme",
      question: "Q?",
      options: ["Yes", "No"],
      root: "ab".repeat(32),
      invites: 5,
      duration: 3600,
      ...signed,
    };
    expect(parseOrg(c).mode).toBe("create");
    for (const x of [
      { org: " Acme" },
      { org: "A‮B" },
      { question: "a\nb" },
      { options: ["Yes"] },
      { root: "x" },
      { invites: 1 },
      { invites: 1025 },
      { duration: 1 },
      { sig: "x" },
      { seq: -1 },
      { mode: "x" },
    ])
      expect(() => parseOrg({ ...c, ...x })).toThrow(Rejected);
    const vote = {
      mode: "vote",
      id: 1,
      option: 0,
      index: 0,
      invitePub: toHex(new Uint8Array(32)),
      proof: "ab".repeat(32),
      inviteSig: "cd".repeat(64),
      ...signed,
    };
    expect(parseOrg(vote).mode).toBe("vote");
    for (const x of [
      { id: 0 },
      { option: 8 },
      { index: 1024 },
      { proof: "ab" },
      { proof: "ab".repeat(32 * 11) },
      { invitePub: "z" },
      { inviteSig: "" },
    ])
      expect(() => parseOrg({ ...vote, ...x })).toThrow(Rejected);
  });
});

describe("the vote form", () => {
  const ok = { name: "Acme", domain: "", question: "Move?", options: ["Yes", "No"], invites: 3 };

  it("reads a domain however it was typed", () => {
    expect(cleanDomain("")).toBe("");
    expect(cleanDomain(" https://Acme.com/about ")).toBe("acme.com");
    expect(cleanDomain("@mail.example.com")).toBe("mail.example.com");
    for (const bad of ["acme", "acme .com", "-a.com", "a..com", "acme.c", "a|b.com"]) expect(cleanDomain(bad)).toBeNull();
    expect(organiserText(" Acme ", "acme.com")).toBe("Acme · acme.com");
  });

  it("names what is wrong", () => {
    expect(formError(ok)).toBe("");
    expect(formError({ ...ok, domain: "nope" })).toMatch(/domain/);
    expect(formError({ ...ok, name: "A".repeat(55), domain: "acme.com" })).toMatch(/too long/);
    expect(formError({ ...ok, options: ["Yes", " "] })).toMatch(/option 2/);
    expect(formError({ ...ok, options: ["Yes", "yes "] })).toMatch(/same/);
    expect(formError({ ...ok, options: ["é".repeat(41), "c"] })).toMatch(/too long/);
    expect(formError({ ...ok, invites: 1 })).toMatch(/voters/);
  });

  it("keeps the closing time within the contract's limits", () => {
    expect(voteDuration(60_000, 0)).toBe(60);
    expect(voteDuration(59_999, 0)).toBeNull();
    expect(voteDuration(30 * 86_400_000, 0)).toBe(2_592_000);
    expect(voteDuration(30 * 86_400_000 + 1000, 0)).toBeNull();
    expect(timeLeft(0, 1)).toBe("Closed");
    expect(timeLeft(90 * 60_000, 0)).toBe("1 h 30 min left");
    expect(timeLeft(50 * 3_600_000, 0)).toBe("2 d 2 h left");
  });
});
