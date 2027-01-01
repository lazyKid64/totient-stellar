// A Totient Account's history, rebuilt from the events the account contract
// publishes. A contract cannot publish events in another's name, so choosing
// them by contract id is enough to trust them.

export type HistoryKind = "deposit" | "send" | "withdraw" | "paid" | "received" | "gift-made" | "gift-claimed" | "gift-returned";

export type HistoryRow = {
  kind: HistoryKind;
  /** In stroops. */
  amount: number;
  /** What the account's balance did. */
  direction: "in" | "out";
  /** The other side: a wallet or contract address, a Google identity, or a gift link's public key. */
  party: string;
  partyKind: "address" | "identity" | "link";
  ledger: number;
  tx: string;
  /** When the ledger closed, in ms. */
  time: number;
};

/** An event with its values as plain JavaScript. */
export type AccountEvent = { topics: unknown[]; data: Record<string, unknown>; ledger: number; tx: string; time: number };

type Moved = Pick<HistoryRow, "kind" | "direction" | "party" | "partyKind">;

/** A value as text: bytes in hex, an address as it is. */
const text = (v: unknown): string => (v instanceof Uint8Array ? Buffer.from(v).toString("hex") : String(v));

/** Whether a gift's sender, ["Wallet" | "Account", who], is this identity. */
const isAccount = (sender: unknown, identity: string) => Array.isArray(sender) && sender[0] === "Account" && text(sender[1]) === identity;

/** What an event did to identity's balance, or null if nothing. */
function moved({ topics: [name, who, other], data }: AccountEvent, identity: string): Moved | null {
  const mine = text(who) === identity;
  switch (name) {
    case "deposited":
      return mine ? { kind: "deposit", direction: "in", party: text(data.from), partyKind: "address" } : null;
    case "sent":
      return mine ? { kind: "send", direction: "out", party: text(data.to), partyKind: "address" } : null;
    case "withdrawn":
      return mine ? { kind: "withdraw", direction: "out", party: text(data.to), partyKind: "address" } : null;
    case "transferred":
      if (mine) return { kind: "paid", direction: "out", party: text(other), partyKind: "identity" };
      return text(other) === identity ? { kind: "received", direction: "in", party: text(who), partyKind: "identity" } : null;
    case "gift_made":
      return isAccount(who, identity) ? { kind: "gift-made", direction: "out", party: text(data.link), partyKind: "link" } : null;
    case "gift_claimed":
      return mine ? { kind: "gift-claimed", direction: "in", party: text(data.link), partyKind: "link" } : null;
    case "gift_returned":
      return isAccount(who, identity) ? { kind: "gift-returned", direction: "in", party: text(data.link), partyKind: "link" } : null;
    default:
      return null;
  }
}

/** Every movement of one identity's balance in these events, newest first. */
export function parseHistory(events: AccountEvent[], identity: string): HistoryRow[] {
  const rows = events.flatMap((e) => {
    const m = moved(e, identity);
    return m ? [{ ...m, amount: Number(e.data.amount), ledger: e.ledger, tx: e.tx, time: e.time }] : [];
  });
  return rows.sort((a, b) => b.ledger - a.ledger);
}
