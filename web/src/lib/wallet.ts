// A person's own Stellar wallet, chosen in the picker of Stellar Wallets Kit.
// The wallet signs; our server builds the transaction beforehand and sends it
// afterwards.
import { type Receipt, send } from "./api";
import { PASSPHRASE } from "./config";
import { STELLAR_ADDRESS } from "./formats";

/** What a wallet call answers with. `made` is the number of a new drop or
 *  payout, and `sponsored` says that the relayer paid the fee. */
export type WalletReceipt = Receipt & { made?: number; sponsored?: boolean };

/** A contract call that the wallet itself signs. */
export type WalletCall = {
  contract: "login" | "poll" | "guestbook" | "account" | "drop" | "factory" | "payout";
  fn: string;
  /** Everything after the wallet's own address, which always comes first. */
  args: (string | number)[];
};

// Loaded on first use, and only in the browser.
const load = () => import("./wallet-kit");

/** The kit and the wallets throw plain objects; the site expects an Error. */
export function walletError(e: unknown, fallback: string): Error {
  if (e instanceof Error && e.message) return e;
  const message = (e as { message?: unknown } | null)?.message;
  return new Error(typeof message === "string" && message ? message : fallback);
}

/** Refuses a wallet that says it is on another network. Most can't say, and
 *  are told the network with each transaction instead. */
async function checkNetwork(): Promise<void> {
  const { kit } = await load();
  const on = await kit.getNetwork().catch(() => null);
  if (on && on.networkPassphrase !== PASSPHRASE) {
    throw new Error("Your wallet is on another network. Switch it to Testnet and try again.");
  }
}

/** Opens the wallet picker and returns the address of the chosen wallet. */
export async function connectWallet(): Promise<string> {
  const { kit } = await load();
  const { address } = await kit.authModal().catch((e) => {
    const err = walletError(e, "The wallet did not connect.");
    throw /closed the modal/i.test(err.message) ? new Error("You closed the wallet list, so nothing was sent.") : err;
  });
  if (!STELLAR_ADDRESS.test(address)) throw new Error("The wallet did not return an address.");
  await checkNetwork();
  return address;
}

/** Goes on with the wallet picked before the page went to Google, without
 *  asking again. Opens the picker if that choice is gone. */
export async function resumeWallet(expected: string): Promise<string> {
  const { kit, signsInWindow } = await load();
  const before = await kit.getAddress().catch(() => null);
  if (before?.address !== expected) return connectWallet();
  let address: string;
  try {
    // An extension answers at once, and may be on another account by now. A
    // wallet in a window would open it here, so that one is asked only to sign.
    address = signsInWindow() ? expected : (await kit.fetchAddress()).address;
  } catch {
    return connectWallet();
  }
  await checkNetwork();
  return address;
}

/** Asks the person to press a button that opens their wallet's window:
 *  browsers block a window that no press asked for. */
export const WALLET_WINDOW_EVENT = "totient:wallet-window";
export type WalletWindowRequest = {
  wallet: string;
  /** Opens the window. Call it straight from the press. */
  open: () => void;
  cancel: () => void;
  /** Settles when the wallet has answered or the person gave up. */
  done: Promise<unknown>;
};

function inWalletWindow<T>(wallet: string, sign: () => Promise<T>): Promise<T> {
  let request!: Omit<WalletWindowRequest, "done">;
  const answer = new Promise<T>((resolve, reject) => {
    request = {
      wallet,
      open: () => void sign().then(resolve, reject),
      cancel: () => reject(new Error("You cancelled in the wallet step, so nothing was sent.")),
    };
  });
  const done = answer.catch(() => undefined);
  window.dispatchEvent(new CustomEvent<WalletWindowRequest>(WALLET_WINDOW_EVENT, { detail: { ...request, done } }));
  return answer;
}

/** Asks the connected wallet to sign a call, then sends it. Throws if the
 *  contract would refuse it or the person declines. */
export async function callWithWallet(address: string, call: WalletCall): Promise<WalletReceipt> {
  const { kit, signsInWindow } = await load();
  const { xdr } = await send<{ xdr: string }>("/api/wallet", { step: "build", address, ...call }, "The transaction could not be prepared.");
  const sign = () => kit.signTransaction(xdr, { networkPassphrase: PASSPHRASE, address });
  const signed = await (signsInWindow() ? inWalletWindow(kit.selectedModule.productName, sign) : sign()).catch((e) => {
    throw walletError(e, "The wallet did not sign the transaction.");
  });
  if (!signed?.signedTxXdr) throw new Error("The wallet did not sign the transaction.");
  if (signed.signerAddress && signed.signerAddress !== address)
    throw new Error("Another account signed. Switch accounts in your wallet and try again.");
  return send<WalletReceipt>("/api/wallet", { step: "submit", xdr: signed.signedTxXdr }, "The transaction was not sent.");
}
