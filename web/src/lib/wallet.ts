// A Stellar wallet extension, through the API that Freighter (now Varial) set
// and that other wallets follow. The wallet signs; our server builds the
// transaction beforehand and sends it afterwards.
import { type Receipt, send } from "./api";
import { PASSPHRASE } from "./config";
import { STELLAR_ADDRESS } from "./formats";

/** Shown when no wallet answers: the usual causes are a private window, where
 *  extensions are off by default, or a page opened before the wallet was. */
export const WALLET_MISSING =
  "Stellar wallet not found. If Freighter (now called Varial) is installed, use a normal (not Incognito) window, make sure the extension is on, then reload this page.";

/** What a wallet call answers with. `made` is the number of a new drop, and
 *  `sponsored` says that the relayer paid the fee. */
export type WalletReceipt = Receipt & { made?: number; sponsored?: boolean };

/** A contract call that the wallet itself signs. */
export type WalletCall = {
  contract: "login" | "poll" | "guestbook" | "account" | "drop" | "factory";
  fn: string;
  /** Everything after the wallet's own address, which always comes first. */
  args: (string | number)[];
};

// Loaded on first use, and only in the browser.
const api = () => import("@stellar/freighter-api").then((m) => m.default);

type WithError = { error?: { message?: string } };
function check<T extends WithError>(r: T, fallback: string): T {
  if (r.error) throw new Error(r.error.message || fallback);
  return r;
}

/** Whether a wallet extension answers in this page. */
export async function hasWallet(): Promise<boolean> {
  return (await (await api()).isConnected()).isConnected === true;
}

/** Connects the wallet and returns its address. */
export async function connectWallet(): Promise<string> {
  const wallet = await api();
  if (!(await hasWallet())) throw new Error(WALLET_MISSING);
  const { address } = check(await wallet.requestAccess(), "The wallet did not connect.");
  if (!STELLAR_ADDRESS.test(address)) throw new Error("The wallet did not return an address.");
  const { networkPassphrase } = check(await wallet.getNetwork(), "The wallet did not say which network it is on.");
  if (networkPassphrase !== PASSPHRASE) throw new Error("Your wallet is on another network. Switch it to Testnet and try again.");
  return address;
}

/** Asks the connected wallet to sign a call, then sends it. Throws if the
 *  contract would refuse it or the person declines. */
export async function callWithWallet(address: string, call: WalletCall): Promise<WalletReceipt> {
  const { xdr } = await send<{ xdr: string }>("/api/wallet", { step: "build", address, ...call }, "The transaction could not be prepared.");
  const signed = check(
    await (await api()).signTransaction(xdr, { networkPassphrase: PASSPHRASE, address }),
    "The wallet did not sign the transaction.",
  );
  if (signed.signerAddress && signed.signerAddress !== address)
    throw new Error("Another account signed. Switch accounts in your wallet and try again.");
  return send<WalletReceipt>("/api/wallet", { step: "submit", xdr: signed.signedTxXdr }, "The transaction was not sent.");
}
