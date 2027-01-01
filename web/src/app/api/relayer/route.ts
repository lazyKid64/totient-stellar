import { NextResponse } from "next/server";
import { relayerInfo } from "@/lib/relayer";
import { refusal } from "@/lib/relay";
import { DAILY_FEE, DURABLE, FLOOR, feeToday } from "@/lib/guard";

export async function GET() {
  try {
    const info = await relayerInfo();
    const spent = await feeToday().catch(() => -1);
    return NextResponse.json({
      ok: true,
      ...info,
      low: info.balance < FLOOR * 2,
      paused: info.balance < FLOOR,
      limits: { durable: DURABLE, dailyFee: DAILY_FEE, feeToday: spent },
    });
  } catch (e) {
    return refusal(e);
  }
}
