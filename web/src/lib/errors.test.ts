import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reasonOf, refusalReason } from "./errors";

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
