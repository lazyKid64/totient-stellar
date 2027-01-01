// The contracts' error codes in words. Each contract has its own range, so a
// code means the same wherever it surfaces (contracts/*/src/error.rs).
const REASONS: Record<number, string> = {
  1: "the token is longer than 2048 bytes (rule 1)",
  2: "the token does not have three parts (rule 1)",
  3: "the token is not canonical base64url (rule 2)",
  4: "the token's alg is not RS256 (rule 3)",
  5: "the token's key id is missing or malformed (rule 3)",
  6: "the token's typ is not JWT (rule 3)",
  7: "the token's header could redirect the verifier to another key (rule 3)",
  8: "the token is not valid JSON (rule 4)",
  9: "the token's JSON is nested too deeply (rule 4)",
  10: "the token's JSON repeats a key (rule 4)",
  11: "the token is not valid UTF-8 (rule 4)",
  12: "the token was not issued by Google (rule 10)",
  13: "the token was issued to another app (rule 11)",
  14: "the token was authorized for another app (rule 11)",
  15: "the token's times are not whole numbers (rule 12)",
  16: "the token has expired (rule 12)",
  17: "the token was issued in the future (rule 12)",
  18: "the token lives longer than an hour (rule 12)",
  19: "the token has no account number (rule 13)",
  20: "the nonce does not bind this network, contract and session (rule 14)",
  21: "the token's issue time is negative (rule 12)",
  22: "the token is not valid yet (rule 12)",
  23: "the key is not a 2048-bit number (rule 6)",
  24: "the key is an even number (rule 6)",
  25: "the signature is not 256 bytes (rule 7)",
  26: "the signature is not smaller than the key (rule 8)",
  27: "the signature does not match (rule 9)",
  28: "the session must end within the next hour (rule 15)",
  29: "the session would outlive the token (rule 15)",
  30: "this token was already used (rule 16)",
  31: "this session key is already signed in",
  32: "no session for this key: sign in again (rule 18)",
  33: "the session has ended: sign in again (rule 18)",
  34: "this signature was already used, or is out of order (rule 18)",
  35: "an action must be 1 to 512 bytes",
  36: "actions that start with totient: are reserved",
  37: "this wallet is not linked to a Google account",
  101: "the key registry is paused",
  102: "no attested Google key has this id",
  103: "this Google key was revoked",
  104: "this Google key was vetoed",
  105: "this Google key is still in its public delay",
  106: "this Google key expired and was not renewed",
  107: "the key is not an odd 2048-bit number",
  108: "a key id is 1 to 128 letters, digits, - _ or .",
  109: "this key id is registered with another key",
  110: "this key is past its delay, so it must be revoked",
  111: "only an attester can do this",
  112: "this attester already voted",
  113: "the registry is not paused",
  114: "a reason is 1 to 200 bytes of plain text",
  115: "only the admin can do this",
  116: "the registry takes 1 to 9 different attesters, and a threshold no larger than that",
  117: "a change is already scheduled",
  118: "no change is scheduled",
  119: "the scheduled change is still in its public delay",
  201: "a question is 1 to 200 bytes of plain text, and an option 1 to 80",
  202: "a poll has 2 to 8 options",
  203: "a poll lasts 1 minute to 30 days",
  204: "no such poll",
  205: "no such option",
  206: "this poll is closed",
  207: "this Google account already voted in this poll",
  208: "this wallet is not linked to a Google account",
  209: "no hand-over of this poll contract is waiting",
  301: "a message is 1 to 140 bytes of plain text",
  302: "this wallet is not linked to a Google account",
  401: "a name is 1 to 60 bytes of plain text, a question 1 to 200, and an option 1 to 80",
  402: "a vote has 2 to 8 options",
  403: "a vote has 2 to 1024 invites",
  404: "a vote lasts 1 minute to 30 days",
  405: "no such vote",
  406: "no such option",
  407: "this vote is closed",
  408: "this invite is not for this vote",
  409: "this invite was already used",
  410: "this Google account already voted",
  501: "the key registry is paused, so no money moves",
  502: "the amount is too small",
  503: "the account does not hold that much",
  504: "a session can spend at most 50 XLM",
  505: "an account can hold at most 100 XLM",
  506: "the contract can hold at most 10,000 XLM in total",
  507: "you cannot pay yourself",
  508: "XLM cannot be sent to this address",
  509: "this wallet is not linked to a Google account",
  510: "a gift must be 0.1 to 100 XLM",
  511: "a gift link must last 1 hour to 30 days",
  512: "this link was already used",
  513: "a sender can have at most 10 open gifts",
  514: "no open gift for this link",
  515: "this gift link has expired",
  516: "only the sender can take a gift back",
  701: "a drop's name is 1 to 60 bytes of plain text",
  702: "each share must be 0.1 to 50 XLM",
  703: "a drop is for 1 to 1,000 people",
  704: "one drop can lock at most 1,000 XLM",
  705: "a drop lasts 10 minutes to 30 days",
  706: "no such drop",
  707: "this drop has ended",
  708: "every share is claimed",
  709: "this Google account already has its share",
  710: "this drop is still open",
  711: "what was left already went back",
  801: "this Google account already has its badge",
  901: "this session belongs to another Google account",
  902: "this wallet also needs its passkey",
  903: "the passkey did not approve this",
  904: "no passkey is set",
  905: "nobody asked to remove the passkey",
  906: "the three-day wait is not over",
  1001: "a drop's name is 1 to 60 bytes of plain text",
  1002: "each share is at least 0.01, and one drop can lock at most 1,000",
  1003: "a drop is for 1 to 1,000 people",
  1004: "a drop lasts 10 minutes to 30 days",
  1005: "no such drop",
  1006: "this drop has ended",
  1007: "every share is claimed",
  1008: "this Google account already has its share",
  1009: "this drop is still open",
  1010: "what was left already went back",
  1201: "a payout's name is 1 to 60 bytes of plain text",
  1202: "each person gets at least 0.01, and one payout can lock at most 1,000",
  1203: "a payout is for 1 to 1,000 people",
  1204: "a payout lasts 10 minutes to 30 days",
  1205: "no such payout",
  1206: "this payout has ended",
  1207: "this link is not on this payout's list",
  1208: "this link was already used",
  1209: "this Google account already used another link of this payout",
  1210: "the list adds up to more than the sender locked",
  1211: "this payout is still open",
  1212: "what was left already went back",
  601: "no such attack",
  1101: "the zero-knowledge proof does not hold for this sign-in",
};

/** The reason for a contract's error code. */
export const reasonOf = (code: number): string => REASONS[code] ?? `contract error ${code}`;

/** Why the network refused a call, from a simulation's error text. */
export function refusalReason(log: string): string {
  // The token contracts have small codes of their own, which mean something
  // else in ours, so their words are checked first.
  if (/balance is not (sufficient|within)|resulting balance is not/i.test(log)) return "the wallet does not hold enough";
  if (/failed ED25519 verification/i.test(log)) return "the signature was not made for this action (rule 18)";
  if (/trustline (entry )?is missing/i.test(log)) return "this address has not enabled USDC yet";
  if (/account (entry )?is missing/i.test(log)) return "this address has no account on the network yet";
  if (/Error\(Auth, InvalidAction\)$/.test(log.trim())) return "the wallet did not approve this";
  const code = /Error\(Contract, #(\d+)\)/.exec(log)?.[1];
  if (code) return reasonOf(Number(code));
  const line = log.split("\n").find((l) => l.trim().length > 3);
  return line ? `the network refused the call: ${line.trim().slice(0, 160)}` : "the network refused the call";
}

/** The parts of a diagnostic event, as JSON, that say where a call failed. */
type Diagnostic = {
  event?: {
    contract_id?: string | null;
    body?: { v0?: { topics?: { symbol?: string; error?: unknown }[]; data?: Words | { vec?: Words[] } } };
  };
};
type Words = { string?: string };

/** Why a simulation failed. The node's error can be a bare code, and the words
 *  for it are then only in the event of the contract that failed first. */
export function simulationReason(error: string, events: unknown[], tokens: string[]): string {
  const errors = (JSON.parse(JSON.stringify(events)) as Diagnostic[]).flatMap(({ event }) => {
    const { topics, data } = event?.body?.v0 ?? {};
    if (topics?.[0]?.symbol !== "error") return [];
    const words = (data && "vec" in data ? data.vec?.[0]?.string : (data as Words)?.string) ?? "";
    return [{ from: event?.contract_id, code: JSON.stringify(topics[1]?.error), words }];
  });
  const code = /Error\(Contract, #(\d+)\)/.exec(error)?.[1];
  // A contract may handle an earlier error and go on, so the code has to match.
  const first = code ? errors.find((e) => e.code === `{"contract":${code}}`) : errors[0];
  const reason = refusalReason(first ? `${first.words}\n${error}` : error);
  const token = code && first?.from && tokens.includes(first.from);
  return token && reason === reasonOf(Number(code)) ? `the token contract refused the transfer: ${first.words || `error ${code}`}` : reason;
}
