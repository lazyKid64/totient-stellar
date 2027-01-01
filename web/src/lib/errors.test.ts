import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reasonOf, refusalReason, simulationReason } from "./errors";

describe("refusalReason", () => {
  it("finds the contract's code in a simulation's error", () => {
    expect(refusalReason("HostError: Error(Contract, #30)\n\nEvent log (newest first):")).toBe("this token was already used (rule 16)");
    expect(refusalReason('HostError: Error(Contract, #10)\n data:["resulting balance is not within the allowed range"]')).toMatch(
      /wallet does not hold enough/,
    );
    expect(refusalReason("Error(Crypto, InvalidInput) failed ED25519 verification")).toMatch(/not made for this action/);
  });

  it("says so when the reason is unknown", () => {
    expect(refusalReason("")).toBe("the network refused the call");
    expect(refusalReason("something odd happened")).toBe("the network refused the call: something odd happened");
  });

  it("has words for every error the contracts can give", () => {
    const sources = readdirSync("../contracts", { recursive: true, encoding: "utf8" }).filter((f) =>
      /^(libs\/)?\w+\/src\/\w+\.rs$/.test(f),
    );
    const codes = sources.flatMap((f) =>
      [...readFileSync(`../contracts/${f}`, "utf8").matchAll(/^ {4}\w+ = ([1-9]\d*),$/gm)].map(([line, code]) => ({
        f,
        line,
        code: Number(code),
      })),
    );
    expect(codes.length).toBeGreaterThan(80);
    for (const { f, line, code } of codes) expect(reasonOf(code), `${f}: ${line}`).not.toMatch(/^contract error/);
  });
});

describe("simulationReason", () => {
  const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
  const OURS = "CA2UH5AVS2YC6ZSLXPQN2DKCOJJ7NBLXQWSPVC6BU57MSVGEI3PX7ZYS";
  const event = (from: string, contract: number, data: object) => ({
    event: { contract_id: from, body: { v0: { topics: [{ symbol: "error" }, { error: { contract } }], data } } },
  });
  // As the testnet node answers: a bare code, and the words only in the events.
  const why = (code: number, from: string, words: string) =>
    simulationReason(
      `HostError: Error(Contract, #${code})`,
      [event(from, code, { vec: [{ string: words }, { i64: "0" }] }), event(OURS, code, { string: "escalating error to VM trap" })],
      [USDC],
    );

  it("does not mistake a token's code for one of ours", () => {
    expect(why(13, USDC, "trustline entry is missing for account")).toBe("this address has not enabled USDC yet");
    expect(why(10, USDC, "resulting balance is not within the allowed range")).toBe("the wallet does not hold enough");
    expect(why(6, USDC, "account entry is missing")).toBe("this address has no account on the network yet");
    expect(why(11, USDC, "balance is deauthorized")).toBe("the token contract refused the transfer: balance is deauthorized");
  });

  it("keeps our own codes", () => {
    expect(why(13, OURS, "failing with contract error")).toBe("the token was issued to another app (rule 11)");
    expect(why(1202, OURS, "failing with contract error")).toBe(reasonOf(1202));
    expect(simulationReason("HostError: Error(Contract, #30)", [], [USDC])).toBe(reasonOf(30));
  });

  it("skips an error that a contract handled", () => {
    const handled = event(USDC, 13, { vec: [{ string: "trustline entry is missing for account" }] });
    const last = event(OURS, 1206, { vec: [{ string: "failing with contract error" }] });
    expect(simulationReason("HostError: Error(Contract, #1206)", [handled, last], [USDC])).toBe(reasonOf(1206));
  });
});
