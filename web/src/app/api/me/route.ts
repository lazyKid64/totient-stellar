import { NextResponse } from "next/server";
import { addressOf, guestbookEntry, hasVoted, readPolls, readSession } from "@/lib/chain";
import { fail, tooMany } from "@/lib/guard";
import { HEX32 } from "@/lib/formats";

// Everything the chain holds about the signed-in Google identity, read live:
// the session, the linked wallet, the polls it voted in, its guestbook entry.
export async function GET(req: Request) {
  const limited = tooMany(req, "me", 30);
  if (limited) return limited;
  const pub = new URL(req.url).searchParams.get("pub") ?? "";
  if (!HEX32.test(pub)) return fail(400, "bad session key");
  try {
    const session = await readSession(pub);
    if (!session) return NextResponse.json({ ok: true, session: null });
    const [wallet, entry, polls] = await Promise.all([addressOf(session.identity), guestbookEntry(session.identity), readPolls()]);
    const voted = (await Promise.all(polls.map(async (p) => ((await hasVoted(p.id, session.identity)) ? p.question : null)))).filter(
      (q): q is string => q !== null,
    );
    return NextResponse.json({ ok: true, session, wallet, guestbook: entry, voted });
  } catch {
    return fail(502, "could not read the chain");
  }
}
