import { NextResponse } from "next/server";
import { badgeOf, countBadges, readSession } from "@/lib/chain";
import { CONTRACTS } from "@/lib/config";
import { MINT_BADGE } from "@/lib/encoding";
import { HEX32 } from "@/lib/formats";
import { admitRequest, fail } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { parseSigned, Rejected, requireLiveSession, signedAction } from "@/lib/signed";

/** GET: how many badges exist. GET ?id=<identity>: that identity's badge too. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    const [count, badge] = await Promise.all([countBadges(), HEX32.test(id) ? badgeOf(id) : null]);
    return NextResponse.json({ ok: true, count, badge });
  } catch {
    return fail(502, "could not read the chain");
  }
}

/** Mints the signed-in Google account's badge; the relayer pays. A second
 *  badge is refused by the contract, in the simulation that comes first. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "badge", 10);
  if ("res" in a) return a.res;
  try {
    const s = parseSigned(a.body);
    if (!signedAction(s, CONTRACTS.badge, MINT_BADGE)) throw new Rejected("session signature does not match this request");
    const session = await readSession(s.sessionPub);
    requireLiveSession(session, s.seq, Math.floor(Date.now() / 1000));
    return relay(
      { contract: "badge", fn: "mint", args: [s.sessionPub, s.seq, s.sig] },
      {
        route: "badge",
        subject: session.identity,
        perSubject: 3,
        subjectWindowSec: 3600,
        globalPerHour: 300,
        onceKey: `act:${s.sessionPub}:${s.seq}`,
      },
      (number) => ({ number }),
    );
  } catch (e) {
    return refusal(e);
  }
}
