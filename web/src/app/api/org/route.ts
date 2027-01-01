import { NextResponse } from "next/server";
import { ballotCount, inviteUsed, readBallot, readBallots } from "@/lib/chain";
import { admitRequest, fail, tooMany } from "@/lib/guard";
import { MAX_INVITES } from "@/lib/org";
import { orgCall, type OrgInput, parseOrg, precheckOrg } from "@/lib/orgcheck";
import { refusal, relay } from "@/lib/relay";
import { isInt } from "@/lib/signed";

/** GET: the newest votes. GET ?id=&index=: one vote and whether an invite is used. */
export async function GET(req: Request) {
  const limited = tooMany(req, "org", 120);
  if (limited) return limited;
  const q = new URL(req.url).searchParams;
  try {
    if (!q.has("id")) return NextResponse.json({ ok: true, ballots: await readBallots() });
    const id = Number(q.get("id"));
    const index = Number(q.get("index") ?? 0);
    if (!isInt(id, 1) || !isInt(index, 0, MAX_INVITES - 1)) return fail(400, "bad vote or invite number");
    if (id > (await ballotCount())) return fail(404, "no such vote");
    const [ballot, used] = await Promise.all([readBallot(id), inviteUsed(id, index)]);
    return NextResponse.json({ ok: true, ballot, used });
  } catch {
    return fail(502, "could not read the chain");
  }
}

/** Opens a company vote, or casts an invited ballot; the relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "org", 10);
  if ("res" in a) return a.res;
  let v: OrgInput;
  let identity: string;
  try {
    v = parseOrg(a.body);
    identity = await precheckOrg(v);
  } catch (e) {
    return refusal(e);
  }
  const creating = v.mode === "create";
  return relay(
    orgCall(v),
    {
      route: `org-${v.mode}`,
      subject: identity,
      perSubject: creating ? 5 : 30,
      subjectWindowSec: 86400,
      globalPerHour: creating ? 30 : 600,
      onceKey: `act:${v.sessionPub}:${v.seq}`,
    },
    // A new vote's number is the contract's return value.
    (value) => ({ id: v.mode === "create" ? Number(value) : v.id }),
  );
}
