"use client";

import { useState } from "react";
import Notice, { type Note } from "@/components/Notice";
import Button from "@/components/ui/button";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { type Receipt, send, where } from "@/lib/api";
import { CONTRACTS } from "@/lib/config";
import { sendAccountAction, transferAccountAction } from "@/lib/encoding";
import { STELLAR_ADDRESS, HEX32 } from "@/lib/formats";
import { fmtXlm, parseXlm, STROOPS } from "@/lib/xlm";
import { type Active, loadActive, signNext } from "@/lib/session";
import type { Actions, Stats } from "./Account";
import TextField from "./TextField";

/** To a wallet, to another Google account, or out through the linked wallet. */
type Mode = "send" | "transfer" | "withdraw";
const MIN_SEND = STROOPS / 100;
const MODES: [Mode, string][] = [
  ["send", "Send to a wallet"],
  ["transfer", "Pay Google ID"],
  ["withdraw", "Withdraw (Linked Wallet)"],
];

type SendFormProps = {
  session: Active | null;
  stats: Stats | null;
  note: Note | null;
  actions: Actions;
  /** The session ran out before the button was pressed. */
  onExpired: () => void;
  /** Gets what the session key signed, to show it. */
  onSigned: (trace: { action: string; seq: number; sig: string }) => void;
};

/** Spends the balance, and shows the contract's totals. */
export default function SendForm({ session, stats, note, actions, onExpired, onSigned }: SendFormProps) {
  const [mode, setMode] = useState<Mode>("send");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("0.1");
  const { busy } = actions;

  const submit = async () => {
    const s = loadActive();
    if (mode !== "withdraw" && !s) return onExpired();
    const stroops = parseXlm(amount);
    if (!stroops || stroops < MIN_SEND) return actions.refuse("Invalid amount", `The smallest amount is ${fmtXlm(MIN_SEND)}.`);
    const to = mode === "transfer" ? recipient.trim().toLowerCase() : recipient.trim();
    if (mode === "transfer" && !HEX32.test(to))
      return actions.refuse("Invalid recipient", "Target Google identity must be 64 lowercase hex characters.");
    if (mode !== "transfer" && !STELLAR_ADDRESS.test(to))
      return actions.refuse("Invalid recipient", "Target must be a valid G... address.");

    return actions.run("Transfer refused", async () => {
      if (mode === "withdraw") {
        const wallet = await connectWallet();
        await callWithWallet(wallet, {
          contract: "account",
          fn: "withdraw",
          args: [to, stroops],
        });
        return `Withdrew ${fmtXlm(stroops)} to ${to} via your linked wallet.`;
      }
      if (!s) throw new Error("Sign in with Google to send from a browser session.");
      const action = mode === "send" ? sendAccountAction(to, stroops) : transferAccountAction(to, stroops);
      const signed = await signNext(s, CONTRACTS.account, action);
      onSigned({ action, seq: signed.seq, sig: signed.sig });
      const r = await send<Receipt>("/api/account", { mode, to, amount: stroops, ...signed }, "Transfer failed.");
      return `${mode === "send" ? "Sent" : "Transferred"} ${fmtXlm(stroops)} ${where(r)}, with no wallet.`;
    });
  };

  return (
    <section className="card" aria-labelledby="acc-send" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <h2 id="acc-send" className="hd" style={{ fontSize: 22, margin: 0 }}>
        Send or Withdraw
      </h2>
      <div className="segs">
        {MODES.map(([m, label]) => (
          <button key={m} type="button" className="seg" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
      </div>
      <div>
        <TextField
          id="acc-rec"
          label={mode === "transfer" ? "Recipient Google identity (64-hex)" : "Recipient G... address"}
          value={recipient}
          onChange={setRecipient}
          placeholder={mode === "transfer" ? "b44a6951..." : "G..."}
          code
          below={12}
        />
        <TextField id="acc-amt" label="Amount (XLM, min 0.01)" value={amount} onChange={setAmount} below={14} />
        <Button
          style={{ width: "100%" }}
          disabled={busy || (mode !== "withdraw" && !session)}
          sentLabel={mode === "withdraw" ? "Withdrawn" : "Sent"}
          onClick={submit}
        >
          {busy ? "Sending…" : mode === "withdraw" ? "Withdraw with linked wallet" : "Send without wallet"}
        </Button>
      </div>

      <Notice note={note} style={{ margin: 0 }} />

      {stats && (
        <dl className="cp-stats">
          <div>
            <dt>XLM held</dt>
            <dd>{fmtXlm(stats.total).replace(" XLM", "")}</dd>
          </div>
          <div>
            <dt>Gifts made</dt>
            <dd>{stats.giftsMade}</dd>
          </div>
          <div>
            <dt>Deposits</dt>
            <dd>{stats.deposits}</dd>
          </div>
          <div>
            <dt>Sends</dt>
            <dd>{stats.sends + stats.transfers}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
