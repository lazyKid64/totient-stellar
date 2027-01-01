// List payouts (contracts/payout): a crowd drop where each person gets their
// own amount, from a list in the format of the Stellar Disbursement Platform
// (SDP). Each row gets an ed25519 key made in the sender's browser. Only the
// Merkle root of the keys and amounts goes on chain; a row's private key
// travels in its link, after the #. Emails and phone numbers never leave the
// sender's browser.
import { ed25519 } from "@noble/curves/ed25519.js";
import { b64url, concat, field, fromHex, toHex, unb64url } from "./encoding";
import { inTree, leafOf, treeOf } from "./merkle";
import { type Coin, parseXlm, STROOPS } from "./xlm";

// The contract's own limits, in stroops.
export const MIN_AMOUNT = STROOPS / 100;
export const MAX_TOTAL = 1000 * STROOPS;
export const MAX_ROWS = 1000;

export type PayoutView = {
  id: number;
  coin: Coin;
  title: string;
  sender: string;
  root: string;
  people: number;
  claimed: number;
  total: number;
  paid: number;
  ends: number;
  status: "open" | "ended" | "returned";
};

/** How SDP reaches a person. A file uses one of the two. */
export type Contact = "email" | "phone";
/** A row of an SDP file. `id` is the sender's own name for the person. */
export type Row = { contact: string; id: string; amount: number; paymentID: string };
export type List = { contact: Contact; rows: Row[] };

/** Splits CSV text into records: commas, quotes, and either line ending. */
export function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let quoted = false;
  const endRecord = () => {
    record.push(cell);
    if (record.length > 1 || record[0].trim()) records.push(record);
    record = [];
    cell = "";
  };
  const s = text.replace(/^\uFEFF+/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') cell += s[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === ",") {
      record.push(cell);
      cell = "";
    } else if (c === "\n") endRecord();
    else if (c !== "\r" || s[i + 1] !== "\n") cell += c;
  }
  if (quoted) throw new Error("A quote in the file is never closed.");
  if (cell || record.length) endRecord();
  return records;
}

const toCsv = (records: string[][]) =>
  records.map((r) => r.map((v) => (/[",\r\n]|^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(",") + "\n").join("");

/** An amount in stroops as SDP writes it: "12.5". */
const plain = (stroops: number) => `${Math.floor(stroops / STROOPS)}.${String(stroops % STROOPS).padStart(7, "0")}`.replace(/\.?0+$/, "");

// SDP's own rules for the two kinds of contact.
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const PHONE = /^\+[1-9]\d{9,14}$/;

/** Column positions by name. SDP matches names exactly and allows no repeats. */
function columnsOf(header: string[]): (name: string) => number {
  const names = header.map((h) => h.trim());
  for (const name of ["email", "phone", "id", "amount", "paymentID", "link"])
    if (names.indexOf(name) !== names.lastIndexOf(name)) throw new Error(`The column "${name}" appears twice.`);
  return (name) => names.indexOf(name);
}

/** Reads an SDP disbursement file, and throws the first thing wrong with it.
 *  Columns that a payout does not need, such as SDP's verification, are never
 *  read. */
export function parseList(text: string): List {
  const [header, ...records] = parseCsv(text);
  if (!header) throw new Error("The file is empty.");
  const at = columnsOf(header);
  if (at("email") >= 0 === at("phone") >= 0) throw new Error('The file needs an "email" or a "phone" column, and not both.');
  const contact: Contact = at("email") >= 0 ? "email" : "phone";
  for (const name of ["id", "amount"]) if (at(name) < 0) throw new Error(`The file has no "${name}" column.`);
  if (!records.length) throw new Error("The file has no people in it.");
  if (records.length > MAX_ROWS) throw new Error(`One payout is for at most ${MAX_ROWS.toLocaleString("en")} people.`);

  const seen = new Map<string, number>();
  const rows = records.map((r, i): Row => {
    const line = i + 2;
    if (r.length !== header.length) throw new Error(`Line ${line} has ${r.length} columns, and the header has ${header.length}.`);
    const cell = (name: string) => r[at(name)]?.trim() ?? "";
    const who = cell(contact).toLowerCase();
    if (!(contact === "email" ? EMAIL : PHONE).test(who))
      throw new Error(contact === "email" ? `Line ${line} has no valid email.` : `Line ${line} needs a phone number like +14155550123.`);
    if (seen.has(who)) throw new Error(`Line ${line} repeats the ${contact} of line ${seen.get(who)}.`);
    seen.set(who, line);
    const id = cell("id");
    if (!id || [...id].length > 64) throw new Error(`Line ${line} needs an id of 1 to 64 characters.`);
    const amount = parseXlm(cell("amount").replace(/^\./, "0.")); // SDP takes ".1" too
    if (!amount || amount < MIN_AMOUNT) throw new Error(`Line ${line} needs an amount of 0.01 or more, with at most 7 decimals.`);
    const paymentID = at("paymentID") < 0 ? "" : cell("paymentID");
    if ([...paymentID].length > 64) throw new Error(`Line ${line} has a paymentID longer than 64 characters.`);
    return { contact: who, id, amount, paymentID };
  });
  if (totalOf(rows) > MAX_TOTAL) throw new Error("One payout can hold at most 1,000 in total.");
  return { contact, rows };
}

export const totalOf = (rows: Row[]) => rows.reduce((n, r) => n + r.amount, 0);

/** What a row's link holds. */
export type Slip = { payout: number; index: number; sk: string; amount: number; proof: string };

/** An amount as the contract hashes it: an i128, big-endian. */
function i128(n: number): Uint8Array {
  const out = new Uint8Array(16);
  new DataView(out.buffer).setBigUint64(8, BigInt(n), false);
  return out;
}

export const slipLeaf = (pub: Uint8Array, amount: number) => leafOf(pub, i128(amount));

/** Whether a slip is on the payout's list (the contract's rule). */
export const listed = (root: string, people: number, index: number, pub: Uint8Array, amount: number, proof: string) =>
  inTree(root, people, index, slipLeaf(pub, amount), proof);

/** Makes one key per row. */
export function makeSlips(rows: Row[]): { root: string; slips: Omit<Slip, "payout">[] } {
  const sks = rows.map(() => ed25519.utils.randomSecretKey());
  const { root, proofs } = treeOf(rows.map((r, i) => slipLeaf(ed25519.getPublicKey(sks[i]), r.amount)));
  return { root, slips: rows.map(({ amount }, index) => ({ index, sk: toHex(sks[index]), amount, proof: proofs[index] })) };
}

/** What a session signs to claim a row. */
export const claimSlipAction = (payout: number, index: number) => `payout:claim:${payout}:${index}`;

/** What a link's key signs, so nobody who sees the claim can take it. */
export function slipMessage(chain: string, contract: string, payout: number, index: number, identity: string): Uint8Array {
  return concat(["totient/payout/slip", chain, contract, payout, index, identity].map((p) => field(String(p))));
}

/** The part of a link after the #. */
export const slipFragment = (s: Slip) => `p=${s.payout}.${s.index}.${s.amount}.${b64url(fromHex(s.sk))}.${b64url(fromHex(s.proof))}`;

export function parseSlip(hash: string): Slip | null {
  const m = /^#?p=([1-9]\d{0,8})\.(\d{1,3})\.([1-9]\d{0,10})\.([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{0,427})$/.exec(hash);
  if (!m) return null;
  try {
    const [sk, proof] = [toHex(unb64url(m[4])), toHex(unb64url(m[5]))];
    return proof.length % 64 ? null : { payout: Number(m[1]), index: Number(m[2]), amount: Number(m[3]), sk, proof };
  } catch {
    return null;
  }
}

/** A list with the link of each row: the sender's own record of a payout. */
export type Linked = List & { payout: number; links: string[] };

const headerOf = ({ contact, rows }: List) => [contact, "id", "amount", ...(rows.some((r) => r.paymentID) ? ["paymentID"] : [])];
const cellsOf = (r: Row, header: string[]) => [r.contact, r.id, plain(r.amount), ...(header.includes("paymentID") ? [r.paymentID] : [])];

/** The links file: the list again, with one more column. */
export function linksCsv(l: Linked): string {
  const header = headerOf(l);
  return toCsv([[...header, "link"], ...l.rows.map((r, i) => [...cellsOf(r, header), l.links[i]])]);
}

/** Reads a links file back. Null if the file has no links, so it is a new list. */
export function parseLinked(text: string): Linked | null {
  const [header, ...records] = parseCsv(text);
  const at = header ? columnsOf(header)("link") : -1;
  if (at < 0) return null;
  const list = parseList(text);
  const links = records.map((r) => r[at].trim());
  const slips = links.map((link) => parseSlip(link.slice(link.indexOf("#"))));
  const payout = slips[0]?.payout;
  if (!payout || slips.some((s, i) => s?.payout !== payout || s.index !== i || s.amount !== list.rows[i].amount))
    throw new Error("This links file was changed. Use the file as it was downloaded.");
  return { ...list, payout, links };
}

/** An SDP disbursement file for everyone who has claimed, with the wallet each
 *  one proved with their Google account. It fits SDP's "email (or phone) and
 *  wallet address" disbursements, which need no registration. */
export function sdpCsv(l: List, wallets: (string | null)[]): string {
  const header = headerOf(l);
  const paid = l.rows.flatMap((r, i) => (wallets[i] ? [[...cellsOf(r, header), wallets[i]]] : []));
  return toCsv([[...header, "walletAddress"], ...paid]);
}

/** Opens the sender's own mail or WhatsApp with the message for one person. */
export function inviteHref(contact: Contact, to: string, title: string, amount: string, link: string): string {
  const text = `You have ${amount} waiting from "${title}". Sign in with any Google account to get it. This link is only for you: ${link}`;
  return contact === "phone"
    ? `https://wa.me/${to.slice(1)}?text=${encodeURIComponent(text)}`
    : `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`;
}
