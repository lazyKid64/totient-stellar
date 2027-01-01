import { readSession } from "@/lib/chain";
import { admitRequest, fail } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { parseSigned, requireSeq, type Signed, signedAction } from "@/lib/signed";

/** Ends a session on chain (a login contract's logout). The session key signs
 *  "totient:logout" with its next sequence number; the relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "logout", 6);
  if ("res" in a) return a.res;
  const login = a.body.private === true ? "privateLogin" : "login";
  let s: Signed;
  try {
    s = parseSigned(a.body);
    if (!signedAction(s, "", "totient:logout", login)) return fail(400, "that is not a logout signature from this session");
    const session = await readSession(s.sessionPub, login);
    if (!session) return fail(409, "this session is not signed in");
    requireSeq(session, s.seq);
  } catch (e) {
    return refusal(e);
  }
  return relay(
    { contract: login, fn: "logout", args: [s.sessionPub, s.seq, s.sig] },
    {
      route: "logout",
      subject: s.sessionPub,
      perSubject: 3,
      subjectWindowSec: 3600,
      globalPerHour: 300,
      onceKey: `act:${s.sessionPub}:${s.seq}`,
    },
  );
}
