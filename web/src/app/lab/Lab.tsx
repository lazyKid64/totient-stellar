"use client";

import { useCallback, useEffect, useState } from "react";
import Figure from "@/components/Figure";
import Button from "@/components/ui/button";
import { promptAlertFromError } from "@/lib/alert";
import { post, read, type Receipt } from "@/lib/api";
import { NETWORK_NAME } from "@/lib/config";
import { fmtXlm } from "@/lib/xlm";

type Attack = { id: number; name: string; what: string; result: string; ok: boolean; ledger: number; runs: number };
type LabView = { runs: number; surprises: number; attacks: Attack[] };

/** The table of forged tokens, each with a button to run it on chain. */
export default function Lab() {
  const [lab, setLab] = useState<LabView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [fresh, setFresh] = useState<Record<number, { result: string; fee: number; ledger: number } | string>>({});

  const refresh = useCallback(async () => {
    const b = await read<{ lab: LabView }>("/api/lab");
    if (b?.ok) {
      setLab(b.lab);
      setError(null);
    } else setError(b?.error ?? "Could not load the Attack Lab.");
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const run = async (id: number) => {
    setBusy(id);
    const b = await post<Receipt & { result: string }>("/api/lab", { id }).catch(() => null);
    if (!b?.ok) {
      promptAlertFromError(b?.error ?? "Could not reach the Attack Lab relayer.", "Attack Lab request failed");
    }
    setFresh((f) => ({ ...f, [id]: b?.ok ? { result: b.result, fee: b.fee, ledger: b.ledger } : (b?.error ?? "request failed") }));
    setBusy(null);
    await refresh();
  };

  if (error) return <p className="notice err">{error}</p>;
  if (!lab) return <p className="muted">Loading the lab from chain…</p>;

  const attacks = lab.attacks.filter((a) => a.id !== 0);
  const refused = attacks.filter((a) => a.ok).length;
  const control = lab.attacks[0];

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div className="figs">
        <Figure
          big={`${refused} / ${attacks.length}`}
          label="attacks refused on chain for the expected reason"
          good={refused === attacks.length}
        />
        <Figure big={String(lab.surprises)} label="runs with an unexpected answer, ever" good={lab.surprises === 0} />
        <Figure big={String(lab.runs)} label={`runs recorded on ${NETWORK_NAME}`} />
      </div>
      <div className="panel">
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="lab-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left", color: "var(--muted)", fontSize: 12 }}>
                <th style={th}>#</th>
                <th style={th}>Attack</th>
                <th style={th}>Chain&apos;s answer</th>
                <th style={{ ...th, textAlign: "right" }}>Run</th>
              </tr>
            </thead>
            <tbody>
              {[control, ...attacks].map((a) => {
                const f = fresh[a.id];
                const answer = typeof f === "object" ? f.result : a.result;
                const good = a.id === 0 ? answer === "accepted" : answer.startsWith("refused:");
                return (
                  <tr key={a.id} style={{ borderTop: "1px solid var(--line)" }}>
                    <td data-col="num" style={{ ...td, color: "var(--muted)" }} className="mono">
                      {a.id}
                    </td>
                    <td data-col="attack" style={td}>
                      <div style={{ fontWeight: 600 }}>{a.name}</div>
                      <div className="muted" style={{ fontSize: 13 }}>
                        {a.what}
                      </div>
                    </td>
                    <td data-col="result" style={td}>
                      <div className={`mono ${answer === "not run yet" ? "muted" : good ? "ok" : "bad"}`} style={{ fontSize: 12.5 }}>
                        {answer}
                      </div>
                      {typeof f === "object" && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          ledger {f.ledger.toLocaleString()} · {fmtXlm(f.fee)}
                        </div>
                      )}
                      {typeof f === "string" && (
                        <div className="bad" style={{ fontSize: 12 }}>
                          {f}
                        </div>
                      )}
                      {typeof f !== "object" && a.runs > 0 && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          last run in ledger {a.ledger.toLocaleString()} · {a.runs} run{a.runs === 1 ? "" : "s"}
                        </div>
                      )}
                    </td>
                    <td data-col="action" style={{ ...td, textAlign: "right" }}>
                      <Button variant="dark" size="sm" disabled={busy !== null} onClick={() => void run(a.id)}>
                        {busy === a.id ? "…" : "Run"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Row 0 is an honest token, a control: it must pass, or the lab would prove nothing. Attacks are evaluated at the moment they were
        crafted, so the expiry rules test each token&apos;s own timestamps.
      </p>
    </div>
  );
}

const th: React.CSSProperties = { padding: "14px 18px", fontWeight: 600 };
const td: React.CSSProperties = { padding: "14px 18px", verticalAlign: "top" };
