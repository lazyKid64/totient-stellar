import { describe, expect, it } from "vitest";
import { dropFromHash, dropProblem } from "./drop";
import { STROOPS } from "./xlm";

describe("dropFromHash", () => {
  it("reads a drop number and nothing else", () => {
    expect(dropFromHash("#12")).toBe(12);
    for (const h of ["", "#", "#0", "#-1", "#1.5", "#abc", "#1234567890"]) expect(dropFromHash(h)).toBeNull();
  });
});

describe("dropProblem", () => {
  it("matches the contract's limits", () => {
    expect(dropProblem("Meetup", STROOPS, 1000)).toBeNull();
    expect(dropProblem("", STROOPS, 1)).toMatch(/name/);
    expect(dropProblem("é".repeat(31), STROOPS, 1)).toMatch(/name/);
    expect(dropProblem("x", STROOPS / 10 - 1, 1)).toMatch(/0\.1 to 50/);
    expect(dropProblem("x", null, 1)).toMatch(/0\.1 to 50/);
    expect(dropProblem("x", STROOPS, 1001)).toMatch(/1,000 people/);
    expect(dropProblem("x", 2 * STROOPS, 501)).toMatch(/1,000 XLM/);
  });
});
