"use client";

import { NETWORK_NAME } from "@/lib/config";
import { useStats } from "@/lib/useStats";

/** Four figures read from the chain. */
export default function LiveStats() {
  const s = useStats();
  const rows: [string, string][] = [
    [`Latest ledger on ${NETWORK_NAME}`, s ? s.ledger.toLocaleString("en-US") : "–"],
    ["Google keys active", s ? String(s.activeKeys) : "–"],
    ["Attesters needed per key", s ? `${s.threshold} of ${s.attesters}` : "–"],
    ["Public wait for a new key", s ? `${s.keyDelay / 60} minutes` : "–"],
  ];
  return (
    <dl className="live">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
