import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import SmartWallet from "./SmartWallet";

export const metadata = { title: "Smart wallet · Totient" };

export default function WalletPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · smart wallet`}
      title="Your smart wallet"
      intro={
        <>
          A real Stellar address that your Google account controls. It holds USDC and XLM, works with other Stellar contracts, and can ask
          for your face or fingerprint before anything leaves it.
        </>
      }
    >
      <SmartWallet />
    </Page>
  );
}
