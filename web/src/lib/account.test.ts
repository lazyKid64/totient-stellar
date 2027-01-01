import { describe, expect, it } from "vitest";
import { parseAccountTx } from "./account";
import { Rejected } from "./signed";
import { STROOPS } from "./xlm";

const wallet = "G" + "A".repeat(55);
const id = "ab".repeat(32);

const okSend = {
  mode: "send" as const,
  to: wallet,
  amount: 500_000,
  sessionPub: "ab".repeat(32),
  seq: 0,
  sig: "cd".repeat(64),
};

const okTransfer = {
  mode: "transfer" as const,
  to: id,
  amount: 500_000,
  sessionPub: "ab".repeat(32),
  seq: 1,
  sig: "ef".repeat(64),
};

describe("parseAccountTx", () => {
  it("accepts valid send and transfer payloads", () => {
    expect(parseAccountTx(okSend)).toEqual(okSend);
    expect(parseAccountTx(okTransfer)).toEqual(okTransfer);
  });

  it("rejects malformed or out-of-range fields", () => {
    for (const bad of [
      null,
      { ...okSend, mode: "burn" },
      { ...okSend, to: id },
      { ...okTransfer, to: wallet },
      { ...okTransfer, to: "AB".repeat(32) },
      { ...okSend, amount: STROOPS / 100 - 1 },
      { ...okSend, amount: 50 * STROOPS + 1 },
      { ...okSend, amount: 1.5 },
      { ...okSend, sessionPub: "AB".repeat(32) },
      { ...okSend, seq: -1 },
      { ...okSend, sig: "cd".repeat(63) },
    ]) {
      expect(() => parseAccountTx(bad), JSON.stringify(bad)).toThrow(Rejected);
    }
  });
});
