"use client";

import { useEffect, useState } from "react";
import Figure from "@/components/Figure";
import { read } from "@/lib/api";
import { CONTRACTS, contractUrl } from "@/lib/config";

type Registry = {
  admin: string;
  threshold: number;
  delay: number;
  lifetime: number;
  now: number;
  attesters: string[];
  keys: { kid: string; status: string; approvals: number; activeFrom: number; expires: number }[];
};

/** A length of time in words, from seconds. */
function dur(s: number) {
  if (s <= 0) return "none";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return h ? `${d} d ${h} h` : `${d} d`;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${Math.max(m, 1)} min`;
}

/** A key's status in words, with its colour class. */
function label(k: Registry["keys"][number], now: number) {
  if (k.status === "active") return { text: `active · expires in ${dur(k.expires - now)}`, cls: "ok" };
  if (k.status.includes("expired")) return { text: "expired", cls: "muted" };
  if (k.status.includes("delay")) return { text: `in public delay · usable in ${dur(k.activeFrom - now)}`, cls: "" };
  return { text: k.status, cls: "muted" };
}

/** The key registry: its keys, attesters and log. */
export default function Trust() {
  const [r, setR] = useState<Registry | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void read<{ registry: Registry }>("/api/keys").then((b) =>
      b?.ok ? setR(b.registry) : setError(b?.error ?? "Could not read the key registry."),
    );
  }, []);

  if (error) return <p className="notice err">{error}</p>;
  if (!r) return <p className="muted">Reading the key registry from chain…</p>;
  const active = r.keys.filter((k) => k.status === "active").length;

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div className="figs">
        <Figure big={`${r.threshold} of ${r.attesters.length}`} label="attesters must agree on a key" />
        <Figure big={dur(r.delay)} label="public delay before a key is usable" />
        <Figure big={String(active)} label="Google keys usable now" />
      </div>

      <div className="panel">
        <section className="card">
          <h2 className="hd" style={{ fontSize: 20, margin: "0 0 12px" }}>
            Keys
          </h2>
          {r.keys.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No keys registered yet.
            </p>
          ) : (
            <dl className="kv">
              {r.keys.map((k) => {
                const l = label(k, r.now);
                return (
                  <div key={k.kid} style={{ display: "contents" }}>
                    <dt className="mono" title={k.kid}>
                      {k.kid.length > 16 ? `${k.kid.slice(0, 8)}…${k.kid.slice(-6)}` : k.kid}
                    </dt>
                    <dd className={l.cls} style={{ fontFamily: "inherit" }}>
                      {l.text} · {k.approvals} approval{k.approvals === 1 ? "" : "s"}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
        </section>
      </div>

      <div className="grid2">
        <div className="panel">
          <section className="card">
            <h2 className="hd" style={{ fontSize: 18, margin: "0 0 10px" }}>
              Attesters
            </h2>
            {r.attesters.map((a) => (
              <p key={a} className="mono" style={{ margin: "0 0 6px", fontSize: 13, overflowWrap: "anywhere" }}>
                {a}
              </p>
            ))}
            <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>
              The admin who sets this list is <span className="mono">{r.admin.slice(0, 10)}…</span>. It can only schedule a change, which
              waits 48 hours in public.
            </p>
          </section>
        </div>
        <div className="panel">
          <section className="card">
            <h2 className="hd" style={{ fontSize: 18, margin: "0 0 10px" }}>
              If the attesters were compromised
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              They could register a fake key and sign in as any Google account in the contracts that use Totient: that is the trust this
              design asks for. But a fake key can only appear in public: it waits out the public delay ({dur(r.delay)}) on this page, where
              any attester can veto it, and every key expires after {dur(r.lifetime)}. No email, name or photo is on chain to steal; only
              Google&apos;s account number (sub), inside each login transaction.
            </p>
          </section>
        </div>
      </div>

      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Source of truth:{" "}
        <a href={contractUrl(CONTRACTS.keys)} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
          the keys contract on the explorer
        </a>
        .
      </p>
    </div>
  );
}
