import { describe, expect, it } from "vitest";
import { type AccountEvent, parseHistory } from "./history";

const id = (byte: number) => new Uint8Array(32).fill(byte);
const hex = (byte: number) => byte.toString(16).padStart(2, "0").repeat(32);
const [ME, FRIEND, LINK] = [0xaa, 0xbb, 0xcc];
const WALLET = "G" + "A".repeat(55);

const event = (topics: unknown[], data: Record<string, unknown>, ledger = 5): AccountEvent => ({
  topics,
  data: { amount: BigInt(7), ...data },
  ledger,
  tx: "ab",
  time: 1,
});
const one = (topics: unknown[], data: Record<string, unknown> = {}) =>
  parseHistory([event(topics, data)], hex(ME)).map((r) => [r.kind, r.direction, r.amount, r.party, r.partyKind]);

describe("parseHistory", () => {
  it("reads every event that moves this identity's balance", () => {
    expect(one(["deposited", id(ME)], { from: WALLET })).toEqual([["deposit", "in", 7, WALLET, "address"]]);
    expect(one(["sent", id(ME)], { to: WALLET })).toEqual([["send", "out", 7, WALLET, "address"]]);
    expect(one(["withdrawn", id(ME)], { to: WALLET })).toEqual([["withdraw", "out", 7, WALLET, "address"]]);
    expect(one(["transferred", id(ME), id(FRIEND)])).toEqual([["paid", "out", 7, hex(FRIEND), "identity"]]);
    expect(one(["transferred", id(FRIEND), id(ME)])).toEqual([["received", "in", 7, hex(FRIEND), "identity"]]);
    expect(one(["gift_made", ["Account", id(ME)]], { link: id(LINK) })).toEqual([["gift-made", "out", 7, hex(LINK), "link"]]);
    expect(one(["gift_claimed", id(ME)], { link: id(LINK) })).toEqual([["gift-claimed", "in", 7, hex(LINK), "link"]]);
    expect(one(["gift_returned", ["Account", id(ME)]], { link: id(LINK) })).toEqual([["gift-returned", "in", 7, hex(LINK), "link"]]);
  });

  it("ignores other people, gifts from wallets and other events", () => {
    expect(one(["deposited", id(FRIEND)], { from: WALLET })).toEqual([]);
    expect(one(["gift_made", ["Wallet", WALLET]], { link: id(LINK) })).toEqual([]);
    expect(one(["paused"])).toEqual([]);
  });

  it("lists the newest ledger first", () => {
    const at = (ledger: number) => event(["deposited", id(ME)], { from: WALLET }, ledger);
    expect(parseHistory([at(5), at(9)], hex(ME)).map((r) => r.ledger)).toEqual([9, 5]);
  });
});
