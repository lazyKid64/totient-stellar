import "server-only";
import { keyModulus, readKeys } from "./chain";
import { CONTRACTS, GOOGLE_JWKS_URL } from "./config";
import { chainOnlyRow, summarize, type WatchRow } from "./keywatch";

/** Compares the keys Google publishes with the keys the registry serves. */
export async function readKeyWatch() {
  const [jwks, reg] = await Promise.all([
    fetch(GOOGLE_JWKS_URL, { cache: "no-store" }).then((r) =>
      r.ok ? (r.json() as Promise<{ keys: { kid: string; n: string }[] }>) : Promise.reject(),
    ),
    readKeys(),
  ]);
  const google = new Map(jwks.keys.map((k) => [k.kid, Buffer.from(k.n, "base64url").toString("hex")]));
  const onChain = new Map(reg.keys.map((k) => [k.kid, k]));
  const rows: WatchRow[] = [];
  for (const [kid, n] of google) {
    const k = onChain.get(kid);
    if (!k) {
      rows.push({ kid, google: true, chain: "missing", verdict: "missing" });
      continue;
    }
    if (k.status !== "active") {
      const pending = k.status.includes("delay");
      rows.push({ kid, google: true, chain: k.status, verdict: pending ? "pending" : "inactive", activeFrom: k.activeFrom });
      continue;
    }
    const modulus = await keyModulus(kid);
    rows.push({ kid, google: true, chain: "active", verdict: modulus === n ? "match" : "mismatch" });
  }
  for (const k of reg.keys) if (!google.has(k.kid)) rows.push(chainOnlyRow(k));
  return {
    ok: true,
    checkedAt: Math.floor(Date.now() / 1000),
    source: GOOGLE_JWKS_URL,
    registry: CONTRACTS.keys,
    summary: summarize(rows),
    rows,
  };
}
