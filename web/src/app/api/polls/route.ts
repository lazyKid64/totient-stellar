import { NextResponse } from "next/server";
import { readPolls } from "@/lib/chain";
import { fail, tooMany } from "@/lib/guard";

/** Every poll, newest first. */
export async function GET(req: Request) {
  const limited = tooMany(req, "polls", 120);
  if (limited) return limited;
  try {
    return NextResponse.json({ ok: true, polls: await readPolls() });
  } catch {
    return fail(502, "could not read the chain");
  }
}
