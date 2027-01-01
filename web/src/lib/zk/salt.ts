import "server-only";
import type { JWTVerifyGetKey } from "jose";
import { CONTRACTS, NETWORK_ID, SALT_KEY } from "../config";
import { fromHex } from "../encoding";
import { HEX32 } from "../formats";
import { Rejected } from "../signed";
import { requireSession, verifyGoogle } from "../verify";
import { evaluate, publicKey, type Salt } from "./account";
import { domain, privateNonce, readToken } from "./token";

// The salt service. It gives the holder of a Google account the one secret
// number that turns the account number into a private identity.
//
// Tokens of the public sign-in are on chain for anyone to copy. If one of them
// were enough, anyone could ask for its owner's number and unmask them. So a
// token only counts here with the nonce of a private sign-in, whose parts only
// the browser that started it knows.

let known: { secret: string; matches: boolean } | undefined;

/** The service's key, when this server has the one the contract expects. */
function saltSecret(): string {
  const secret = process.env.SALT_SECRET ?? "";
  if (known?.secret !== secret) known = { secret, matches: HEX32.test(secret) && publicKey(secret).join() === SALT_KEY.join() };
  if (!known.matches) throw new Rejected("private sign-in is not set up on this server", 503);
  return secret;
}

/** Who a private sign-in's token belongs to. Throws Rejected if it is not one. */
export async function saltSubject(
  body: Record<string, unknown>,
  now = Math.floor(Date.now() / 1000),
  keys?: JWTVerifyGetKey,
): Promise<string> {
  const { token, sessionPub, sessionExpiry, blind } = body;
  if (typeof token !== "string" || typeof sessionPub !== "string" || typeof sessionExpiry !== "number" || typeof blind !== "string") {
    throw new Rejected("token, sessionPub, sessionExpiry and blind are required");
  }
  requireSession(sessionPub, sessionExpiry, now);
  if (!HEX32.test(blind)) throw new Rejected("blind must be 64 lowercase hex characters");
  const { payload } = await verifyGoogle(token, now, keys);
  const nonce = privateNonce(domain(NETWORK_ID, CONTRACTS.privateLogin), fromHex(sessionPub), sessionExpiry, fromHex(blind));
  if (payload.nonce !== nonce) throw new Rejected("this token was not made for a private sign-in with this session key");
  try {
    return readToken(token).sub;
  } catch (e) {
    throw new Rejected((e as Error).message, 422);
  }
}

/** The account's point, with a proof that it came from the service's key. */
export function saltFor(sub: string): Salt {
  return evaluate(saltSecret(), sub);
}
