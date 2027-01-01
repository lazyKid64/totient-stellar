"use client";

import { useCallback, useEffect, useState } from "react";
import css from "@/app/org/org.module.css";
import Notice, { type Note } from "@/components/Notice";
import Button from "@/components/ui/button";
import { read } from "@/lib/api";
import { CONTRACTS, contractUrl } from "@/lib/config";
import { inviteHref, type Linked, linksCsv, type PayoutView, sdpCsv } from "@/lib/payout";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { fmtCoin } from "@/lib/xlm";
import { linksFile, saveCsv } from "./files";

type Loaded = { payout: PayoutView; wallets: (string | null)[] };

/** A payout as its sender sees it: who has claimed, the links to send, and the
 *  file that lets SDP pay the same people next time. */
export default function MyPayout({ list, onClose }: { list: Linked; onClose: () => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await read<Loaded>(`/api/payout?id=${list.payout}`);
    if (r?.ok) setData(r);
    else setNote({ kind: "err", text: r?.error ?? "Could not read this payout from the chain." });
  }, [list.payout]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const copy = async (i: number) => {
    try {
      await navigator.clipboard.writeText(list.links[i]);
      setCopied(i);
    } catch {
      setNote({ kind: "err", text: "Your browser blocked copying. Download the links file instead." });
    }
  };
  const refund = async () => {
    setBusy(true);
    setNote(null);
    try {
      await callWithWallet(await connectWallet(), { contract: "payout", fn: "refund", args: [list.payout] });
      setNote({ kind: "ok", text: "What nobody claimed went back to the wallet that paid for it." });
      await load();
    } catch (e) {
      setNote({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const p = data?.payout;
  return (
    <section className="card" aria-labelledby="mine-h" style={{ display: "grid", gap: 16 }}>
      <div>
        <h2 id="mine-h" className="hd" style={{ fontSize: 22, margin: "0 0 6px", overflowWrap: "anywhere" }}>
          {p?.title ?? `Payout ${list.payout}`}
        </h2>
        {p && (
          <p role="status" style={{ margin: 0 }}>
            <strong>
              {p.claimed} of {p.people} paid
            </strong>
            , {fmtCoin(p.paid, p.coin)} of {fmtCoin(p.total, p.coin)}. {p.status === "open" ? "Open until" : "Ended"}{" "}
            {new Date(p.ends * 1000).toLocaleString()}
            {p.status === "returned" && ", and the rest went back"}.
          </p>
        )}
      </div>
      <p className="notice" style={{ margin: 0 }}>
        Keep the links file. Nobody can make these links again, and whoever holds one can claim it, so send each person only their own.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Button size="sm" onClick={() => saveCsv(linksFile(list.payout), linksCsv(list))}>
          Download the links file
        </Button>
        <Button
          size="sm"
          variant="dark"
          disabled={!p?.claimed}
          onClick={() => data && saveCsv(`sdp-payout-${list.payout}.csv`, sdpCsv(list, data.wallets))}
        >
          Export for SDP
        </Button>
        <Button size="sm" variant="dark" onClick={() => void load()}>
          Refresh
        </Button>
        {p?.status === "ended" && p.paid < p.total && (
          <Button size="sm" variant="dark" disabled={busy} onClick={() => void refund()}>
            {busy ? "Working…" : "Return the rest to the sender"}
          </Button>
        )}
      </div>
      <p className="muted" style={{ margin: 0 }}>
        The SDP export lists everyone who was paid, with the wallet their Google account controls. Upload it to the Stellar Disbursement
        Platform as “{list.contact} and wallet address”, and it can pay the same people next time, with no registration step for them.
      </p>
      <Notice note={note} style={{ margin: 0 }} />
      <ol
        style={{
          margin: 0,
          padding: 0,
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          maxHeight: 460,
          overflowY: "auto",
        }}
      >
        {list.rows.map((r, i) => {
          const wallet = data?.wallets[i];
          const amount = p ? fmtCoin(r.amount, p.coin) : "";
          return (
            <li
              key={r.contact}
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "4px 14px",
                alignItems: "baseline",
                borderTop: "1px solid var(--line)",
                padding: "10px 0",
              }}
            >
              <span style={{ flex: "1 1 200px", minWidth: 0, overflowWrap: "anywhere" }}>
                {r.contact} <span className="muted">{r.id}</span>
              </span>
              <span>{amount}</span>
              {wallet ? (
                <a href={contractUrl(wallet)} target="_blank" rel="noreferrer" className={css.link}>
                  Paid
                </a>
              ) : (
                <>
                  <button type="button" className={css.link} onClick={() => void copy(i)} aria-label={`Copy the link of ${r.contact}`}>
                    {copied === i ? "Copied" : "Copy link"}
                  </button>
                  {p && (
                    <a
                      className={css.link}
                      href={inviteHref(list.contact, r.contact, p.title, amount, list.links[i])}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Write to ${r.contact}`}
                    >
                      {list.contact === "email" ? "Email" : "WhatsApp"}
                    </a>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <Button variant="dark" onClick={onClose}>
          Pay another list
        </Button>
        <a href={contractUrl(CONTRACTS.payout)} target="_blank" rel="noreferrer">
          Open the contract on the explorer
        </a>
      </div>
    </section>
  );
}
