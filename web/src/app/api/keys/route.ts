import { NextResponse } from "next/server";
import { readKeys } from "@/lib/chain";
import { fail, tooMany } from "@/lib/guard";

/** The key registry: attesters, keys and recent events. */
export async function GET(req: Request) {
  const limited = tooMany(req, "keys", 60);
  if (limited) return limited;
  try {
    return NextResponse.json({ ok: true, registry: await readKeys() });
  } catch {
    return fail(502, "could not read the key registry");
  }
}
