import "server-only";
import { CONTRACTS, type LoginContract } from "./config";
import type { DropRef, DropView } from "./drop";
import { HEX32, STELLAR_ADDRESS } from "./formats";
import { reasonOf } from "./errors";
import { contractExists, server, view, viewAt } from "./rpc";
import type { PayoutView } from "./payout";
import type { Coin } from "./xlm";

// Every read the app makes from the contracts, as the pages want to see it.

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

function requireId(id: number): number {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("bad number");
  return id;
}

function requireHex(h: string): string {
  if (!HEX32.test(h)) throw new Error("not 32 bytes of hex");
  return h;
}

const seconds = () => Math.floor(Date.now() / 1000);

export type ChainSession = { identity: string; expires: number; nextSeq: number };

/** Reads a session from a login contract, or null if the key has none. */
export async function readSession(pub: string, login: LoginContract = "login"): Promise<ChainSession | null> {
  const s = await view<{ identity: Uint8Array; expires: bigint; next_seq: bigint } | null>(login, "session", requireHex(pub));
  if (!s || Number(s.expires) <= seconds()) return null;
  return { identity: hex(s.identity), expires: Number(s.expires), nextSeq: Number(s.next_seq) };
}

/** Whether identity has ever signed in. */
export async function knownIdentity(identity: string): Promise<boolean> {
  return (await view("login", "profile", requireHex(identity))) !== null;
}

export const readLogins = (login: LoginContract = "login") => view<number>(login, "logins");

const statusText = (code: number) => (code === 0 ? "active" : reasonOf(code));
const statusCache = new Map<string, { at: number; status: string }>();

/** "active", or why the key registry refuses kid. Cached for 60 s. */
export async function keyStatus(kid: string): Promise<string> {
  const hit = statusCache.get(kid);
  if (hit && Date.now() - hit.at < 60_000) return hit.status;
  const status = statusText(await view<number>("keys", "status", kid));
  // Only a working key is remembered, so one that leaves its delay works at once.
  if (status === "active") statusCache.set(kid, { at: Date.now(), status });
  if (statusCache.size > 64) statusCache.delete(statusCache.keys().next().value!);
  return status;
}

/** The modulus the registry serves for kid, as hex. Throws Refused if none. */
export async function keyModulus(kid: string): Promise<string> {
  return hex(await view<Uint8Array>("keys", "lookup", kid));
}

export type KeysView = {
  admin: string;
  threshold: number;
  delay: number;
  lifetime: number;
  paused: boolean;
  now: number;
  attesters: string[];
  keys: { kid: string; status: string; approvals: number; activeFrom: number; expires: number }[];
};

export async function readKeys(): Promise<KeysView> {
  const i = await view<{
    trust: { admin: string; attesters: string[]; threshold: number; delay: bigint };
    paused: boolean;
    lifetime: bigint;
    now: bigint;
    keys: { kid: string; status: number; approvals: number; active_from: bigint; expires: bigint }[];
  }>("keys", "info");
  return {
    admin: i.trust.admin,
    threshold: i.trust.threshold,
    delay: Number(i.trust.delay),
    attesters: i.trust.attesters,
    lifetime: Number(i.lifetime),
    paused: i.paused,
    now: Number(i.now),
    keys: i.keys.map((k) => ({
      kid: k.kid,
      status: statusText(k.status),
      approvals: k.approvals,
      activeFrom: Number(k.active_from),
      expires: Number(k.expires),
    })),
  };
}

export type PollView = { id: number; question: string; options: string[]; counts: number[]; closes: number; open: boolean };

/** The poll that takes public sign-ins, or the one for private sign-ins. */
export type PollContract = "poll" | "privatePoll";

export async function readPoll(id: number, contract: PollContract = "poll"): Promise<PollView> {
  const p = await view<Omit<PollView, "closes" | "open"> & { closes: bigint }>(contract, "poll", requireId(id));
  const closes = Number(p.closes);
  return { id: p.id, question: p.question, options: p.options, counts: p.counts, closes, open: seconds() < closes };
}

/** The newest n numbers of a contract's list, newest first. */
const newest = (count: number, n: number) => Array.from({ length: Math.min(count, n) }, (_, i) => count - i);

/** Reads every poll, newest first. */
export async function readPolls(contract: PollContract = "poll"): Promise<PollView[]> {
  return Promise.all(newest(await view<number>(contract, "count"), 50).map((id) => readPoll(id, contract)));
}

export async function hasVoted(id: number, identity: string, contract: PollContract = "poll"): Promise<boolean> {
  return (await view(contract, "vote_of", requireId(id), requireHex(identity))) !== null;
}

/** The guestbook entry signed by identity, if any. */
export async function guestbookEntry(identity: string): Promise<string | null> {
  return (await view<{ message: string } | null>("guestbook", "entry", requireHex(identity)))?.message ?? null;
}

export type GuestbookView = { count: number; entries: { id: string; message: string }[] };

/** The guestbook's newest entries, newest first. */
export async function readGuestbook(): Promise<GuestbookView> {
  const [count, list] = await Promise.all([
    view<number>("guestbook", "count"),
    view<{ identity: Uint8Array; message: string }[]>("guestbook", "list", 0),
  ]);
  return { count, entries: list.map((e) => ({ id: hex(e.identity).slice(0, 12), message: e.message })) };
}

export type LabView = {
  runs: number;
  /** Runs whose answer was not the expected one. */
  surprises: number;
  attacks: { id: number; name: string; what: string; result: string; ok: boolean; ledger: number; runs: number }[];
};

/** What the login contract answered an attack, in words. */
export const labResult = (code: number) => (code === 0 ? "accepted" : `refused: ${reasonOf(code)}`);

export async function readLab(): Promise<LabView> {
  const r = await view<{
    runs: number;
    surprises: number;
    attacks: { id: number; name: string; what: string; expect: number; last: { code: number; ledger: number; runs: number } }[];
  }>("lab", "report");
  return {
    runs: r.runs,
    surprises: r.surprises,
    attacks: r.attacks.map(({ last, expect, ...a }) => ({
      ...a,
      result: last.runs ? labResult(last.code) : "not run yet",
      ok: last.runs > 0 && last.code === expect,
      ledger: last.ledger,
      runs: last.runs,
    })),
  };
}

export type AccountStatsView = {
  maxBalance: number;
  maxSessionSpend: number;
  maxTotal: number;
  total: number;
  deposits: number;
  sends: number;
  transfers: number;
  openGifts: number;
  giftsMade: number;
  giftsClaimed: number;
};

/** The account contract's totals and limits, in stroops where amounts. */
export async function readAccountStats(): Promise<AccountStatsView> {
  const [s, l] = await Promise.all([
    view<{
      total: bigint;
      deposits: number;
      sends: number;
      transfers: number;
      open_gifts: number;
      gifts_made: number;
      gifts_claimed: number;
    }>("account", "stats"),
    view<{ max_balance: bigint; max_session_spend: bigint; max_total: bigint }>("account", "limits"),
  ]);
  return {
    maxBalance: Number(l.max_balance),
    maxSessionSpend: Number(l.max_session_spend),
    maxTotal: Number(l.max_total),
    total: Number(s.total),
    deposits: s.deposits,
    sends: s.sends,
    transfers: s.transfers,
    openGifts: s.open_gifts,
    giftsMade: s.gifts_made,
    giftsClaimed: s.gifts_claimed,
  };
}

export async function accountBalanceOf(identity: string): Promise<number> {
  return Number(await view<bigint>("account", "balance", requireHex(identity)));
}

export async function accountSessionSpent(pub: string): Promise<number> {
  return Number(await view<bigint>("account", "session_spent", requireHex(pub)));
}

/** ScVal enums with values arrive as [name, value]. */
type RawGift = { amount: bigint; expires: bigint; state: number; sender: ["Wallet", string] | ["Account", Uint8Array] };

export type GiftView = { status: "open" | "expired"; amount: number; sender: string; expires: number } | { status: "used" | "none" };

function giftView(g: RawGift | null): GiftView {
  if (!g) return { status: "none" };
  if (g.state !== 0) return { status: "used" };
  const expires = Number(g.expires);
  const sender = g.sender[0] === "Wallet" ? g.sender[1] : hex(g.sender[1]);
  return { status: seconds() < expires ? "open" : "expired", amount: Number(g.amount), sender, expires };
}

/** What the chain knows about a gift link. */
export async function giftInfo(link: string): Promise<GiftView> {
  return giftView(await view<RawGift | null>("account", "gift", requireHex(link)));
}

/** The open gifts of a sender (an identity or a G... address). */
export async function giftsBy(sender: string): Promise<(GiftView & { link: string })[]> {
  if (!HEX32.test(sender) && !STELLAR_ADDRESS.test(sender)) throw new Error("bad sender");
  const list = await view<{ link: Uint8Array; gift: RawGift }[]>("account", "gifts_of", sender);
  return list.map((g) => ({ link: hex(g.link), ...giftView(g.gift) }));
}

export type WalletView = {
  address: string;
  /** Whether the contract exists yet; it can be paid before. */
  made: boolean;
  /** In stroops, or the same unit of USDC. */
  balances: Record<Coin, number>;
  /** The passkey's credential id in hex, or null. */
  credential: string | null;
  /** When a requested removal of the passkey can be finished. */
  recovery: number | null;
  /** Whether that time has come. */
  recoverable: boolean;
  /** The latest ledger, which new approvals count from. */
  ledger: number;
};

/** The address of an identity's smart wallet. */
export const walletOf = (identity: string) => view<string>("factory", "wallet_of", requireHex(identity));

/** What a contract holds of each coin. */
async function balancesOf(address: string): Promise<Record<Coin, number>> {
  const [xlm, usdc] = await Promise.all([view<bigint>("xlm", "balance", address), view<bigint>("usdc", "balance", address)]);
  return { XLM: Number(xlm), USDC: Number(usdc) };
}

/** An identity's smart wallet, as the chain has it. */
export async function readWallet(identity: string): Promise<WalletView> {
  const address = await walletOf(identity);
  const [made, balances, { sequence }] = await Promise.all([contractExists(address), balancesOf(address), server.getLatestLedger()]);
  const info = made ? await viewAt<{ credential: Uint8Array | null; recovery: bigint | null }>(address, "info") : null;
  const recovery = info?.recovery ? Number(info.recovery) : null;
  return {
    address,
    made,
    balances,
    credential: info?.credential ? hex(info.credential) : null,
    recovery,
    recoverable: recovery !== null && recovery <= seconds(),
    ledger: sequence,
  };
}

export const countBadges = () => view<number>("badge", "count");

/** An identity's badge, or null. */
export async function badgeOf(identity: string): Promise<{ number: number; minted: number } | null> {
  const b = await view<{ number: number; minted: bigint } | null>("badge", "badge_of", requireHex(identity));
  return b && { number: b.number, minted: Number(b.minted) };
}

const DROP_CONTRACT = { XLM: "drop", USDC: "factory" } as const;

/** One crowd drop, or null if there is none with this number, or it is in a
 *  token the app does not know. */
export async function readDrop({ coin, id }: DropRef): Promise<DropView | null> {
  const d = await view<{
    title: string;
    sender: string;
    token?: string;
    share: bigint;
    people: number;
    claimed: number;
    ends: bigint;
    returned: boolean;
  } | null>(DROP_CONTRACT[coin], "drop", requireId(id));
  if (!d || (coin === "USDC" && d.token !== CONTRACTS.usdc)) return null;
  const { title, sender, people, claimed, returned } = d;
  const ends = Number(d.ends);
  const open = claimed < people ? "open" : "empty";
  const status = returned ? "returned" : seconds() >= ends ? "ended" : open;
  return { coin, id, title, sender, share: Number(d.share), people, claimed, ends, status };
}

/** The newest drops in both coins, those that end last first. */
export async function readDrops(): Promise<DropView[]> {
  const [xlm, usdc] = await Promise.all([view<number>("drop", "count"), view<number>("factory", "drops")]);
  const refs: DropRef[] = [
    ...newest(xlm, 10).map((id) => ({ coin: "XLM" as const, id })),
    ...newest(usdc, 10).map((id) => ({ coin: "USDC" as const, id })),
  ];
  const all = (await Promise.all(refs.map(readDrop))).filter((d) => d !== null);
  return all.sort((a, b) => b.ends - a.ends);
}

export async function hasClaimedDrop({ coin, id }: DropRef, identity: string): Promise<boolean> {
  return view<boolean>(DROP_CONTRACT[coin], "has_claimed", requireId(id), requireHex(identity));
}

/** One list payout, or null if there is none with this number, or it is in a
 *  token the app does not know. */
export async function readPayout(id: number): Promise<PayoutView | null> {
  const p = await view<{
    title: string;
    sender: string;
    token: string;
    root: Uint8Array;
    people: number;
    claimed: number;
    total: bigint;
    paid: bigint;
    ends: bigint;
    returned: boolean;
  } | null>("payout", "payout", requireId(id));
  const coin = p?.token === CONTRACTS.usdc ? "USDC" : p?.token === CONTRACTS.xlm ? "XLM" : null;
  if (!p || !coin) return null;
  const { title, sender, people, claimed, returned } = p;
  const ends = Number(p.ends);
  const status = returned ? "returned" : seconds() >= ends ? "ended" : "open";
  return { id, coin, title, sender, root: hex(p.root), people, claimed, total: Number(p.total), paid: Number(p.paid), ends, status };
}

/** The wallet that each row of a payout was paid to, or null. */
export async function payoutWallets({ id, people }: PayoutView): Promise<(string | null)[]> {
  const PAGE = 50; // the contract's own
  const pages = Array.from({ length: Math.ceil(people / PAGE) }, (_, i) =>
    view<(string | null)[]>("payout", "wallets", requireId(id), i * PAGE),
  );
  return (await Promise.all(pages)).flat();
}

/** The row of a payout that identity used, or null. */
export const payoutRowOf = (id: number, identity: string) => view<number | null>("payout", "row_of", requireId(id), requireHex(identity));

/** The Google identity linked to a wallet, if the link is current. */
export async function identityOfAddress(address: string): Promise<string | null> {
  const id = await view<Uint8Array | null>("login", "identity_of", address);
  return id && hex(id);
}

export type LinkView = { wallet: string; linked: number; expires: number };

/** The wallet link of identity, expired or not, or null. */
export async function linkOf(identity: string): Promise<LinkView | null> {
  const l = await view<{ wallet: string; linked: bigint; expires: bigint } | null>("login", "link_of", requireHex(identity));
  return l && { wallet: l.wallet, linked: Number(l.linked), expires: Number(l.expires) };
}

/** The wallet linked to identity, if the link is current. */
export async function addressOf(identity: string): Promise<string | null> {
  const l = await linkOf(identity);
  return l && seconds() < l.expires ? l.wallet : null;
}

export type BallotView = {
  id: number;
  org: string;
  question: string;
  options: string[];
  counts: number[];
  invites: number;
  root: string;
  creator: string;
  closes: number;
  open: boolean;
};

export async function readBallot(id: number): Promise<BallotView> {
  type Raw = Omit<BallotView, "root" | "creator" | "closes" | "open"> & { root: Uint8Array; creator: Uint8Array; closes: bigint };
  const b = await view<Raw>("org", "ballot", requireId(id));
  const closes = Number(b.closes);
  return { ...b, root: hex(b.root), creator: hex(b.creator), closes, open: seconds() < closes };
}

export const ballotCount = () => view<number>("org", "count");

/** The newest company votes, at most 20. */
export async function readBallots(): Promise<BallotView[]> {
  return Promise.all(newest(await ballotCount(), 20).map(readBallot));
}

/** Whether identity already voted in company vote id. */
export async function ballotVoted(id: number, identity: string): Promise<boolean> {
  return (await view("org", "vote_of", id, requireHex(identity))) !== null;
}

/** Whether someone already voted with invite number index. */
export async function inviteUsed(id: number, index: number): Promise<boolean> {
  return view("org", "invite_used", id, index);
}
