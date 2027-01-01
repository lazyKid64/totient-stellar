import { NextResponse } from "next/server";
import { labResult, readLab } from "@/lib/chain";
import { admitRequest, fail, tooMany } from "@/lib/guard";
import { relay } from "@/lib/relay";
import { isInt } from "@/lib/signed";

const LAB_ATTACKS = 16; // contracts/lab/src/attacks.rs

/** The Attack Lab's attacks and their last results. */
export async function GET(req: Request) {
  const limited = tooMany(req, "labread", 60);
  if (limited) return limited;
  try {
    return NextResponse.json({ ok: true, lab: await readLab() });
  } catch {
    return fail(502, "could not read the Attack Lab");
  }
}

/** Runs one attack on chain through the relayer. */
export async function POST(req: Request) {
  const a = await admitRequest(req, "lab", 4);
  if ("res" in a) return a.res;
  const { id } = a.body;
  if (!isInt(id, 0, LAB_ATTACKS - 1)) return fail(400, "bad attack id");
  return relay(
    { contract: "lab", fn: "try_attack", args: [id] },
    { route: "lab", subject: `id:${id}`, perSubject: 6, subjectWindowSec: 3600, globalPerHour: 60 },
    (code) => ({ id, result: labResult(Number(code)) }),
  );
}
