"use client";

import { useCallback, useState } from "react";
import CodeWindow from "@/components/CodeWindow";
import Button from "@/components/ui/button";
import { read, type Receipt, send, where } from "@/lib/api";
import { CONTRACTS, contractUrl, txUrl } from "@/lib/config";
import { MINT_BADGE } from "@/lib/encoding";
import { signInHref } from "@/lib/returnto";
import { type Active, loadActive, signNext } from "@/lib/session";
import { useSession } from "@/lib/useSession";

type Loaded = { count: number; badge: { number: number; minted: number } | null };

const CHECK = `#[contractclient(name = "BadgeClient")]
pub trait Badge {
    fn is_holder(env: Env, wallet: Address) -> bool;
}

// In your airdrop or vote:
wallet.require_auth();
assert!(BadgeClient::new(&env, &badge).is_holder(&wallet), "get a badge first");`;

/** The signed-in account's badge, the button that mints it, and how another
 *  contract checks for one. */
export default function MyBadge() {
  const [data, setData] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Receipt | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (s: Active | null) => {
    const r = await read<Loaded>(`/api/badge${s ? `?id=${s.identity}` : ""}`);
    if (r?.ok) setData(r);
    else setErr(r?.error ?? "Could not read the chain.");
  }, []);
  const [session] = useSession(load);

  const mint = async () => {
    setBusy(true);
    setErr(null);
    try {
      const s = loadActive();
      if (!s) throw new Error("Your session has ended. Sign in again.");
      const signed = await signNext(s, CONTRACTS.badge, MINT_BADGE);
      setDone(await send<Receipt>("/api/badge", signed, "The relayer did not mint the badge."));
      await load(s);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  let body: React.ReactNode;
  if (!data) body = <p className="muted">{err ?? "Reading the chain…"}</p>;
  else if (data.badge)
    body = (
      <p style={{ margin: 0, fontSize: 18 }}>
        <strong>Badge #{data.badge.number}</strong> is yours since {new Date(data.badge.minted * 1000).toLocaleDateString()}. It stays with
        your Google account.
      </p>
    );
  else if (session)
    body = (
      <Button size="lg" disabled={busy} onClick={() => void mint()}>
        {busy ? "Minting…" : "Get my badge"}
      </Button>
    );
  else
    body = (
      <Button size="lg" href={signInHref("/badge")}>
        Sign in with Google to get a badge
      </Button>
    );

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section className="card" aria-labelledby="badge-h" style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <h2 id="badge-h" className="hd" style={{ margin: 0 }}>
          One per Google account
        </h2>
        {body}
        {done && (
          <p className="notice" role="status" style={{ margin: 0 }}>
            Minted {where(done)}. You paid nothing.{" "}
            <a href={txUrl(done.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </p>
        )}
        {err && data && (
          <p className="notice err" role="alert" style={{ margin: 0 }}>
            {err}
          </p>
        )}
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          {data ? `${data.count.toLocaleString()} minted so far. ` : ""}A badge shows one Google account, not one person: people can own
          several.
        </p>
      </section>
      <section className="card" aria-labelledby="badge-dev" style={{ display: "grid", gap: 14 }}>
        <h2 id="badge-dev" className="hd" style={{ fontSize: 22, margin: 0 }}>
          Check it from your contract
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          A wallet linked to a Google account shows that account&apos;s badge.{" "}
          <a href={contractUrl(CONTRACTS.badge)} target="_blank" rel="noreferrer">
            See the contract
          </a>
        </p>
        <CodeWindow file="lib.rs" path="your-contract/src" code={CHECK} />
      </section>
    </div>
  );
}
