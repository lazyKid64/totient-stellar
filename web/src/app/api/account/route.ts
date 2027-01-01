import { NextResponse } from "next/server";
import { accountCall, type AccountTxInput, parseAccountTx, precheckAccountTx } from "@/lib/account";
import { accountBalanceOf, accountSessionSpent, knownIdentity, readAccountStats } from "@/lib/chain";
import { HEX32 } from "@/lib/formats";
import { admitRequest, fail } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";

/** GET ?id=<identity>&pub=<session key>: the contract's figures, and the balance
 *  and session spending of whoever is asked about. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  const pub = q.get("pub") ?? "";
  const hasId = HEX32.test(id);
  try {
    const [stats, balance, sessionSpent, known] = await Promise.all([
      readAccountStats(),
      hasId ? accountBalanceOf(id) : null,
      HEX32.test(pub) ? accountSessionSpent(pub) : null,
      // Whether this Google identity has ever signed in (null: not asked).
      hasId ? knownIdentity(id) : null,
    ]);
    return NextResponse.json({ ok: true, stats, balance, sessionSpent, known });
  } catch {
    return fail(502, "could not read the account contract");
  }
}

/** Sends XLM from the signed-in account to a wallet or another account. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "account", 10);
  if ("res" in a) return a.res;
  let tx: AccountTxInput;
  let identity: string;
  try {
    tx = parseAccountTx(a.body);
    identity = await precheckAccountTx(tx);
  } catch (e) {
    return refusal(e);
  }
  return relay(accountCall(tx), {
    route: "account",
    subject: identity,
    perSubject: 10,
    subjectWindowSec: 3600,
    globalPerHour: 300,
    onceKey: `act:${tx.sessionPub}:${tx.seq}`,
  });
}
