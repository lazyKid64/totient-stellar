import { NextResponse } from "next/server";
import { admitRequest, fail, hit, sha256hex } from "@/lib/guard";
import { refusal } from "@/lib/relay";
import { saltFor, saltSubject } from "@/lib/zk/salt";

/** Gives the holder of a Google token the secret number of their account. The
 *  token and the number are neither stored nor logged. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "salt", 10);
  if ("res" in a) return a.res;
  try {
    const sub = await saltSubject(a.body);
    if (!(await hit(`salt:sub:${sha256hex(sub)}`, 40, 86400)))
      return fail(429, "this account signed in too often today; try again tomorrow");
    return NextResponse.json({ ok: true, salt: saltFor(sub) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return refusal(e, "could not check the token with Google");
  }
}
