// Company votes (contracts/org). Each invite is an ed25519 key made in
// the organiser's browser. Only the Merkle root of the public keys goes on
// chain; the private key travels in the invite link, after the #.
import { ed25519 } from "@noble/curves/ed25519.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { b64url, concat, field, fromHex, toHex, unb64url } from "./encoding";
import { inTree, leafOf, treeOf } from "./merkle";

export const MIN_INVITES = 2;
export const MAX_INVITES = 1024;

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;
export const MAX_DURATION = 30 * 86400;

const bytes = (s: string) => new TextEncoder().encode(s).length;

/** The organiser text stored on chain. The domain is typed, not proven. */
export function organiserText(name: string, domain: string): string {
  return domain ? `${name.trim()} · ${domain}` : name.trim();
}

/** "https://Acme.com/about" -> "acme.com"; "" for an empty box; null if it is not a domain. */
export function cleanDomain(v: string): string | null {
  const d = v
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  if (!d) return "";
  return d.length <= 50 && /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(d) ? d : null;
}

/** What is wrong with a vote the organiser typed, or "" if nothing is. */
export function formError(v: { name: string; domain: string; question: string; options: string[]; invites: number }): string {
  const domain = cleanDomain(v.domain);
  if (!v.name.trim()) return "Enter the organiser's name.";
  if (domain === null) return "Enter a domain like acme.com, or leave it empty.";
  if (bytes(organiserText(v.name, domain)) > 60) return "The organiser and domain together are too long. Shorten the name.";
  if (!v.question.trim()) return "Enter a question.";
  if (bytes(v.question.trim()) > 200) return "The question is too long.";
  const opts = v.options.map((o) => o.trim());
  const empty = opts.findIndex((o) => !o);
  if (empty >= 0) return `Fill in option ${empty + 1}, or remove it.`;
  const long = opts.findIndex((o) => bytes(o) > 80);
  if (long >= 0) return `Option ${long + 1} is too long.`;
  if (new Set(opts.map((o) => o.toLowerCase())).size < opts.length) return "Two options are the same.";
  if (!Number.isInteger(v.invites) || v.invites < MIN_INVITES || v.invites > MAX_INVITES)
    return `Enter ${MIN_INVITES} to ${MAX_INVITES} voters.`;
  return "";
}

/** Seconds from now until closes (both ms), or null when a vote can't last that long. */
export function voteDuration(closes: number, now = Date.now()): number | null {
  const s = Math.floor((closes - now) / 1000);
  return s >= 60 && s <= MAX_DURATION ? s : null;
}

/** "2 d 4 h left" for a closing time, both in ms. */
export function timeLeft(closes: number, now: number): string {
  const m = Math.ceil((closes - now) / 60_000);
  if (m <= 0) return "Closed";
  if (m < 60) return `${m} min left`;
  if (m < 1440) return `${Math.floor(m / 60)} h ${m % 60} min left`;
  return `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h left`;
}

export type NewBallot = { org: string; question: string; options: string[]; root: string; invites: number; duration: number };
export type Invite = { ballot: number; index: number; sk: string; proof: string };

const fields = (parts: (string | number)[]) => concat(parts.map((p) => field(String(p))));

export function createAction(b: NewBallot): string {
  return `org:create:${toHex(sha256(fields([b.org, b.question, b.options.length, ...b.options, b.root, b.invites, b.duration])))}`;
}

export function orgVoteAction(ballot: number, option: number, index: number): string {
  return `org:vote:${ballot}:${option}:${index}`;
}

export function inviteMessage(chain: string, contract: string, ballot: number, index: number, identity: string): Uint8Array {
  return fields(["totient/org/invite", chain, contract, ballot, index, identity]);
}

/** The Merkle root of pubs and the proof (hex siblings, leaf first) of each. */
export const merkle = (pubs: Uint8Array[]) => treeOf(pubs.map((p) => leafOf(p)));

/** Whether pub is invite number index under root (the contract's rule). */
export const invited = (root: string, invites: number, index: number, pub: Uint8Array, proof: string) =>
  inTree(root, invites, index, leafOf(pub), proof);

/** Makes n invite keys. */
export function makeInvites(n: number): { root: string; keys: { sk: string; proof: string }[] } {
  const sks = Array.from({ length: n }, () => ed25519.utils.randomSecretKey());
  const { root, proofs } = merkle(sks.map((sk) => ed25519.getPublicKey(sk)));
  return { root, keys: sks.map((sk, i) => ({ sk: toHex(sk), proof: proofs[i] })) };
}

/** The part of an invite link after the #. */
export function inviteFragment(v: Invite): string {
  return `i=${v.ballot}.${v.index}.${b64url(fromHex(v.sk))}.${b64url(fromHex(v.proof))}`;
}

export function parseInvite(hash: string): Invite | null {
  const m = /^#?i=(\d{1,7})\.(\d{1,4})\.([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43,427})$/.exec(hash);
  if (!m) return null;
  try {
    const proof = toHex(unb64url(m[4]));
    return proof.length % 64 ? null : { ballot: Number(m[1]), index: Number(m[2]), sk: toHex(unb64url(m[3])), proof };
  } catch {
    return null;
  }
}
