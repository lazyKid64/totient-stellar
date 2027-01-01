import { StrKey } from "@stellar/stellar-sdk";
import { NextResponse } from "next/server";
import { readSession, readWallet, walletOf } from "@/lib/chain";
import { ANY_ADDRESS, HEX32, SIGNATURE } from "@/lib/formats";
import { admitRequest, fail, tooMany } from "@/lib/guard";
import { refusal, relay } from "@/lib/relay";
import { plainCall, type RawCall } from "@/lib/rpc";
import type { Call } from "@/lib/scval";
import { asObject, isInt, parseSigned, Rejected, requireLiveSession, signedAction } from "@/lib/signed";
import { type Assertion, authorization, hostFunction, type Once, walletAction, type WalletOp, walletPayload } from "@/lib/smart";

const PUBLIC_KEY = /^04[0-9a-f]{128}$/;
const hexUpTo = (v: unknown, bytes: number): v is string => typeof v === "string" && v.length <= 2 * bytes && /^(?:[0-9a-f]{2})+$/.test(v);
const validAddress = (a: string) =>
  ANY_ADDRESS.test(a) && (StrKey.isValidEd25519PublicKey(a) || StrKey.isValidContract(a) || StrKey.isValidMed25519PublicKey(a));

/** GET ?id=<identity>: that Google account's smart wallet. */
export async function GET(req: Request) {
  const limited = tooMany(req, "smart", 60);
  if (limited) return limited;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!HEX32.test(id)) return fail(400, "give ?id=<identity>");
  try {
    return NextResponse.json({ ok: true, wallet: await readWallet(id) });
  } catch {
    return fail(502, "could not read the wallet from the chain");
  }
}

function parseOp(v: unknown): WalletOp {
  const { kind, coin, to, amount, key, credential } = asObject(v);
  if (kind === "send") {
    if (coin !== "XLM" && coin !== "USDC") throw new Rejected("bad coin");
    if (typeof to !== "string" || !validAddress(to)) throw new Rejected("bad address");
    if (!isInt(amount, 1)) throw new Rejected("bad amount");
    return { kind, coin, to, amount };
  }
  if (kind === "set_passkey") {
    if (typeof key !== "string" || !PUBLIC_KEY.test(key)) throw new Rejected("bad passkey");
    if (!hexUpTo(credential, 1023)) throw new Rejected("bad passkey id");
    return { kind, key, credential };
  }
  if (kind === "remove_passkey" || kind === "recover" || kind === "cancel_recovery") return { kind };
  throw new Rejected("bad operation");
}

function parseOnce(v: unknown): Once {
  const { nonce, until } = asObject(v);
  if (typeof nonce !== "string" || !/^\d{1,18}$/.test(nonce) || !isInt(until, 1, 0xffff_ffff)) throw new Rejected("bad approval");
  return { nonce, until };
}

function parseAssertion(v: unknown): Assertion | undefined {
  if (v === undefined) return undefined;
  const { authenticatorData, clientData, signature } = asObject(v);
  if (!hexUpTo(authenticatorData, 1024) || !hexUpTo(clientData, 1024)) throw new Rejected("bad passkey answer");
  if (typeof signature !== "string" || !SIGNATURE.test(signature)) throw new Rejected("bad passkey answer");
  return { authenticatorData, clientData, signature };
}

/** Makes the wallet of a signed-in Google account ({ sessionPub }), finishes
 *  the removal of its passkey ({ sessionPub, finish: true }), or has it do what its owner approved ({ op, once, ... }). The relayer pays. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "smart", 10, 16_384);
  if ("res" in a) return a.res;
  const now = Math.floor(Date.now() / 1000);
  const limits = { route: "smart", perSubject: 20, subjectWindowSec: 3600, globalPerHour: 300 };
  try {
    if (a.body.op === undefined) {
      const { sessionPub } = a.body;
      if (typeof sessionPub !== "string" || !HEX32.test(sessionPub)) throw new Rejected("bad session key");
      const session = await readSession(sessionPub);
      if (!session) throw new Rejected("no session for this key: sign in again", 401);
      const { identity } = session;
      // Anyone may finish a removal whose wait is over; the contract checks it.
      const call: Call | RawCall = a.body.finish
        ? plainCall(await walletOf(identity), "finish_recovery")
        : { contract: "factory", fn: "make_wallet", args: [identity] };
      return relay(call, { ...limits, subject: identity });
    }
    const [op, once, signed] = [parseOp(a.body.op), parseOnce(a.body.once), parseSigned(a.body)];
    const session = await readSession(signed.sessionPub);
    requireLiveSession(session, signed.seq, now);
    const wallet = await walletOf(session.identity);
    if (!signedAction(signed, wallet, walletAction(walletPayload(wallet, op, once))))
      throw new Rejected("session signature does not match this request");
    const entry = authorization(wallet, op, once, { ...signed, passkey: parseAssertion(a.body.passkey) });
    return relay(
      { func: hostFunction(wallet, op), auth: [entry] },
      { ...limits, subject: session.identity, onceKey: `act:${signed.sessionPub}:${signed.seq}` },
    );
  } catch (e) {
    return refusal(e);
  }
}
