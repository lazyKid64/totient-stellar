// The arguments of every contract function the app calls, and how each one is
// written as a Stellar contract value (ScVal).
import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { CONTRACTS, type ContractName } from "./config";
import { fromHex } from "./encoding";
import type { NewBallot } from "./org";

export type InviteArg = { index: number; key: string; proof: string; sig: string };
export type SlipArg = InviteArg & { amount: number };
export type Arg = string | number | NewBallot | InviteArg | SlipArg;
export type Call = { contract: ContractName; fn: string; args: Arg[] };

const bytes = (b: Uint8Array) => nativeToScVal(Buffer.from(b));
const hex = (h: string) => bytes(fromHex(h));
const address = (a: string) => Address.fromString(a).toScVal();
const text = (s: string) => nativeToScVal(s, { type: "string" });
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const i128 = (n: number) => nativeToScVal(BigInt(n), { type: "i128" });
const u64 = (n: number) => nativeToScVal(BigInt(n), { type: "u64" });

/** A struct: a map from field names, which the host wants in sorted order. */
function struct(fields: Record<string, xdr.ScVal>): xdr.ScVal {
  const keys = Object.keys(fields).sort();
  return xdr.ScVal.scvMap(keys.map((k) => new xdr.ScMapEntry({ key: nativeToScVal(k, { type: "symbol" }), val: fields[k] })));
}

const invite = (i: InviteArg) => ({
  index: u32(i.index),
  key: hex(i.key),
  proof: xdr.ScVal.scvVec((i.proof.match(/.{64}/g) ?? []).map(hex)),
  sig: hex(i.sig),
});

const TYPES = {
  /** Bytes given as lowercase hex: keys, signatures, hashes. */
  hex: (v: Arg) => hex(v as string),
  /** Bytes given as plain text, such as a token. */
  ascii: (v: Arg) => bytes(new TextEncoder().encode(v as string)),
  text: (v: Arg) => text(v as string),
  u32: (v: Arg) => u32(Number(v)),
  u64: (v: Arg) => u64(Number(v)),
  i128: (v: Arg) => i128(v as number),
  address: (v: Arg) => address(v as string),
  /** Who made a gift: an account (hex identity) or a wallet (G... address). */
  sender: (v: Arg) => {
    const wallet = (v as string).startsWith("G");
    const name = nativeToScVal(wallet ? "Wallet" : "Account", { type: "symbol" });
    return xdr.ScVal.scvVec([name, wallet ? address(v as string) : hex(v as string)]);
  },
  ballot: (v: Arg) => {
    const b = v as NewBallot;
    return struct({
      org: text(b.org),
      question: text(b.question),
      options: xdr.ScVal.scvVec(b.options.map(text)),
      root: hex(b.root),
      invites: u32(b.invites),
      duration: u64(b.duration),
    });
  },
  invite: (v: Arg) => struct(invite(v as InviteArg)),
  /** A row of a list payout: an invite with an amount. */
  slip: (v: Arg) => struct({ ...invite(v as SlipArg), amount: i128((v as SlipArg).amount) }),
} satisfies Record<string, (v: Arg) => xdr.ScVal>;

type Type = keyof typeof TYPES;
/** What a session signs with: its key, the sequence number and the signature. */
const SIGNED: Type[] = ["hex", "u64", "hex"];

const POLL: Record<string, Type[]> = {
  vote: ["u32", "u32", ...SIGNED],
  vote_with_wallet: ["address", "u32", "u32"],
  poll: ["u32"],
  vote_of: ["u32", "hex"],
  count: [],
};

/** Argument types by contract and function. */
const FUNCTIONS: Partial<Record<ContractName, Record<string, Type[]>>> = {
  login: {
    login: ["ascii", "hex", "u64"],
    logout: SIGNED,
    link_wallet: ["address", "ascii", "hex", "u64"],
    session: ["hex"],
    profile: ["hex"],
    link_of: ["hex"],
    identity_of: ["address"],
    logins: [],
  },
  keys: { info: [], lookup: ["text"], status: ["text"] },
  poll: POLL,
  privateLogin: {
    login: ["text", "hex", "hex", "u64", "hex"],
    logout: SIGNED,
    session: ["hex"],
    logins: [],
  },
  privatePoll: POLL,
  guestbook: {
    sign: ["text", ...SIGNED],
    sign_with_wallet: ["address", "text"],
    entry: ["hex"],
    count: [],
    list: ["u32"],
  },
  org: {
    create: ["ballot", ...SIGNED],
    vote: ["u32", "u32", "invite", ...SIGNED],
    ballot: ["u32"],
    vote_of: ["u32", "hex"],
    invite_used: ["u32", "u32"],
    count: [],
  },
  account: {
    deposit: ["address", "hex", "i128"],
    send: ["address", "i128", ...SIGNED],
    transfer: ["hex", "i128", ...SIGNED],
    withdraw: ["address", "address", "i128"],
    balance: ["hex"],
    session_spent: ["hex"],
    stats: [],
    limits: [],
    gift_from_wallet: ["address", "hex", "i128", "u64"],
    gift_from_account: ["hex", "i128", "u64", ...SIGNED],
    claim_gift: ["hex", "hex", ...SIGNED],
    return_to_wallet: ["hex"],
    return_to_account: ["hex", ...SIGNED],
    gift: ["hex"],
    gifts_of: ["sender"],
  },
  badge: { mint: SIGNED, badge_of: ["hex"], is_holder: ["address"], count: [] },
  drop: {
    create: ["address", "text", "i128", "u32", "u64"],
    claim: ["u32", ...SIGNED],
    refund: ["u32"],
    drop: ["u32"],
    has_claimed: ["u32", "hex"],
    count: [],
  },
  factory: {
    create_drop: ["address", "address", "text", "i128", "u32", "u64"],
    claim_drop: ["u32", ...SIGNED],
    refund_drop: ["u32"],
    drop: ["u32"],
    has_claimed: ["u32", "hex"],
    drops: [],
    wallet_of: ["hex"],
    make_wallet: ["hex"],
  },
  payout: {
    create: ["address", "address", "text", "hex", "u32", "i128", "u64"],
    claim: ["u32", "slip", ...SIGNED],
    refund: ["u32"],
    payout: ["u32"],
    row_of: ["u32", "hex"],
    wallets: ["u32", "u32"],
    count: [],
  },
  xlm: { balance: ["address"] },
  usdc: { balance: ["address"] },
  lab: { try_attack: ["u32"], report: [] },
};

/** A call's contract address and encoded arguments. */
export function encodeCall({ contract, fn, args }: Call): { id: string; args: xdr.ScVal[] } {
  const types = FUNCTIONS[contract]?.[fn];
  if (!types || types.length !== args.length) throw new Error(`no such call: ${contract}.${fn} with ${args.length} arguments`);
  return { id: CONTRACTS[contract], args: args.map((a, i) => TYPES[types[i]](a)) };
}
