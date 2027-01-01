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

export type Coin = "XLM" | "USDC";

/** The same for either coin: USDC has 7 decimals on Stellar too. */
export const fmtCoin = (units: number, coin: Coin): string => fmtXlm(units).replace(/XLM$/, coin);

/** Parses an XLM amount typed by a user (at most 7 decimals) to stroops, or null. */
export function parseXlm(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d{1,7})?$/.test(trimmed)) return null;
  const [w, f = ""] = trimmed.split(".");
  const stroops = Number(w) * STROOPS + Number(f.padEnd(7, "0"));
  return Number.isSafeInteger(stroops) ? stroops : null;
}
