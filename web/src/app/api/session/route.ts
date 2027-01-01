import { NextResponse } from "next/server";
import { readSession } from "@/lib/chain";
import { fail, tooMany } from "@/lib/guard";
import { HEX32 } from "@/lib/formats";

/** GET ?pub=<session key>: the session it opened on chain, or null. */
export async function GET(req: Request) {
  const limited = tooMany(req, "session", 60);
  if (limited) return limited;
  const pub = new URL(req.url).searchParams.get("pub") ?? "";
  if (!HEX32.test(pub)) return fail(400, "bad session key");
  try {
    const s = await readSession(pub);
    return NextResponse.json({ ok: true, session: s });
  } catch {
    return fail(502, "could not read the chain");
  }
}
