import { NextResponse } from "next/server";
import { hasClaimedDrop, readDrop, readDrops, readSession } from "@/lib/chain";
import { CONTRACTS } from "@/lib/config";
import { claimDropAction, type DropRef } from "@/lib/drop";
import { HEX32 } from "@/lib/formats";
import { admitRequest, fail } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { isInt, parseSigned, Rejected, requireLiveSession, signedAction } from "@/lib/signed";

const MAX_ID = 0xffff_ffff;

function parseRef(id: unknown, coin: unknown): DropRef {
  if (!isInt(id, 1, MAX_ID) || (coin !== "XLM" && coin !== "USDC")) throw new Rejected("bad drop number");
  return { coin, id };
}

/** GET: the newest drops. GET ?id=<n>[&coin=USDC][&who=<identity>]: one drop, and whether
 *  that identity has its share. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const who = q.get("who") ?? "";
  try {
    if (!q.has("id")) return NextResponse.json({ ok: true, drops: await readDrops() });
    const ref = parseRef(Number(q.get("id")), q.get("coin") ?? "XLM");
    const [drop, got] = await Promise.all([readDrop(ref), HEX32.test(who) ? hasClaimedDrop(ref, who) : false]);
    return drop ? NextResponse.json({ ok: true, drop, got }) : fail(404, "no such drop");
  } catch (e) {
    return refusal(e, "could not read the drop from the chain");
  }
}

/** Claims one share for the signed-in Google account; the relayer pays. The
 *  limit per address is higher than elsewhere, because a crowd in one room
 *  often shares one. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "drop", 30);
  if ("res" in a) return a.res;
  try {
    const ref = parseRef(a.body.id, a.body.coin ?? "XLM");
    const s = parseSigned(a.body);
    if (!signedAction(s, ref.coin === "XLM" ? CONTRACTS.drop : CONTRACTS.factory, claimDropAction(ref)))
      throw new Rejected("session signature does not match this drop");
    const session = await readSession(s.sessionPub);
    requireLiveSession(session, s.seq, Math.floor(Date.now() / 1000));
    const { identity } = session;
    // Everything else, such as a second claim, is left to the contract: relay
    // simulates the call first and passes its refusal on without paying.
    return relay(
      ref.coin === "XLM"
        ? { contract: "drop", fn: "claim", args: [ref.id, s.sessionPub, s.seq, s.sig] }
        : { contract: "factory", fn: "claim_drop", args: [ref.id, s.sessionPub, s.seq, s.sig] },
      {
        route: "drop",
        subject: identity,
        perSubject: 10,
        subjectWindowSec: 3600,
        globalPerHour: 600,
        onceKey: `act:${s.sessionPub}:${s.seq}`,
      },
      () => ({ identity }),
    );
  } catch (e) {
    return refusal(e);
  }
}
