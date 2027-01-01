import { ed25519 } from "@noble/curves/ed25519.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const chain = vi.hoisted(() => ({
  accountBalanceOf: vi.fn(),
  accountSessionSpent: vi.fn(),
  knownIdentity: vi.fn(),
  readAccountStats: vi.fn(),
  readSession: vi.fn(),
}));
vi.mock("./chain", () => chain);

import { precheckAccountTx } from "./account";
import { CONTRACTS, NETWORK_ID } from "./config";
import { actionMessage, toHex, transferAccountAction } from "./encoding";
import { STROOPS } from "./xlm";

const me = "aa".repeat(32);
const friend = "bb".repeat(32);
const sk = ed25519.utils.randomSecretKey();
const tx = (amount = STROOPS, to = friend) => ({
  mode: "transfer" as const,
  to,
  amount,
  sessionPub: toHex(ed25519.getPublicKey(sk)),
  seq: 0,
  sig: toHex(ed25519.sign(actionMessage(NETWORK_ID, CONTRACTS.login, CONTRACTS.account, transferAccountAction(to, amount), 0), sk)),
});

describe("precheckAccountTx", () => {
  beforeEach(() => {
    chain.readSession.mockResolvedValue({ identity: me, expires: Date.now() / 1000 + 600, nextSeq: 0 });
    chain.readAccountStats.mockResolvedValue({ maxBalance: 100 * STROOPS, maxSessionSpend: 50 * STROOPS });
    chain.accountSessionSpent.mockResolvedValue(0);
    chain.accountBalanceOf.mockImplementation(async (id: string) => (id === me ? 10 * STROOPS : 0));
    chain.knownIdentity.mockResolvedValue(true);
  });

  it("accepts a signed transfer to someone who has signed in", async () => {
    await expect(precheckAccountTx(tx())).resolves.toBe(me);
  });

  it("refuses when the recipient is unknown, and also when the check itself fails", async () => {
    chain.knownIdentity.mockResolvedValue(false);
    await expect(precheckAccountTx(tx())).rejects.toThrow(/ever signed in/);
    chain.knownIdentity.mockRejectedValue(new Error("no answer"));
    await expect(precheckAccountTx(tx())).rejects.toThrow(/no answer/);
  });

  it("refuses a changed amount, an overdraft, the session cap and a full recipient", async () => {
    await expect(precheckAccountTx({ ...tx(), amount: 9 * STROOPS })).rejects.toThrow(/signature/);
    await expect(precheckAccountTx(tx(15 * STROOPS))).rejects.toThrow(/insufficient/);
    chain.accountSessionSpent.mockResolvedValue(49.5 * STROOPS);
    await expect(precheckAccountTx(tx())).rejects.toThrow(/at most 50 XLM/);
    chain.accountSessionSpent.mockResolvedValue(0);
    chain.accountBalanceOf.mockImplementation(async (id: string) => (id === me ? 10 * STROOPS : 99.5 * STROOPS));
    await expect(precheckAccountTx(tx())).rejects.toThrow(/at most 100 XLM/);
  });
});
