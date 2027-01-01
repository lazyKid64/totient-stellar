"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { WALLET_MISSING, callWithWallet, connectWallet, hasWallet } from "@/lib/wallet";
import { read } from "@/lib/api";
import { HEX32 } from "@/lib/formats";
import { fmtXlm, parseXlm, STROOPS } from "@/lib/xlm";
import type { Active } from "@/lib/session";
import type { Actions, Stats } from "./Account";
import TextField from "./TextField";

type DepositFormProps = {
  session: Active | null;
  stats: Stats | null;
  /** The Google identity that gets the deposit. */
  to: string;
  setTo: (identity: string) => void;
  actions: Actions;
};

/** Pays XLM from a Stellar wallet into anyone's Totient Account. */
export default function DepositForm({ session, stats, to, setTo, actions }: DepositFormProps) {
  const [amount, setAmount] = useState("10");
  const id = to.trim().toLowerCase();

  const deposit = async () => {
    if (!HEX32.test(id)) return actions.refuse("Invalid identity", "Enter a valid 64-character lowercase hex Google identity.");
    const stroops = parseXlm(amount);
    if (!stroops || stroops < STROOPS / 10 || stroops > 100 * STROOPS)
      return actions.refuse("Invalid deposit amount", "Deposit must be between 0.1 XLM and 100 XLM.");
    if (stats && stroops > stats.maxTotal - stats.total) {
      const room = Math.max(0, stats.maxTotal - stats.total);
      return actions.refuse(
        "Contract limit reached",
        `Totient Account holds at most ${fmtXlm(stats.maxTotal)} in total. Room left: ${fmtXlm(room)}.`,
      );
    }
    if (!(await hasWallet())) return actions.refuse("Stellar wallet not found", WALLET_MISSING);

    return actions.run("Deposit refused", async () => {
      // Coins sent to an identity nobody owns would stay locked, so check that
      // this Google account has signed in on chain before asking the wallet to sign.
      const check = await read<{ known: boolean | null }>(`/api/account?id=${id}`);
      const known = check?.ok ? check.known : null;
      if (known === false) {
        throw new Error(
          "No Google account with this identity has ever signed in to Totient, so a deposit could never be spent. Check the identity or the share link.",
        );
      }
      if (known !== true) {
        throw new Error("Could not check on chain that this identity exists, so nothing was sent. Try again in a minute.");
      }
      const wallet = await connectWallet();
      await callWithWallet(wallet, {
        contract: "account",
        fn: "deposit",
        args: [id, stroops],
      });
      return `Deposited ${fmtXlm(stroops)} into Totient identity ${id.slice(0, 12)}….`;
    });
  };

  return (
    <div style={{ marginTop: 24, borderTop: "1px solid var(--line)", paddingTop: 18 }}>
      <h3 className="hd" style={{ fontSize: 18, margin: "0 0 8px" }}>
        Fund via share link (Deposit with a wallet)
      </h3>
      <TextField
        id="acc-dep-id"
        label="Recipient Google identity (64-char hex)"
        value={to}
        onChange={setTo}
        placeholder="c10d7e2095..."
        code
        below={10}
      />
      {session && HEX32.test(id) && id !== session.identity && (
        <p className="notice" style={{ margin: "0 0 10px", fontSize: 13 }}>
          This pays <strong>another</strong> Google account, not yours. Only its owner can spend the deposit.
        </p>
      )}
      <TextField id="acc-dep-amt" label="Amount (XLM, 0.1 – 100)" value={amount} onChange={setAmount} below={14} />
      <Button style={{ width: "100%" }} disabled={actions.busy} sentLabel="Deposited" onClick={deposit}>
        {actions.busy ? "Working…" : "Deposit XLM with a wallet"}
      </Button>
    </div>
  );
}
