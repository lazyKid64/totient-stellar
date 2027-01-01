import { describe, expect, it } from "vitest";
import { tokenize } from "./rusttokens";

const kinds = (line: string) =>
  tokenize(line)
    .filter((t) => t.kind)
    .map((t) => [t.kind, t.text]);

describe("tokenize", () => {
  it("colours a line and keeps every character", () => {
    const line = '    let id = LoginClient::new(&env, &login).authorize(&me, b"vote:1", 7); // who signed';
    expect(
      tokenize(line)
        .map((t) => t.text)
        .join(""),
    ).toBe(line);
    expect(kinds(line)).toEqual([
      ["keyword", "let"],
      ["totient", "LoginClient"],
      ["func", "new"],
      ["func", "authorize"],
      ["string", 'b"vote:1"'],
      ["number", "7"],
      ["comment", "// who signed"],
    ]);
  });
  it("treats attributes as comments and macros as calls", () => {
    expect(kinds("#[contract]")).toEqual([["comment", "#[contract]"]]);
    expect(kinds('panic!("no")')).toEqual([
      ["func", "panic!"],
      ["string", '"no"'],
    ]);
  });
});
