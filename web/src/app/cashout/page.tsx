import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import CashOut from "./CashOut";

export const metadata = { title: "Cash out · Totient" };

export default function CashOutPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · test anchor`}
      title="Cash out"
      intro={
        <>
          Send USDC or XLM from your smart wallet to an anchor, the business that would pay it into a bank account. This is a demo with
          Stellar&apos;s public test anchor: no real money moves. Don&apos;t type real bank details.
        </>
      }
    >
      <CashOut />
    </Page>
  );
}
