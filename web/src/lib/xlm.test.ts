import { describe, expect, it } from "vitest";
import { fmtXlm, parseXlm } from "./xlm";

describe("XLM amounts", () => {
  it("formats every stroop exactly", () => {
    expect(fmtXlm(0)).toBe("0 XLM");
    expect(fmtXlm(50_000_000)).toBe("5 XLM");
    expect(fmtXlm(2_500_000)).toBe("0.25 XLM");
    expect(fmtXlm(1)).toBe("0.0000001 XLM");
    expect(fmtXlm(19_999_999)).toBe("1.9999999 XLM");
  });

  it("parses what it prints and refuses the rest", () => {
    for (const n of [0, 1, 1_000, 1_234_567, 19_999_999, 50_000_000]) expect(parseXlm(fmtXlm(n).replace(" XLM", ""))).toBe(n);
    for (const bad of ["", "-1", "1e3", "0.00000001", "1,5", ".5", "abc"]) expect(parseXlm(bad), bad).toBeNull();
  });
});
