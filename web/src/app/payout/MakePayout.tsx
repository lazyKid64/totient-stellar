"use client";

import { type ChangeEvent, useState } from "react";
import TextField, { FIELD } from "@/app/account/TextField";
import Notice from "@/components/Notice";
import Button from "@/components/ui/button";
import UsdcHint from "@/components/UsdcHint";
import { CONTRACTS } from "@/lib/config";
import { type Linked, linksCsv, type List, makeSlips, parseLinked, parseList, slipFragment, totalOf } from "@/lib/payout";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { type Coin, fmtCoin } from "@/lib/xlm";
import { linksFile, saveCsv } from "./files";

const LIVES = [
  { label: "1 day", s: 86_400 },
  { label: "7 days", s: 7 * 86_400 },
  { label: "30 days", s: 30 * 86_400 },
];

const SAMPLE = "email,id,amount\nana@example.com,ana,1.5\nben@example.com,ben,2\nchi@example.com,chi,0.75\n";

/** Turns an SDP file into a payout: reads it here, locks the total from a
 *  Stellar wallet, and hands over one link per row. */
export default function MakePayout({ onList }: { onList: (list: Linked) => void }) {
  const [list, setList] = useState<List | null>(null);
  const [from, setFrom] = useState("");
  const [title, setTitle] = useState("");
  const [coin, setCoin] = useState<Coin>("XLM");
  const [life, setLife] = useState(LIVES[1].s);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again after a fix
    if (!file) return;
    setErr(null);
    setList(null);
    setFrom(file.name);
    try {
      if (file.size > 1_000_000) throw new Error("The file is larger than 1 MB.");
      const text = await file.text();
      const linked = parseLinked(text);
      if (linked) onList(linked);
      else setList(parseList(text));
    } catch (x) {
      setErr((x as Error).message);
    }
  };

  const make = async () => {
    if (!list) return;
    const name = title.trim();
    const size = new TextEncoder().encode(name).length;
    if (!size || size > 60) return setErr("Give the payout a name of 1 to 60 characters.");
    setErr(null);
    setBusy(true);
    try {
      const wallet = await connectWallet();
      const { root, slips } = makeSlips(list.rows);
      const args = [CONTRACTS[coin === "USDC" ? "usdc" : "xlm"], name, root, list.rows.length, totalOf(list.rows), life];
      const { made } = await callWithWallet(wallet, { contract: "payout", fn: "create", args });
      if (!made) throw new Error("The payout was made, but its number did not come back. The money returns to you after the end.");
      const links = slips.map((s) => `${window.location.origin}/payout#${slipFragment({ payout: made, ...s })}`);
      const linked = { ...list, payout: made, links };
      // Saved at once, because nobody can make these links again.
      saveCsv(linksFile(made), linksCsv(linked));
      onList(linked);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" aria-labelledby="list-h" style={{ display: "grid", gap: 16 }}>
      <div>
        <h2 id="list-h" className="hd" style={{ fontSize: 22, margin: "0 0 6px" }}>
          Pay a list of people
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Use the same CSV file as the Stellar Disbursement Platform (SDP): <span className="mono">email</span> or{" "}
          <span className="mono">phone</span>, then <span className="mono">id</span> and <span className="mono">amount</span>. The file is
          read in your browser. Emails and phone numbers are never sent to us or put on chain.
        </p>
      </div>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          Your list, or the links file of an earlier payout
        </span>
        <input type="file" accept=".csv,text/csv" onChange={(e) => void open(e)} disabled={busy} style={FIELD} />
      </label>
      {!list && (
        <div>
          <Button size="sm" variant="dark" onClick={() => saveCsv("sample-list.csv", SAMPLE)}>
            Download a sample list
          </Button>
        </div>
      )}
      {list && (
        <>
          <p role="status" style={{ margin: 0 }}>
            <strong>{list.rows.length === 1 ? "1 person" : `${list.rows.length.toLocaleString("en")} people`}</strong> in {from},{" "}
            {fmtCoin(totalOf(list.rows), coin)} in total.
          </p>
          <div>
            <TextField id="payout-title" label="Name (public)" value={title} onChange={setTitle} placeholder="January stipends" below={0} />
          </div>
          <div className="grid2">
            <label style={{ display: "grid", gap: 6 }}>
              <span className="muted" style={{ fontSize: 13 }}>
                Pay in
              </span>
              <select value={coin} onChange={(e) => setCoin(e.target.value as Coin)} style={FIELD}>
                <option value="XLM">XLM</option>
                <option value="USDC">USDC</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span className="muted" style={{ fontSize: 13 }}>
                Open for
              </span>
              <select value={life} onChange={(e) => setLife(Number(e.target.value))} style={FIELD}>
                {LIVES.map((l) => (
                  <option key={l.s} value={l.s}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <UsdcHint coin={coin} />
          <p className="muted" style={{ margin: 0 }}>
            Your Stellar wallet locks the total in the contract. What nobody claims goes back to it after the end.
          </p>
          <div className="btns">
            <Button disabled={busy} onClick={() => void make()}>
              {busy ? "Working…" : `Lock ${fmtCoin(totalOf(list.rows), coin)} and get the links`}
            </Button>
          </div>
        </>
      )}
      <Notice note={err ? { kind: "err", text: err } : null} style={{ margin: 0 }} />
    </section>
  );
}
