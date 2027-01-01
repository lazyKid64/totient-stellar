import { useCallback, useState } from "react";
import { read, type Receipt, send } from "@/lib/api";
import type { WalletView } from "@/lib/chain";
import { signInAtAnchor } from "@/lib/anchor";
import { askPasskey } from "@/lib/passkey";
import { type Active, loadActive, signNext } from "@/lib/session";
import { entryOf, payloadOf, walletAction, type WalletOp, walletPayload } from "@/lib/smart";
import { useSession } from "@/lib/useSession";

/** How many ledgers an approval works for: about 8 minutes. */
const VALID_LEDGERS = 100;

const SIGN_IN = "Your session has ended. Sign in again.";

/** A random positive number of at most 59 bits, as text. */
const nonce = () => (crypto.getRandomValues(new BigUint64Array(1))[0] >> BigInt(5)).toString();

/** The signed-in Google account's smart wallet, and what can be done with it. */
export function useWallet() {
  const [wallet, setWallet] = useState<WalletView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (s: Active | null) => {
    if (!s) return setWallet(null);
    const r = await read<{ wallet: WalletView }>(`/api/smart?id=${s.identity}`);
    if (r?.ok) setWallet(r.wallet);
    else setError(r?.error ?? "Could not read the wallet from the chain.");
  }, []);
  const [session] = useSession(load);

  /** Creates the wallet's contract, or finishes the removal of its passkey.
   *  Neither needs an approval. */
  const plain = async (body: { finish?: true }): Promise<Receipt> => {
    const s = loadActive();
    if (!s) throw new Error(SIGN_IN);
    return send<Receipt>("/api/smart", { sessionPub: s.pub, ...body }, "The relayer did not send it.");
  };
  const make = () => plain({});
  const finish = () => plain({ finish: true });

  /** Approves an operation here, with the passkey if one is set, and sends it. */
  const act = async (op: WalletOp): Promise<Receipt> => {
    const s = loadActive();
    if (!s) throw new Error(SIGN_IN);
    const r = await read<{ wallet: WalletView }>(`/api/smart?id=${s.identity}`);
    if (!r?.ok) throw new Error(r?.error ?? "Could not read the wallet from the chain.");
    const { address, credential, ledger } = r.wallet;
    const once = { nonce: nonce(), until: ledger + VALID_LEDGERS };
    const payload = walletPayload(address, op, once);
    // A lost passkey can't approve its own removal; the contract makes that wait.
    const passkey = credential && op.kind !== "recover" ? await askPasskey(credential, payload) : undefined;
    const signed = await signNext(s, address, walletAction(payload));
    return send<Receipt>("/api/smart", { op, once, ...signed, passkey }, "The relayer did not send it.");
  };

  /** Signs in at the anchor as the wallet. Returns the anchor's token. */
  const enterAnchor = async (): Promise<string> => {
    const s = loadActive();
    if (!s || !wallet) throw new Error(SIGN_IN);
    const { address, credential, ledger } = wallet;
    return signInAtAnchor(address, async (what, number) => {
      const once = { nonce: number, until: ledger + VALID_LEDGERS };
      const payload = payloadOf(what, once);
      const passkey = credential ? await askPasskey(credential, payload) : undefined;
      // The anchor only simulates this, so the session's count stays as it is.
      return entryOf(address, what, once, { ...(await signNext(s, address, walletAction(payload))), passkey });
    });
  };

  return { session, wallet, error, make, finish, act, enterAnchor, refresh: () => load(loadActive()) };
}
