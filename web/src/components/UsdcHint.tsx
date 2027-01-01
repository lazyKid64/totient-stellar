import type { Coin } from "@/lib/xlm";

/** What a sender needs before they can pay in USDC. */
export default function UsdcHint({ coin }: { coin: Coin }) {
  if (coin !== "USDC") return null;
  return (
    <p className="muted" role="status" style={{ margin: 0 }}>
      Your wallet must already hold testnet USDC. Turn USDC on in the wallet (add its trustline), then get some free from{" "}
      <a href="https://faucet.circle.com" target="_blank" rel="noreferrer">
        Circle&apos;s faucet
      </a>
      . XLM needs no setup.
    </p>
  );
}
