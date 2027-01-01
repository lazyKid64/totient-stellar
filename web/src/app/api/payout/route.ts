import { ed25519 } from "@noble/curves/ed25519.js";
import { NextResponse } from "next/server";
import { payoutRowOf, payoutWallets, readPayout, readSession } from "@/lib/chain";
import { CONTRACTS, NETWORK_ID } from "@/lib/config";
import { fromHex } from "@/lib/encoding";
import { HEX32, SIGNATURE } from "@/lib/formats";
import { admitRequest, fail, tooMany } from "@/lib/guard";
import { claimSlipAction, listed, MAX_ROWS, MAX_TOTAL, MIN_AMOUNT, slipMessage } from "@/lib/payout";
import { refusal, relay } from "@/lib/relay";
import { isInt, parseSigned, Rejected, requireLiveSession, signedAction } from "@/lib/signed";

const MAX_ID = 999_999_999;
const PROOF = /^(?:[0-9a-f]{64}){0,10}$/;

/** GET ?id=<n>: one payout and the wallets its rows were paid to. With
 *  ?who=<identity>, the row that identity used instead of the wallets. */
export async function GET(req: Request) {
  const limited = tooMany(req, "payout", 60);
  if (limited) return limited;
  const q = new URL(req.url).searchParams;
  const id = Number(q.get("id"));
  const who = q.get("who");
  if (!isInt(id, 1, MAX_ID) || (who && !HEX32.test(who))) return fail(400, "bad payout number");
  try {
    const payout = await readPayout(id);
    if (!payout) return fail(404, "no such payout");
    if (who) return NextResponse.json({ ok: true, payout, row: await payoutRowOf(id, who) });
    return NextResponse.json({ ok: true, payout, wallets: await payoutWallets(payout) });
  } catch (e) {
    return refusal(e, "could not read the payout from the chain");
  }
}

/** Pays one row to the signed-in Google account; the relayer pays the fee. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "payout", 30);
  if ("res" in a) return a.res;
  try {
    const { id, index, amount, key, proof, slipSig } = a.body;
    if (!isInt(id, 1, MAX_ID) || !isInt(index, 0, MAX_ROWS - 1) || !isInt(amount, MIN_AMOUNT, MAX_TOTAL)) throw new Rejected("bad link");
    if (typeof key !== "string" || !HEX32.test(key) || typeof proof !== "string" || !PROOF.test(proof)) throw new Rejected("bad link");
    if (typeof slipSig !== "string" || !SIGNATURE.test(slipSig)) throw new Rejected("bad link signature");
    const s = parseSigned(a.body);
    if (!signedAction(s, CONTRACTS.payout, claimSlipAction(id, index))) throw new Rejected("session signature does not match this payout");
    const session = await readSession(s.sessionPub);
    requireLiveSession(session, s.seq, Math.floor(Date.now() / 1000));
    const { identity } = session;
    const payout = await readPayout(id);
    if (!payout) throw new Rejected("no such payout", 404);
    if (!listed(payout.root, payout.people, index, fromHex(key), amount, proof))
      throw new Rejected("this link is not on this payout's list", 403);
    if (!ed25519.verify(fromHex(slipSig), slipMessage(NETWORK_ID, CONTRACTS.payout, id, index, identity), fromHex(key)))
      throw new Rejected("the link did not sign for this account", 403);
    // A used link, a second claim and an ended payout are left to the contract:
    // relay simulates the call first and passes its refusal on without paying.
    return relay(
      { contract: "payout", fn: "claim", args: [id, { index, key, amount, proof, sig: slipSig }, s.sessionPub, s.seq, s.sig] },
      {
        route: "payout",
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
