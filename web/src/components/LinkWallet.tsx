"use client";

// Optional: link a Stellar wallet to this Google identity on chain.
//
// The browser starts a fresh Google sign-in whose nonce names the wallet
// address; on return the wallet itself sends link_wallet with that
// token. A stolen session key cannot link anything.
import { useCallback, useEffect, useRef, useState } from "react";
import { callWithWallet, connectWallet } from "@/lib/wallet";
import { promptAlertFromError } from "@/lib/alert";
import { WALLET_SITE } from "@/lib/config";
import { googleAuthUrl } from "@/lib/oauth";
import { newPending, nonceFor } from "@/lib/session";
import Button from "@/components/ui/button";

/** After Google returns: the wallet sends LinkWallet with the token. */
export async function finishLink(wallet: string, token: string, pub: string, exp: number): Promise<string> {
  const addr = await connectWallet();
  if (addr !== wallet)
    throw new Error(`Your wallet is on ${addr}, but this sign-in was made for ${wallet}. Switch accounts and try again.`);
  await callWithWallet(addr, {
    contract: "login",
    fn: "link_wallet",
    args: [token, pub, exp],
  });
  return `Linked ${addr.slice(0, 10)}…${addr.slice(-6)} to this Google identity for 90 days.`;
}

/** The link button. `optional` labels it so for someone already signed in;
 *  `autoStart` begins at once, for links that lead straight here. */
export default function LinkWallet({ optional = false, autoStart = false }: { optional?: boolean; autoStart?: boolean }) {
  const [state, setState] = useState<{ kind: "idle" | "busy" | "err"; text?: string }>({ kind: "idle" });
  const autoStarted = useRef(false);
  const failed = state.kind === "err";

  const link = useCallback(async () => {
    setState({ kind: "busy", text: "Waiting for your wallet…" });
    try {
      const addr = await connectWallet();
      setState({ kind: "busy", text: "Opening Google: sign in once more to approve this wallet…" });
      const p = await newPending(addr);
      window.location.assign(googleAuthUrl(`${window.location.origin}/app`, nonceFor(p), p.state));
    } catch (e) {
      const msg = (e as Error).message;
      setState({ kind: "err", text: msg });
      promptAlertFromError(msg, "Wallet link failed");
    }
  }, []);

  useEffect(() => {
    if (!autoStart || autoStarted.current) return;
    autoStarted.current = true;
    const t = setTimeout(() => void link(), 0);
    return () => clearTimeout(t);
  }, [autoStart, link]);

  return (
    <div style={{ marginTop: 24, borderTop: "1px solid var(--line)", paddingTop: 20 }}>
      <h2 className="hd" style={{ fontSize: 18, margin: "0 0 6px" }}>
        Link a Stellar wallet {optional && "(optional)"}
      </h2>
      <p className="muted" style={{ fontSize: 14, margin: "0 0 14px" }}>
        Contracts can then look up which Google identity owns a Stellar address. Your wallet sends <span className="mono">link_wallet</span>{" "}
        and pays its fee. You approve with Google for this wallet only, so a stolen session key can never link a wallet.
      </p>
      <Button variant="dark" style={{ width: "100%" }} onClick={() => void link()} disabled={state.kind === "busy"}>
        {state.kind === "busy" ? "Connecting…" : "Link my wallet"}
      </Button>
      {state.text && (
        <p className={failed ? "notice err" : "notice"} role={failed ? "alert" : "status"} style={{ marginTop: 12 }}>
          {state.text}
          {failed && state.text.includes("not found") && (
            <>
              {" "}
              <a href={WALLET_SITE} target="_blank" rel="noreferrer" style={{ textDecoration: "underline", color: "var(--ink)" }}>
                Get the wallet ↗
              </a>
            </>
          )}
        </p>
      )}
    </div>
  );
}
