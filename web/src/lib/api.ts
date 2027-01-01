// Calls from the browser to the app's own /api routes. Each one answers
// { ok: true, ... } or { ok: false, error }.
import type { LoginContract } from "./config";
import { fmtXlm } from "./xlm";

type Failure = { ok: false; error?: string };
export type Reply<T> = ({ ok: true } & T) | Failure;

/** Reads a route, or null when the server can't be reached. */
export async function read<T>(url: string): Promise<Reply<T> | null> {
  return fetch(url)
    .then((r) => r.json() as Promise<Reply<T>>)
    .catch(() => null);
}

/** Posts JSON to a route. Rejects when the server can't be reached. */
export async function post<T>(url: string, body: object): Promise<Reply<T>> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

/** Like post, but a refusal throws its reason, or `fallback` without one. */
export async function send<T>(url: string, body: object, fallback: string): Promise<T> {
  const r = await post<T>(url, body);
  if (!r?.ok) throw new Error(r?.error ?? fallback);
  return r;
}

/** What every relayed transaction answers with. `fee` is in stroops, and the
 *  relayer paid it. */
export type Receipt = { hash: string; ledger: number; fee: number };

/** "in ledger 1,234 for a fee of 0.05 XLM", for a result message. */
export const where = (r: Receipt) => `in ledger ${r.ledger.toLocaleString()} for a fee of ${fmtXlm(r.fee)}`;

export const SESSION_GONE = "Your session is not on chain any more. Sign in again.";

/** The sequence number a session's next signature must use. */
export async function nextSeq(pub: string, gone = SESSION_GONE, login: LoginContract = "login"): Promise<number> {
  const r = (await fetch(`/api/session?pub=${pub}${login === "privateLogin" ? "&private=1" : ""}`).then((x) => x.json())) as Reply<{
    session: { nextSeq: number } | null;
  }>;
  if (!r?.ok || !r.session) throw new Error(gone);
  return r.session.nextSeq;
}
