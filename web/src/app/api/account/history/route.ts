import { NextResponse } from "next/server";
import { readAccountEvents } from "@/lib/events";
import { HEX32 } from "@/lib/formats";
import { fail, tooMany } from "@/lib/guard";
import { parseHistory } from "@/lib/history";

// What an identity's Totient Account did, from the contract's public events.
export async function GET(req: Request) {
  const limited = tooMany(req, "history", 30, "Too many requests. Wait a minute and try again.");
  if (limited) return limited;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!HEX32.test(id)) return fail(400, "bad request");
  try {
    return NextResponse.json({ ok: true, rows: parseHistory(await readAccountEvents(), id) });
  } catch {
    return fail(502, "could not read the contract's events");
  }
}
