import { keyStatus } from "@/lib/chain";
import { HEX32 } from "@/lib/formats";
import { admitRequest, fail } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { requireSession } from "@/lib/verify";

/** The size of every proof of the private sign-in circuit, in hex. */
const PROOF = /^[0-9a-f]{18304}$/;

/** Opens a private session on chain from a zero-knowledge proof; the relayer
 *  pays. This request holds no token and no account number. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "private", 10, 24_576);
  if ("res" in a) return a.res;
  const { kid, identity, sessionPub, sessionExpiry, proof } = a.body;
  if (typeof kid !== "string" || !/^[0-9a-f]{40}$/.test(kid)) return fail(400, "bad key id");
  if (typeof identity !== "string" || !HEX32.test(identity)) return fail(400, "bad identity");
  if (typeof proof !== "string" || !PROOF.test(proof)) return fail(400, "bad proof");
  if (typeof sessionPub !== "string" || typeof sessionExpiry !== "number") return fail(400, "sessionPub and sessionExpiry are required");
  try {
    requireSession(sessionPub, sessionExpiry, Math.floor(Date.now() / 1000));
    const status = await keyStatus(kid);
    if (status !== "active") return fail(409, `Google key ${kid} is not usable on chain yet: ${status}`);
  } catch (e) {
    return refusal(e);
  }
  // The simulation runs the contract's whole check, so a bad proof costs nothing.
  return relay(
    { contract: "privateLogin", fn: "login", args: [kid, identity, sessionPub, sessionExpiry, proof] },
    {
      route: "private",
      subject: identity,
      perSubject: 20,
      subjectWindowSec: 86400,
      globalPerHour: 120,
      onceKey: `login:${sessionPub}`,
    },
  );
}
