"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/button";
import { read } from "@/lib/api";
import { dropHash, type DropView, openDrop } from "@/lib/drop";
import { fmtCoin } from "@/lib/xlm";

const STATUS: Record<DropView["status"], string> = {
  open: "open",
  empty: "all claimed",
  ended: "ended",
  returned: "ended, the rest went back",
};

/** The newest drops on chain, each with its link. */
export default function RecentDrops() {
  const [drops, setDrops] = useState<DropView[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void read<{ drops: DropView[] }>("/api/drop").then((r) => {
      if (r?.ok) setDrops(r.drops);
      else setErr(r?.error ?? "Could not read the drops from the chain.");
    });
  }, []);

  return (
    <section className="card" aria-labelledby="drops-h" style={{ display: "grid", gap: 14 }}>
      <h2 id="drops-h" className="hd" style={{ fontSize: 22, margin: 0 }}>
        Claim your share
      </h2>
      {!drops && <p className="muted">{err ?? "Reading the drops…"}</p>}
      {drops?.length === 0 && <p className="muted">No drops yet. Make the first one below.</p>}
      {drops?.map((d) => (
        <div
          key={dropHash(d)}
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid var(--line)",
            paddingTop: 14,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <strong style={{ overflowWrap: "anywhere" }}>{d.title}</strong>
            <div className="muted" style={{ fontSize: 13 }}>
              {fmtCoin(d.share, d.coin)} each · {d.claimed} of {d.people} claimed · {STATUS[d.status]}
            </div>
          </div>
          <Button variant={d.status === "open" ? undefined : "dark"} onClick={() => openDrop(d)}>
            Open
          </Button>
        </div>
      ))}
    </section>
  );
}
