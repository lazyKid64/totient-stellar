import { ed25519 } from "@noble/curves/ed25519.js";
import { describe, expect, it } from "vitest";
import { CONTRACTS, NETWORK_ID } from "./config";
import { fromHex, toHex } from "./encoding";
import { treeOf } from "./merkle";
import {
  inviteHref,
  linksCsv,
  listed,
  makeSlips,
  parseCsv,
  parseLinked,
  parseList,
  parseSlip,
  sdpCsv,
  slipFragment,
  slipLeaf,
  slipMessage,
  totalOf,
} from "./payout";
import v from "./vectors.json";

// SDP's own sample files (stellar-disbursement-platform-backend).
const SDP_PHONE = "phone,id,amount,verification\n+13163955627,4ba1,.1,1987-12-01\n";
const SDP_EMAIL = "email,id,amount,verification\nfoobar@test.com,1,0.1,1999-03-30";
const SDP_WALLET = "phone,id,amount,walletAddress\n+12025550191,1,0.1,GCDYFAJSZPH3RCXL6NWMMOY54CXNUBYFTDCBW7GGG6VPBW3WSDKSB2NU\n";
const WALLETS = [CONTRACTS.login, null, CONTRACTS.poll];
const LIST =
  'paymentID,email,amount,id\r\np-1,Ana@Example.com,1.50,"a, ""1"""\r\n,ben@example.com,2,b\r\np-3,chi@example.com,0.0100001,c\r\n';

const linked = () => {
  const list = parseList(LIST);
  const { slips } = makeSlips(list.rows);
  return { ...list, payout: 7, links: slips.map((s) => `https://x.test/payout#${slipFragment({ payout: 7, ...s })}`) };
};

describe("reading an SDP file", () => {
  it("takes SDP's own samples", () => {
    expect(parseList(SDP_EMAIL)).toEqual({ contact: "email", rows: [{ contact: "foobar@test.com", id: "1", amount: 1e6, paymentID: "" }] });
    expect(parseList(SDP_PHONE).rows).toEqual([{ contact: "+13163955627", id: "4ba1", amount: 1e6, paymentID: "" }]);
    expect(parseList(SDP_WALLET).contact).toBe("phone");
    // Personal details that a payout does not need are not kept.
    expect(JSON.stringify(parseList(SDP_PHONE))).not.toContain("1987");
  });

  it("reads quotes, a byte order mark, blank lines and any column order", () => {
    expect(parseCsv('\uFEFFa,"b ""x"", c"\r\n\r\n1,"two\nlines"')).toEqual([
      ["a", 'b "x", c'],
      ["1", "two\nlines"],
    ]);
    const { rows } = parseList("\uFEFF" + LIST);
    expect(rows[0]).toEqual({ contact: "ana@example.com", id: 'a, "1"', amount: 15e6, paymentID: "p-1" });
    expect(totalOf(rows)).toBe(15e6 + 20e6 + 100_001);
  });

  it("names the first thing wrong", () => {
    const file = (...lines: string[]) => lines.join("\n");
    const H = "email,id,amount";
    for (const [text, why] of [
      ["", /empty/],
      [H, /no people/],
      [file("id,amount", "1,1"), /"email" or a "phone"/],
      [file("email,phone,id,amount", "a@b.co,+14155550123,1,1"), /not both/],
      [file("email,id", "a@b.co,1"), /"amount"/],
      [file("email,id,amount,amount", "a@b.co,1,1,1"), /twice/],
      [file(H, "a@b.co,1"), /Line 2 has 2 columns/],
      [file(H, "nope,1,1"), /Line 2 has no valid email/],
      [file("phone,id,amount", "4155550123,1,1"), /phone number like/],
      [file(H, "a@b.co,1,1", "A@b.co,2,1"), /Line 3 repeats the email of line 2/],
      [file(H, "a@b.co,,1"), /needs an id/],
      [file(H, "a@b.co,1,0"), /amount of 0.01/],
      [file(H, "a@b.co,1,-5"), /amount/],
      [file(H, "a@b.co,1,1e3"), /amount/],
      [file(H, "a@b.co,1,1.00000001"), /amount/],
      [file(H, "a@b.co,1,600", "b@b.co,2,401"), /1,000 in total/],
      [file(H, ...Array.from({ length: 1001 }, (_, i) => `a${i}@b.co,1,0.01`)), /1,000 people/],
      [file(H, 'a@b.co,"1,1'), /quote/],
    ] as const)
      expect(() => parseList(text), text.slice(0, 60)).toThrow(why);
  });
});

describe("payout links", () => {
  it("matches the contract's tree and message", () => {
    const pubs = v.org.pubs.map(fromHex);
    const { amounts, root, proofs, slip } = v.payout;
    expect(treeOf(pubs.map((p, i) => slipLeaf(p, amounts[i])))).toEqual({ root, proofs });
    expect(toHex(slipMessage(NETWORK_ID, CONTRACTS.payout, 3, 1, v.identities[0].identity))).toBe(slip);
  });

  it("only fit their own row and amount", () => {
    for (const n of [1, 2, 3, 1000]) {
      const rows = Array.from({ length: n }, (_, i) => ({ contact: `${i}`, id: "x", amount: 1e5 + i, paymentID: "" }));
      const { root, slips } = makeSlips(rows);
      const s = slips[n - 1];
      const pub = ed25519.getPublicKey(fromHex(s.sk));
      expect(listed(root, n, s.index, pub, s.amount, s.proof)).toBe(true);
      expect(listed(root, n, s.index, pub, s.amount + 1, s.proof)).toBe(false);
      expect(listed(root, n, s.index + 1, pub, s.amount, s.proof)).toBe(false);
      const slip = { payout: 12, ...s };
      expect(parseSlip(`#${slipFragment(slip)}`)).toEqual(slip);
    }
    for (const bad of ["", "#p=1.2", "#p=0.0.1.a.b", "#i=1.2.abc.def"]) expect(parseSlip(bad)).toBeNull();
  });

  it("survive a round trip through the links file", () => {
    const l = linked();
    const file = linksCsv(l);
    expect(parseLinked(file)).toEqual(l);
    expect(parseLinked(LIST)).toBeNull();
    // A list whose rows were moved or edited would report the wrong people.
    const [head, a, b, c] = file.trimEnd().split("\n");
    expect(() => parseLinked([head, b, a, c].join("\n"))).toThrow(/changed/);
    expect(() => parseLinked([head, a, b.replace(",2,", ",3,"), c].join("\n"))).toThrow(/changed/);
  });

  it("open the sender's own mail or WhatsApp", () => {
    expect(inviteHref("email", "a@b.co", "Jan & Feb", "1 USDC", "https://x#p=1")).toMatch(
      /^mailto:a%40b\.co\?subject=Jan%20%26%20Feb&body=/,
    );
    expect(inviteHref("phone", "+14155550123", "Jan", "1 USDC", "https://x#p=1")).toMatch(/^https:\/\/wa\.me\/14155550123\?text=/);
  });
});

describe("the file for SDP", () => {
  it("lists those who were paid, with their wallets and no links", () => {
    expect(sdpCsv(linked(), WALLETS)).toBe(
      [
        "email,id,amount,paymentID,walletAddress",
        `ana@example.com,"a, ""1""",1.5,p-1,${CONTRACTS.login}`,
        `chi@example.com,c,0.0100001,p-3,${CONTRACTS.poll}`,
        "",
      ].join("\n"),
    );
    // SDP's file is a list again, for the next payout.
    expect(parseList(sdpCsv(linked(), WALLETS)).rows).toHaveLength(2);
    expect(sdpCsv(parseList("email,id,amount\na@b.co,1,10"), [CONTRACTS.login])).toContain("a@b.co,1,10,C");
  });
});
