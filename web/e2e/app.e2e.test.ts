// End-to-end: the real web server and relayer against real contracts on
// Stellar testnet. Run it with tools/e2e.sh, which deploys and starts both.
import { createPrivateKey, createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { ed25519 } from "@noble/curves/ed25519.js";
import { Keypair, rpc, TransactionBuilder } from "@stellar/stellar-sdk";
import { SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { CLIENT_ID, CONTRACTS, LINK_SUFFIX, NETWORK_ID, PASSPHRASE } from "@/lib/config";
import {
  actionMessage,
  cancelGiftAction,
  claimAction,
  claimMessage,
  fromHex,
  giftAction,
  identityOf,
  loginNonce,
  MINT_BADGE,
  sendAccountAction,
  toHex,
  transferAccountAction,
  voteAction,
} from "@/lib/encoding";
import { claimDropAction } from "@/lib/drop";
import { signAction } from "@/lib/guestbook";
import { createAction, inviteMessage, makeInvites, orgVoteAction } from "@/lib/org";
import { checkLogin } from "@/lib/txcheck";
import { STROOPS } from "@/lib/xlm";

const WEB = process.env.E2E_WEB!;
const GOOGLE = createPrivateKey(readFileSync(process.env.E2E_KEY!));
const JWK = { ...createPublicKey(GOOGLE).export({ format: "jwk" }), kid: "e2e-key", alg: "RS256", use: "sig" };
const friendbot = (address: string) => fetch(`https://friendbot.stellar.org/?addr=${address}`);

type Reply = { status: number; ok: boolean; error?: string; hash: string; fee: number } & Record<string, unknown>;

async function api(path: string, body?: object): Promise<Reply> {
  const r = await fetch(`${WEB}/api/${path}`, {
    method: body ? "POST" : "GET",
    // A new visitor each time, so the limit per address is not what is tested.
    headers: {
      "content-type": "application/json",
      "x-real-ip": `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
    },
    body: body && JSON.stringify(body),
  });
  const reply = { status: r.status, ...(await r.json()) } as Reply;
  if (reply.fee) console.log(`${path} ${(body as { mode?: string })?.mode ?? ""}: ${reply.fee} stroops, ${reply.hash}`);
  return reply;
}

/** A browser signed in with one Google account. */
class Visitor {
  readonly key = ed25519.utils.randomSecretKey();
  readonly pub = toHex(ed25519.getPublicKey(this.key));
  readonly ends = Math.floor(Date.now() / 1000) + 1200;
  readonly identity: string;
  token = "";
  seq = 0;

  constructor(readonly sub: string) {
    this.identity = identityOf("https://accounts.google.com", CLIENT_ID, sub);
  }

  /** What Google would return for this session key. */
  async tokenFor(contract: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const nonce = loginNonce(NETWORK_ID, contract, fromHex(this.pub), this.ends);
    return new SignJWT({ iss: "https://accounts.google.com", aud: CLIENT_ID, sub: this.sub, iat: now - 10, exp: now + 3000, nonce })
      .setProtectedHeader({ alg: "RS256", kid: JWK.kid, typ: "JWT" })
      .sign(GOOGLE);
  }

  async signIn(): Promise<Reply> {
    this.token = await this.tokenFor(CONTRACTS.login);
    return this.replay();
  }

  replay(): Promise<Reply> {
    return api("login", { token: this.token, sessionPub: this.pub, sessionExpiry: this.ends });
  }

  signed(caller: string, action: string) {
    const sig = toHex(ed25519.sign(actionMessage(NETWORK_ID, CONTRACTS.login, caller, action, this.seq), this.key));
    return { sessionPub: this.pub, seq: this.seq, sig };
  }

  /** Signs an action for a contract, sends it and expects it to go through. */
  async act(path: string, caller: string, action: string, body: object): Promise<Reply> {
    const reply = await api(path, { ...body, ...this.signed(caller, action) });
    expect(reply.error).toBeUndefined();
    this.seq++;
    return reply;
  }
}

/** A call the visitor's own wallet signs and pays for. */
async function walletCall(wallet: Keypair, contract: string, fn: string, args: (string | number)[]): Promise<Reply> {
  const built = await api("wallet", { step: "build", contract, fn, args, address: wallet.publicKey() });
  expect(built.error).toBeUndefined();
  const tx = TransactionBuilder.fromXDR(built.xdr as string, PASSPHRASE);
  tx.sign(wallet);
  return api("wallet", { step: "submit", xdr: tx.toXDR() });
}

const rpcServer = new rpc.Server("https://soroban-testnet.stellar.org");
const xlmOf = async (k: Keypair) => BigInt((await rpcServer.getAccountEntry(k.publicKey())).balance.toString());
const balance = async (identity: string) => (await api(`account?id=${identity}`)).balance;
const alice = new Visitor(`1${Date.now()}`);
const bob = new Visitor(`2${Date.now()}`);
const wallet = Keypair.random();

beforeAll(async () => {
  createServer((_, res) => res.setHeader("content-type", "application/json").end(JSON.stringify({ keys: [JWK] })))
    .listen(3199, "127.0.0.1")
    .unref();
  for (let i = 0; i < 60; i++) {
    if (await fetch(WEB).catch(() => null)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const relayer = Keypair.fromSecret(process.env.RELAYER_SECRET!);
  await Promise.all([friendbot(relayer.publicKey()), friendbot(wallet.publicKey())]);
});

describe("the web app on Stellar testnet", () => {
  it("signs in, once per token", async () => {
    const reply = await alice.signIn();
    expect(reply.error).toBeUndefined();
    expect(reply.identity).toBe(alice.identity);
    expect((await api(`session?pub=${alice.pub}`)).session).toMatchObject({ identity: alice.identity, nextSeq: 0 });
    expect((await alice.replay()).status).toBe(409);
    const broken = { kind: "replay", token: alice.token, sessionPub: alice.pub, sessionExpiry: alice.ends };
    expect(await api("break", broken)).toMatchObject({ refused: true });

    // The same checks the /check page runs on the public transaction.
    const tx = await api(`tx?hash=${reply.hash}`);
    const { modulus } = (await api(`modulus?kid=${JWK.kid}`)) as unknown as { modulus: string };
    const verdict = await checkLogin({
      hashHex: reply.hash,
      xdr: tx.xdr as string,
      identity: tx.returned as string,
      chainModulusHex: modulus,
      googleModulusHex: modulus,
      closedAt: tx.closedAt as number,
    });
    expect(verdict).toMatchObject({ hashMatches: true, signatureValid: true, googleMatch: "match" });
    expect(verdict.checks.filter((c) => !c.ok)).toEqual([]);
  });

  it("votes once and signs the guestbook", async () => {
    const vote = { pollId: 1, option: 0 };
    const used = { ...vote, ...alice.signed(CONTRACTS.poll, voteAction(1, 0)) };
    await alice.act("vote", CONTRACTS.poll, voteAction(1, 0), vote);
    expect((await api("vote", { ...vote, ...alice.signed(CONTRACTS.poll, voteAction(1, 0)) })).error).toMatch(/already voted/);
    expect(await api("break", { kind: "reuse", ...used })).toMatchObject({ refused: true });
    await alice.act("guestbook", CONTRACTS.guestbook, signAction("hello, Stellar"), { message: "hello, Stellar" });
    const cross = { kind: "cross", message: "hi", ...alice.signed(CONTRACTS.poll, signAction("hi")) };
    expect(await api("break", cross)).toMatchObject({ refused: true });
    const { proof } = (await api(`verify?q=${alice.identity}`)) as unknown as { proof: { votes: unknown[]; guestbook: string } };
    expect(proof.votes).toHaveLength(1);
    expect(proof.guestbook).toBe("hello, Stellar");
  });

  it("holds, sends and transfers XLM", async () => {
    expect((await walletCall(wallet, "account", "deposit", [alice.identity, 20 * STROOPS])).error).toBeUndefined();
    expect(await balance(alice.identity)).toBe(20 * STROOPS);
    const to = wallet.publicKey();
    await alice.act("account", CONTRACTS.account, sendAccountAction(to, STROOPS), { mode: "send", to, amount: STROOPS });

    const body = { mode: "transfer", to: bob.identity, amount: 2 * STROOPS };
    const action = transferAccountAction(bob.identity, 2 * STROOPS);
    const stranger = await api("account", { ...body, ...alice.signed(CONTRACTS.account, action) });
    expect(stranger.error).toMatch(/ever signed in/);
    expect((await bob.signIn()).error).toBeUndefined();
    await alice.act("account", CONTRACTS.account, action, body);
    expect(await balance(alice.identity)).toBe(17 * STROOPS);
    expect(await balance(bob.identity)).toBe(2 * STROOPS);
  });

  it("gives XLM by link, and takes an unclaimed gift back", async () => {
    const [claimed, unclaimed] = [ed25519.utils.randomSecretKey(), ed25519.utils.randomSecretKey()];
    const pubs = [claimed, unclaimed].map((k) => toHex(ed25519.getPublicKey(k)));
    for (const link of pubs) {
      const gift = { mode: "gift", link, amount: 3 * STROOPS, ttl: 3600 };
      await alice.act("claim", CONTRACTS.account, giftAction(link, gift.amount, gift.ttl), gift);
    }
    const linkSig = toHex(ed25519.sign(claimMessage(NETWORK_ID, CONTRACTS.account, pubs[0], bob.identity), claimed));
    await bob.act("claim", CONTRACTS.account, claimAction(pubs[0]), { mode: "claim", link: pubs[0], linkSig });
    await alice.act("claim", CONTRACTS.account, cancelGiftAction(pubs[1]), { mode: "ungift", link: pubs[1] });
    expect(await balance(bob.identity)).toBe(5 * STROOPS);
    expect(await balance(alice.identity)).toBe(14 * STROOPS);
    const { rows } = (await api(`account/history?id=${alice.identity}`)) as unknown as { rows: { kind: string }[] };
    expect(rows.map((r) => r.kind).sort()).toEqual(["deposit", "gift-made", "gift-made", "gift-returned", "paid", "send"]);
  });

  it("pays a crowd from one link, one share per Google account", async () => {
    const before = await balance(bob.identity);
    const made = await walletCall(wallet, "drop", "create", ["Meetup", 2 * STROOPS, 2, 3600]);
    const id = made.made as number;
    expect(id).toBe(1);
    expect(made.sponsored).toBe(true);
    const claim = () => bob.signed(CONTRACTS.drop, claimDropAction(id));
    await bob.act("drop", CONTRACTS.drop, claimDropAction(id), { id });
    expect(await balance(bob.identity)).toBe((before as number) + 2 * STROOPS);
    expect((await api("drop", { id, ...claim() })).error).toMatch(/already has its share/);
    // Another browser with the same Google account is the same person.
    const direct = new Visitor(bob.sub);
    expect((await direct.signIn()).error).toBeUndefined();
    expect((await api("drop", { id, ...direct.signed(CONTRACTS.drop, claimDropAction(id)) })).error).toMatch(/already has its share/);
    expect(await api(`drop?id=${id}&who=${bob.identity}`)).toMatchObject({ got: true, drop: { claimed: 1, people: 2, status: "open" } });
    const early = await api("wallet", { step: "build", contract: "drop", fn: "refund", args: [id], address: wallet.publicKey() });
    expect(early.error).toMatch(/still open/);
  });

  it("gives each Google account one badge", async () => {
    await bob.act("badge", CONTRACTS.badge, MINT_BADGE, {});
    expect((await api("badge", bob.signed(CONTRACTS.badge, MINT_BADGE))).error).toMatch(/already has its badge/);
    expect(await api(`badge?id=${bob.identity}`)).toMatchObject({ count: 1, badge: { number: 1 } });
  });

  it("pays the fee of a transaction that a wallet signed", async () => {
    const before = await xlmOf(wallet);
    const r = await walletCall(wallet, "account", "deposit", [bob.identity, STROOPS]);
    expect(r).toMatchObject({ ok: true, sponsored: true });
    expect(before - (await xlmOf(wallet))).toBe(BigInt(STROOPS));
  });

  it("runs a company vote by invite", async () => {
    const { root, keys } = makeInvites(3);
    const ballot = { org: "Acme", question: "Move the office?", options: ["Yes", "No"], root, invites: 3, duration: 600 };
    const { id } = (await alice.act("org", CONTRACTS.org, createAction(ballot), { mode: "create", ...ballot })) as unknown as {
      id: number;
    };
    const key = fromHex(keys[1].sk);
    const invite = {
      index: 1,
      invitePub: toHex(ed25519.getPublicKey(key)),
      proof: keys[1].proof,
      inviteSig: toHex(ed25519.sign(inviteMessage(NETWORK_ID, CONTRACTS.org, id, 1, bob.identity), key)),
    };
    await bob.act("org", CONTRACTS.org, orgVoteAction(id, 1, 1), { mode: "vote", id, option: 1, ...invite });
    expect(await api(`org?id=${id}&index=1`)).toMatchObject({ used: true, ballot: { counts: [0, 1] } });
  });

  it("links a wallet, which can then withdraw, and signs out", async () => {
    const linked = new Visitor(alice.sub);
    const token = await linked.tokenFor(CONTRACTS.login + LINK_SUFFIX + wallet.publicKey());
    expect((await walletCall(wallet, "login", "link_wallet", [token, linked.pub, linked.ends])).error).toBeUndefined();
    expect((await walletCall(wallet, "account", "withdraw", [wallet.publicKey(), 14 * STROOPS])).error).toBeUndefined();
    expect(await balance(alice.identity)).toBe(0);
    await alice.act("logout", "", "totient:logout", {});
    const late = await api("vote", { pollId: 1, option: 0, ...alice.signed(CONTRACTS.poll, voteAction(1, 0)) });
    expect(late.status).toBe(401);
  });

  it("records an attack and its refusal", async () => {
    const reply = await api("lab", { id: 4 });
    expect(reply.error).toBeUndefined();
    expect(reply.result).toMatch(/^refused: the signature is not 256 bytes/);
  });
});
