// Splits one line of Rust into coloured pieces for the code window. It knows
// just enough of the language for short, well-formed snippets.

export type Token = { text: string; kind?: "keyword" | "string" | "comment" | "number" | "type" | "func" | "totient" };

const KEYWORDS = new Set(
  "as const else enum fn for if impl in let match mod mut pub return self static struct trait use where while".split(" "),
);
const PATTERN = /(\/\/.*$|#!?\[[^\]]*\])|(b?"(?:[^"\\]|\\.)*")|(\b\d[\d_]*\b)|([A-Za-z_]\w*!?)/g;

export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const m of line.matchAll(PATTERN)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index) });
    const [text, comment, string, number] = m;
    at = m.index + text.length;
    out.push({ text, kind: comment ? "comment" : string ? "string" : number ? "number" : wordKind(text, line.slice(at)) });
  }
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}

function wordKind(word: string, after: string): Token["kind"] {
  if (KEYWORDS.has(word)) return "keyword";
  if (word === "LoginClient" || word === "totient_interface") return "totient";
  if (word.endsWith("!") || after.startsWith("(")) return "func";
  return /^[A-Z]/.test(word) || /^(u32|u64|i128|bool)$/.test(word) ? "type" : undefined;
}
