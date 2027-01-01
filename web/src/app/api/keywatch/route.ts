import { NextResponse } from "next/server";
import { fail, tooMany } from "@/lib/guard";
import { readKeyWatch } from "@/lib/keywatchread";

// Compares the keys Google publishes with the keys the on-chain registry
// serves. A watcher for the one trusted step: if attesters ever posted a key
// Google never published, this shows "mismatch" in public.

let cache: { at: number; body: unknown } | null = null;

export async function GET(req: Request) {
  const limited = tooMany(req, "keywatch", 30);
  if (limited) return limited;
  try {
    if (!cache || Date.now() - cache.at > 60_000) cache = { at: Date.now(), body: await readKeyWatch() };
    return NextResponse.json(cache.body);
  } catch {
    return fail(502, "could not compare Google's keys with the registry");
  }
}
