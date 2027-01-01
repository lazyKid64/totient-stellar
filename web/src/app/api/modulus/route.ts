import { NextResponse } from "next/server";
import { keyModulus } from "@/lib/chain";
import { fail, tooMany } from "@/lib/guard";
import { refusal } from "@/lib/relay";

// The modulus the key registry holds for kid, read with lookup. The browser
// compares it with the key Google publishes, so it is not taken on trust.
export async function GET(req: Request) {
  const limited = tooMany(req, "mod", 30);
  if (limited) return limited;
  const kid = new URL(req.url).searchParams.get("kid") ?? "";
  if (!/^[A-Za-z0-9_\-.]{1,128}$/.test(kid)) return fail(400, "bad key id");
  try {
    return NextResponse.json({ ok: true, kid, modulus: await keyModulus(kid) });
  } catch (e) {
    return refusal(e, "could not read the key registry");
  }
}
