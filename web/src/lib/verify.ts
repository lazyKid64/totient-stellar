import "server-only";
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTVerifyGetKey } from "jose";
import { NETWORK_ID, CLIENT_ID, GOOGLE_ISSUERS, GOOGLE_JWKS_URL, MAX_SESSION_SECONDS, CONTRACTS } from "./config";
import { fromHex, loginNonce } from "./encoding";
import { GOOGLE_TOKEN, HEX32 } from "./formats";
import { Rejected } from "./signed";

// The relayer pays for every transaction, so it checks a login off chain
// first. The contract repeats every check on chain; this only avoids paying
// for transactions that would fail.

const jwks = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL), { cooldownDuration: 30_000, cacheMaxAge: 6 * 3600_000 });

export type CheckedLogin = { kid: string; sub: string; tokenExp: number };

/** Checks a Google token the way the login contract will, and that it binds this
 *  session key and expiry. Returns who signed in and the key that signed. */
export async function precheckLogin(
  token: string,
  pubHex: string,
  sessionExpiry: number,
  now = Math.floor(Date.now() / 1000),
  keys: JWTVerifyGetKey = jwks,
): Promise<CheckedLogin> {
  if (!GOOGLE_TOKEN.test(token)) throw new Rejected("malformed token");
  if (!HEX32.test(pubHex)) throw new Rejected("session key must be 64 lowercase hex characters");
  if (!Number.isSafeInteger(sessionExpiry) || sessionExpiry <= now || sessionExpiry > now + MAX_SESSION_SECONDS) {
    throw new Rejected("session expiry must be within the next hour");
  }
  const header = decodeProtectedHeader(token);
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Rejected("token must be RS256 with a key id");
  let payload;
  try {
    ({ payload } = await jwtVerify(token, keys, {
      algorithms: ["RS256"],
      issuer: [...GOOGLE_ISSUERS],
      audience: CLIENT_ID,
      clockTolerance: 30,
      currentDate: new Date(now * 1000),
    }));
  } catch (e) {
    throw new Rejected(`Google token rejected: ${(e as Error).message}`);
  }
  const want = loginNonce(NETWORK_ID, CONTRACTS.login, fromHex(pubHex), sessionExpiry);
  if (payload.nonce !== want) throw new Rejected("token nonce does not bind this session key");
  if (typeof payload.exp !== "number" || sessionExpiry > payload.exp) throw new Rejected("session cannot outlive the token");
  if (typeof payload.sub !== "string") throw new Rejected("token has no subject");
  return { kid: header.kid, sub: payload.sub, tokenExp: payload.exp };
}
