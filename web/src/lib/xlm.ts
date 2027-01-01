/** Stroops in one XLM: amounts on Stellar are whole stroops. */
export const STROOPS = 10_000_000;

/** Exact XLM text for an amount in stroops: never rounds, so what the user
 *  reads is what moves. */
export function fmtXlm(stroops: number): string {
  const whole = Math.floor(stroops / STROOPS);
  const frac = String(stroops % STROOPS)
    .padStart(7, "0")
    .replace(/0+$/, "");
  return `${whole}${frac ? `.${frac}` : ""} XLM`;
}

/** Parses an XLM amount typed by a user (at most 7 decimals) to stroops, or null. */
export function parseXlm(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d{1,7})?$/.test(trimmed)) return null;
  const [w, f = ""] = trimmed.split(".");
  const stroops = Number(w) * STROOPS + Number(f.padEnd(7, "0"));
  return Number.isSafeInteger(stroops) ? stroops : null;
}
