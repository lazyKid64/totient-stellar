// The browser's session key. It is a non-extractable WebCrypto Ed25519 key
// kept in IndexedDB: page script can ask the browser to sign with it, but no
// script can read it out, so even injected code cannot copy it elsewhere.
// Only its public half leaves the browser (inside Google's nonce, and to the
// chain). Browsers without WebCrypto Ed25519 fall back to a key held in this
// tab's sessionStorage.
import { ed25519 } from "@noble/curves/ed25519.js";
import { nextSeq, send } from "./api";
import { NETWORK_ID, LINK_SUFFIX, CONTRACTS, type LoginContract, SESSION_SECONDS } from "./config";
import { actionMessage, b64url, fromHex, loginNonce, toHex } from "./encoding";

export type Pending = {
  sk?: string;
  pub: string;
  exp: number;
  state: string;
  /** Set when this sign-in is to link the wallet at this address. */
  link?: string;
};
export type Active = {
  /** Only for the sessionStorage fallback; absent for WebCrypto keys. */
  sk?: string;
  pub: string;
  exp: number;
  identity: string;
  hash: string;
  ledger: number;
  fee: number;
  /** The ID token used at sign-in. It is already public in the login
   *  transaction; kept in this tab for the inspector and the replay demo. */
  token?: string;
};

/** The last action this tab signed and sent, for the "reuse it" demo. */
export type LastAction = { contract: string; fn: string; args: string[]; action: string; seq: number; sig: string };

// sessionStorage keys.
const PENDING = "totient.pending";
const ACTIVE = "totient.session";
const LAST = "totient.last";

const now = () => Math.floor(Date.now() / 1000);

function read<T>(k: string): T | null {
  try {
    const v = sessionStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

export function saveLast(a: LastAction) {
  sessionStorage.setItem(`${LAST}.${a.fn}`, JSON.stringify(a));
}

/** The last action this tab sent through function fn (e.g. "Vote"). */
export function loadLast(fn: string): LastAction | null {
  return read<LastAction>(`${LAST}.${fn}`);
}

// IndexedDB store of non-extractable keys: pub (hex) -> { key, exp }.
const DB = "totient-keys";
const STORE = "keys";

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function store<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await idb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = f(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

type Stored = { key: CryptoKey; exp: number };

/** Drops keys whose sessions have ended. */
async function pruneKeys() {
  const t = now();
  await store("readwrite", (s) => {
    const c = s.openCursor();
    c.onsuccess = () => {
      const cur = c.result;
      if (!cur) return;
      if ((cur.value as Stored).exp <= t) cur.delete();
      cur.continue();
    };
  });
}

/** A non-extractable Ed25519 key pair, or null if the browser lacks one. */
async function webCryptoKey(): Promise<CryptoKeyPair | null> {
  try {
    const k = (await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"])) as CryptoKeyPair;
    return k.privateKey.extractable ? null : k;
  } catch {
    return null;
  }
}

export type NewKey = { sk?: string; pub: string; exp: number };

/** Makes a session key that is good until exp. */
export async function newKey(): Promise<NewKey> {
  const exp = now() + SESSION_SECONDS;
  const kp = await webCryptoKey();
  if (kp) {
    const pub = toHex(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)));
    await pruneKeys().catch(() => undefined);
    await store("readwrite", (s) => s.put({ key: kp.privateKey, exp } satisfies Stored, pub));
    return { pub, exp };
  }
  const sk = ed25519.utils.randomSecretKey();
  return { sk: toHex(sk), pub: toHex(ed25519.getPublicKey(sk)), exp };
}

export const newState = () => b64url(crypto.getRandomValues(new Uint8Array(16)));

/** Makes a session key for a sign-in that is about to start. */
export async function newPending(link?: string): Promise<Pending> {
  const p: Pending = { ...(await newKey()), state: newState(), link };
  sessionStorage.setItem(PENDING, JSON.stringify(p));
  return p;
}

/** How this session's key is held, for display. */
export function keyKind(a: { sk?: string }): string {
  return a.sk ? "in this tab (browser lacks WebCrypto Ed25519)" : "non-extractable WebCrypto key";
}

/** Reads and forgets the sign-in that was started in this tab. */
export function takePending(): Pending | null {
  const p = read<Pending>(PENDING);
  sessionStorage.removeItem(PENDING);
  return p;
}

/** The nonce Google must put in the token for this sign-in. */
export function nonceFor(p: Pending): string {
  // A wallet-link sign-in binds the wallet into the nonce's contract field.
  const contract = p.link ? CONTRACTS.login + LINK_SUFFIX + p.link : CONTRACTS.login;
  return loginNonce(NETWORK_ID, contract, fromHex(p.pub), p.exp);
}

/** Fired on window whenever the session starts or ends. */
export const SESSION_EVENT = "totient:session";

function notifySession() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EVENT));
}

export function saveActive(a: Active) {
  sessionStorage.setItem(ACTIVE, JSON.stringify(a));
  notifySession();
}

/** The session of this tab, or null once it has expired. */
export function loadActive(): Active | null {
  const a = read<Active>(ACTIVE);
  if (a && a.exp > now()) return a;
  sessionStorage.removeItem(ACTIVE);
  return null;
}

/** Deletes a session key from this browser. */
export function forgetKey(k: { sk?: string; pub: string } | null) {
  if (k && !k.sk) void store("readwrite", (s) => s.delete(k.pub)).catch(() => undefined);
}

/** Forgets the session and its key in this browser. */
export function signOut() {
  forgetKey(read<Active>(ACTIVE));
  sessionStorage.removeItem(ACTIVE);
  for (const fn of ["Vote", "Sign"]) sessionStorage.removeItem(`${LAST}.${fn}`);
  sessionStorage.removeItem(PENDING);
  notifySession();
}

/** Signs an action for authorize, as called from callerContract ("" = direct). */
export async function signAction(
  a: { sk?: string; pub: string },
  callerContract: string,
  action: string,
  seq: number,
  login: LoginContract = "login",
): Promise<string> {
  const msg = actionMessage(NETWORK_ID, CONTRACTS[login], callerContract, action, seq);
  if (a.sk) return toHex(ed25519.sign(msg, fromHex(a.sk)));
  const stored = await store<Stored>("readonly", (s) => s.get(a.pub) as IDBRequest<Stored>);
  if (!stored) throw new Error("This session's key is gone from this browser. Please sign in again.");
  return toHex(new Uint8Array(await crypto.subtle.sign("Ed25519", stored.key, msg as BufferSource)));
}

/** Signs an action with the session's next sequence number, read from the
 *  chain. Returns the signed fields every relayed request carries. */
export async function signNext(
  a: { sk?: string; pub: string },
  callerContract: string,
  action: string,
  gone?: string,
  login: LoginContract = "login",
) {
  const seq = await nextSeq(a.pub, gone, login);
  return { sessionPub: a.pub, seq, sig: await signAction(a, callerContract, action, seq, login) };
}

/** Ends the session on chain (logout). Throws why the chain or relayer
 *  refused. Call signOut afterwards to forget the session here. */
export async function logoutOnChain(a: Active): Promise<void> {
  const signed = await signNext(a, "", "totient:logout", "This session is no longer on chain.");
  await send("/api/logout", signed, "The relayer did not end the session.");
}
