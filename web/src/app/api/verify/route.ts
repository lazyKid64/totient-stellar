import { NextResponse } from "next/server";
import { guestbookEntry, hasVoted, identityOfAddress, knownIdentity, linkOf, readPolls } from "@/lib/chain";
import { NETWORK_NAME, CONTRACTS } from "@/lib/config";
import { STELLAR_ADDRESS, HEX32 } from "@/lib/formats";
import { fail, tooMany } from "@/lib/guard";

// A public, read-only proof of what the chain holds for one Google identity:
// its wallet link, the polls it voted in and its guestbook entry. Accepts a
// 64-hex identity or a G... wallet address linked to one.
export async function GET(req: Request) {
  const limited = tooMany(req, "verify", 20);
  if (limited) return limited;
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  const isId = HEX32.test(q);
  const isAddr = STELLAR_ADDRESS.test(q);
  if (!isId && !isAddr) return fail(400, "paste a 64-character identity or a G... address");
  try {
    const identity = isId ? q : await identityOfAddress(q);
    if (!identity) {
      return NextResponse.json({ ok: true, query: q, identity: null, reason: "this wallet is not linked to a Google identity right now" });
    }
    if (!(await knownIdentity(identity))) {
      return NextResponse.json({
        ok: true,
        query: q,
        identity: null,
        reason: `no Google account with this identity has ever signed in through ${CONTRACTS.login}`,
      });
    }
    const [link, entry, polls] = await Promise.all([linkOf(identity), guestbookEntry(identity), readPolls()]);
    const votes = (
      await Promise.all(polls.map(async (p) => ((await hasVoted(p.id, identity)) ? { id: p.id, question: p.question } : null)))
    ).filter((v): v is { id: number; question: string } => v !== null);
    const now = Math.floor(Date.now() / 1000);
    return NextResponse.json({
      ok: true,
      query: q,
      proof: {
        network: NETWORK_NAME,
        identity,
        derivation: "sha256(u16len‖'totient/v1/id' ‖ u16len‖issuer ‖ u16len‖clientID ‖ u16len‖sub)",
        loginContract: CONTRACTS.login,
        link: link ? { ...link, current: now < link.expires } : null,
        votes,
        guestbook: entry,
        neverStored: ["email", "name", "photo"],
        readAt: now,
      },
    });
  } catch {
    return fail(502, "could not read the chain");
  }
}
