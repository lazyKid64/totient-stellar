import { scValToNative } from "@stellar/stellar-sdk";
import { NextResponse } from "next/server";
import { HEX32 } from "@/lib/formats";
import { fail, tooMany } from "@/lib/guard";
import { server } from "@/lib/rpc";

// Relays a transaction exactly as the network stored it. The browser hashes
// the bytes itself, so this route cannot substitute a different transaction.
export async function GET(req: Request) {
  const limited = tooMany(req, "tx", 30);
  if (limited) return limited;
  const hash = new URL(req.url).searchParams.get("hash") ?? "";
  if (!HEX32.test(hash)) return fail(400, "hash must be 64 lowercase hex characters");
  try {
    const r = await server.getTransaction(hash);
    if (r.status === "NOT_FOUND") return fail(404, "the network has no transaction with this hash from the last 7 days");
    const value = r.status === "SUCCESS" && r.returnValue ? scValToNative(r.returnValue) : null;
    return NextResponse.json({
      ok: true,
      ledger: r.ledger,
      xdr: r.envelopeXdr.toXDR("base64"),
      failed: r.status !== "SUCCESS",
      /** What the call returned, if that is bytes: a login returns the identity. */
      returned: value instanceof Uint8Array ? Buffer.from(value).toString("hex") : "",
      fee: Number(r.resultXdr.feeCharged),
      closedAt: r.createdAt,
    });
  } catch {
    return fail(502, "could not reach the Stellar network");
  }
}
