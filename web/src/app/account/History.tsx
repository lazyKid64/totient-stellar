"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { read } from "@/lib/api";
import { txUrl } from "@/lib/config";
import { fmtXlm } from "@/lib/xlm";
import type { HistoryKind, HistoryRow } from "@/lib/history";
import { loadActive, SESSION_EVENT } from "@/lib/session";
import Button from "@/components/ui/button";
import { GIFT_EVENT, MOVED_EVENT } from "./events";

/** The server keeps events for 10 seconds, so a new one shows after that. */
const LAG_MS = 11_000;

const LABEL: Record<HistoryKind, string> = {
  deposit: "Deposit",
  send: "Sent to a wallet",
  withdraw: "Withdrawn with a wallet",
  paid: "Paid a Google ID",
  received: "Received from a Google ID",
  "gift-made": "Gift link made",
  "gift-claimed": "Gift claimed",
  "gift-returned": "Gift taken back",
};
const PARTY = { address: "", identity: "ID ", link: "link " } as const;

/** Every movement of the signed-in account, read from the contract's events. */
export default function History() {
  const [identity, setIdentity] = useState<string | null>(null);
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Only the newest request may change the list.
  const latest = useRef(0);

  const load = useCallback(async (id: string) => {
    const me = ++latest.current;
    setBusy(true);
    const r = await read<{ rows: HistoryRow[] }>(`/api/account/history?id=${id}`);
    if (me !== latest.current) return;
    setBusy(false);
    if (!r?.ok) return setError(r?.error ?? "Could not read the history.");
    setError(null);
    setRows(r.rows);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const sync = () => {
      const id = loadActive()?.identity ?? null;
      setIdentity(id);
      setRows(null);
      setError(null);
      if (id) void load(id);
      else latest.current++;
    };
    const moved = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const id = loadActive()?.identity;
        if (id) void load(id);
      }, LAG_MS);
    };
    const first = setTimeout(sync, 0);
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener(GIFT_EVENT, moved);
    window.addEventListener(MOVED_EVENT, moved);
    return () => {
      clearTimeout(first);
      clearTimeout(timer);
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener(GIFT_EVENT, moved);
      window.removeEventListener(MOVED_EVENT, moved);
    };
  }, [load]);

  if (!identity) return null;

  return (
    <section className="card" aria-labelledby="hist-title">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h2 id="hist-title" className="hd" style={{ fontSize: 22, margin: 0 }}>
          History
        </h2>
        <Button variant="dark" size="sm" disabled={busy} onClick={() => void load(identity)}>
          {busy ? "Loading…" : "Refresh"}
        </Button>
      </div>
      <div aria-live="polite">
        {error && (
          <p className="notice err" style={{ margin: "16px 0 0" }}>
            {error} Your balance is safe and is read from the chain separately. Try again in a minute.
          </p>
        )}
        {!rows && !error && (
          <p className="muted" style={{ margin: "16px 0 0" }}>
            Reading your history…
          </p>
        )}
        {rows?.length === 0 && !error && (
          <p className="muted" style={{ margin: "16px 0 0" }}>
            Nothing yet. Deposits, payments and gifts will show here a few seconds after they land on chain.
          </p>
        )}
      </div>
      {rows && rows.length > 0 && (
        <ol className="hist">
          {rows.map((r) => (
            <li key={`${r.tx}${r.kind}${r.party}`}>
              <span className="hist__what">
                <b>{LABEL[r.kind]}</b>
                <span className="mono muted" title={r.party}>
                  {PARTY[r.partyKind]}
                  {r.party.slice(0, 10)}…{r.party.slice(-6)}
                </span>
              </span>
              <span className="hist__when muted">
                <time dateTime={new Date(r.time).toISOString()}>
                  {new Date(r.time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </time>
                <a href={txUrl(r.tx)} target="_blank" rel="noreferrer">
                  ledger {r.ledger.toLocaleString("en-US")}
                </a>
              </span>
              <span className={`hist__amt${r.direction === "in" ? " ok" : ""}`}>
                {r.direction === "in" ? "+" : "−"}
                {fmtXlm(r.amount)}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="muted" style={{ fontSize: 13, margin: "16px 0 0" }}>
        Read from the account contract&apos;s public events. The Stellar network serves them for 7 days, so older movements are only on an
        explorer. Like everything on chain, anyone can see them.
      </p>
    </section>
  );
}
