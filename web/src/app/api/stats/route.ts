import { NextResponse } from "next/server";
import { readGuestbook, readKeys, readLogins, readPolls } from "@/lib/chain";
import { server } from "@/lib/rpc";
import { fail, tooMany } from "@/lib/guard";

// Live figures for the landing page, read from the chain. One read serves
// every visitor for 15 seconds, so the page never loads the RPC node.
export type Stats = {
  ledger: number;
  logins: number;
  votes: number;
  polls: number;
  guestbook: number;
  attesters: number;
  threshold: number;
  activeKeys: number;
  /** Seconds a newly approved Google key waits before it is usable. */
  keyDelay: number;
};

let cache: { at: number; stats: Stats } | null = null;
let inflight: Promise<Stats> | null = null;

async function load(): Promise<Stats> {
  const [{ sequence }, logins, polls, keys, book] = await Promise.all([
    server.getLatestLedger(),
    readLogins(),
    readPolls(),
    readKeys(),
    readGuestbook(),
  ]);
  return {
    ledger: sequence,
    logins,
    votes: polls.reduce((n, q) => n + q.counts.reduce((a, b) => a + b, 0), 0),
    polls: polls.length,
    guestbook: book.count,
    attesters: keys.attesters.length,
    threshold: keys.threshold,
    activeKeys: keys.keys.filter((k) => k.status === "active").length,
    keyDelay: keys.delay,
  };
}

export async function GET(req: Request) {
  const limited = tooMany(req, "stats", 60);
  if (limited) return limited;
  const now = Date.now();
  if (!cache || now - cache.at > 15_000) {
    inflight ??= load().finally(() => (inflight = null));
    try {
      cache = { at: now, stats: await inflight };
    } catch {
      if (!cache) return fail(502, "could not read the chain");
    }
  }
  return NextResponse.json(
    { ok: true, stats: cache.stats },
    { headers: { "cache-control": "public, s-maxage=15, stale-while-revalidate=60" } },
  );
}
