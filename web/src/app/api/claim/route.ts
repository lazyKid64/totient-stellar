import { NextResponse } from "next/server";
import { giftInfo, giftsBy } from "@/lib/chain";
import { type ClaimTxInput, giftCall, parseClaimTx, precheckClaimTx } from "@/lib/claim";
import { HEX32 } from "@/lib/formats";
import { admitRequest, fail } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";

/** GET ?link=<pub>: the gift behind a link. GET ?by=<identity|G...>: a sender's open links. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const link = q.get("link") ?? "";
  const by = q.get("by") ?? "";
  try {
    if (HEX32.test(link)) return NextResponse.json({ ok: true, claim: await giftInfo(link) });
    if (by) return NextResponse.json({ ok: true, claims: await giftsBy(by) });
    return fail(400, "give ?link=<link key> or ?by=<identity or G... address>");
  } catch {
    return fail(502, "could not read gift links from the chain");
  }
}

/** Makes, claims or cancels a gift link; the relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "claim", 10);
  if ("res" in a) return a.res;
  let tx: ClaimTxInput;
  let identity: string;
  try {
    tx = parseClaimTx(a.body);
    identity = await precheckClaimTx(tx);
  } catch (e) {
    return refusal(e);
  }
  return relay(
    giftCall(tx),
    {
      route: "claim",
      subject: identity,
      perSubject: 10,
      subjectWindowSec: 3600,
      globalPerHour: 300,
      onceKey: `act:${tx.sessionPub}:${tx.seq}`,
    },
    () => ({ identity }),
  );
}
