import { NextResponse } from "next/server";
import { readGuestbook, readSession } from "@/lib/chain";
import { CONTRACTS } from "@/lib/config";
import { admitRequest, fail } from "@/lib/guard";
import { cleanMessage, signAction } from "@/lib/guestbook";
import { refusal, relay } from "@/lib/relay";
import { parseSigned, requireLiveSession, type Signed, signedAction } from "@/lib/signed";

/** The guestbook's entries, newest first. */
export async function GET() {
  try {
    return NextResponse.json({ ok: true, ...(await readGuestbook()) });
  } catch {
    return fail(502, "could not read the chain");
  }
}

/** Writes a signed guestbook entry; the relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "guestbook", 6);
  if ("res" in a) return a.res;
  const message = cleanMessage(a.body.message);
  if (!message) return fail(400, "message must be 1 to 140 bytes with no control characters");
  let s: Signed;
  try {
    s = parseSigned(a.body);
    if (!signedAction(s, CONTRACTS.guestbook, signAction(message))) return fail(400, "session signature does not match this message");
    requireLiveSession(await readSession(s.sessionPub), s.seq, Math.floor(Date.now() / 1000));
  } catch (e) {
    return refusal(e);
  }
  return relay(
    { contract: "guestbook", fn: "sign", args: [message, s.sessionPub, s.seq, s.sig] },
    {
      route: "guestbook",
      subject: s.sessionPub,
      perSubject: 10,
      subjectWindowSec: 3600,
      globalPerHour: 300,
      onceKey: `act:${s.sessionPub}:${s.seq}`,
    },
  );
}
