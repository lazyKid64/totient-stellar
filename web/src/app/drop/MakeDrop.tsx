"use client";

import Link from "next/link";
import { useState } from "react";
import TextField, { FIELD } from "@/app/account/TextField";
import Button from "@/components/ui/button";
import UsdcHint from "@/components/UsdcHint";
import { CONTRACTS } from "@/lib/config";
import { dropProblem, openDrop } from "@/lib/drop";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { type Coin, fmtCoin, parseXlm } from "@/lib/xlm";

const LIVES = [
  { label: "1 hour", s: 3600 },
  { label: "1 day", s: 86_400 },
  { label: "7 days", s: 7 * 86_400 },
  { label: "30 days", s: 30 * 86_400 },
];

/** Locks XLM from a Stellar wallet for a crowd, then opens the new drop. */
export default function MakeDrop() {
  const [coin, setCoin] = useState<Coin>("XLM");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("1");
  const [people, setPeople] = useState("50");
  const [life, setLife] = useState(LIVES[1].s);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const share = parseXlm(amount);
  const count = /^\d+$/.test(people.trim()) ? Number(people) : 0;
  const total = share && count ? share * count : 0;

  const make = async () => {
    const name = title.trim();
    const problem = dropProblem(name, share, count, coin);
    setErr(problem);
    if (problem || !share) return;
    setBusy(true);
    try {
      const wallet = await connectWallet();
      const r = await callWithWallet(
        wallet,
        coin === "XLM"
          ? { contract: "drop", fn: "create", args: [name, share, count, life] }
          : { contract: "factory", fn: "create_drop", args: [CONTRACTS.usdc, name, share, count, life] },
      );
      if (r.made) openDrop({ coin, id: r.made });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card" aria-labelledby="make-h" style={{ display: "grid", gap: 14 }}>
      <div>
        <h2 id="make-h" className="hd" style={{ fontSize: 22, margin: "0 0 6px" }}>
          Make a drop
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Only you need a Stellar wallet, and only for this step. We pay the network fee. The money stays locked in the contract until
          people claim it. Shares nobody claims go back to your wallet after the end.
        </p>
        <p style={{ margin: "10px 0 0" }}>
          Does everyone get a different amount? <Link href="/payout">Pay a list instead</Link>, from a Stellar Disbursement Platform file.
        </p>
      </div>
      <div>
        <TextField id="drop-title" label="Name" value={title} onChange={setTitle} placeholder="Saturday meetup" below={0} />
      </div>
      <div className="grid2" style={{ alignItems: "end" }}>
        <div>
          <TextField
            id="drop-share"
            label={`Each person gets (${coin}, ${coin === "XLM" ? "0.1 – 50" : "0.01 or more"})`}
            value={amount}
            onChange={setAmount}
            below={0}
          />
        </div>
        <div>
          <TextField id="drop-people" label="People (1 – 1,000)" value={people} onChange={setPeople} below={0} />
        </div>
      </div>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          Pay in
        </span>
        <select value={coin} onChange={(e) => setCoin(e.target.value as Coin)} style={FIELD}>
          <option value="XLM">XLM, into each person&apos;s Totient Account</option>
          <option value="USDC">USDC, into each person&apos;s smart wallet</option>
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
      <UsdcHint coin={coin} />
      <div className="btns">
        <Button disabled={busy} onClick={() => void make()}>
          {busy ? "Working…" : total ? `Lock ${fmtCoin(total, coin)} and get the link` : "Get the link"}
        </Button>
      </div>
      {err && (
        <p className="notice err" role="alert" style={{ margin: 0 }}>
          {err}
        </p>
      )}
    </section>
  );
}
