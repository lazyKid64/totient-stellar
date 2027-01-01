import { keyStatus, readSession } from "@/lib/chain";
import { toHex } from "@/lib/encoding";
import { admitRequest, fail, put, sha256hex } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { type CheckedLogin, precheckLogin } from "@/lib/verify";

/** Opens a session on chain from a Google token; the relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "login", 30);
  if ("res" in a) return a.res;
  const { token, sessionPub, sessionExpiry } = a.body;
  if (typeof token !== "string" || typeof sessionPub !== "string" || typeof sessionExpiry !== "number") {
    return fail(400, "token, sessionPub and sessionExpiry are required");
  }

  let checked: CheckedLogin;
  try {
    checked = await precheckLogin(token, sessionPub, sessionExpiry);
  } catch (e) {
    return refusal(e, "could not check the token with Google");
  }

  try {
    const status = await keyStatus(checked.kid);
    if (status !== "active") return fail(409, `Google key ${checked.kid} is not usable on chain yet: ${status}`);
    if (await readSession(sessionPub)) return fail(409, "this session key is already signed in");
  } catch {
    return fail(502, "could not read the chain");
  }

  const res = await relay(
    { contract: "login", fn: "login", args: [token, sessionPub, sessionExpiry] },
    {
      // A Google account gets 20 sign-ins a day. sub is hashed so the counter
      // store never holds it.
      route: "login",
      subject: sha256hex(checked.sub),
      perSubject: 20,
      subjectWindowSec: 86400,
      globalPerHour: 120,
      onceKey: `login:${sessionPub}`,
    },
    (identity) => ({ identity: toHex(identity as Uint8Array), sessionExpiry }),
  );
  if (res.ok) {
    // Remember which token opened this session, so the replay demo can only
    // ever resend this exact token.
    const ttl = Math.max(60, sessionExpiry - Math.floor(Date.now() / 1000));
    await put(`tok:${sessionPub}`, sha256hex(token), ttl).catch(() => undefined);
  }
  return res;
}
