import { admitRequest } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { parseVote, precheckVote, voteCall, type VoteInput } from "@/lib/vote";

/** Casts a signed vote in the demo poll; the relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "vote", 10);
  if ("res" in a) return a.res;
  let v: VoteInput;
  try {
    v = parseVote(a.body);
    await precheckVote(v);
  } catch (e) {
    return refusal(e);
  }
  return relay(voteCall(v), {
    route: "vote",
    subject: v.sessionPub,
    perSubject: 20,
    subjectWindowSec: 3600,
    globalPerHour: 600,
    onceKey: `act:${v.sessionPub}:${v.seq}`,
  });
}
