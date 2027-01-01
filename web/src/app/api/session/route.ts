import { NextResponse } from "next/server";
import { readSession } from "@/lib/chain";
import { fail, tooMany } from "@/lib/guard";
import { HEX32 } from "@/lib/formats";

/** GET ?pub=<session key>: the session it opened on chain, or null. With
 *  &private=1, a session of the private login contract. */
export async function GET(req: Request) {
  const limited = tooMany(req, "session", 60);
  if (limited) return limited;
  const query = new URL(req.url).searchParams;
  const pub = query.get("pub") ?? "";
  if (!HEX32.test(pub)) return fail(400, "bad session key");
  try {
    const s = await readSession(pub, query.get("private") ? "privateLogin" : "login");
    return NextResponse.json({ ok: true, session: s });
  } catch {
    return fail(502, "could not read the chain");
  }
}
