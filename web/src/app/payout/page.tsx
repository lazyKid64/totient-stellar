import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import Payouts from "./Payouts";

export const metadata = { title: "List payout · Totient" };

export default function PayoutPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · payout contract`}
      title="List payout"
      intro={
        <>
          Each person gets their own amount and their own private link. They sign in with Google to be paid, with no wallet to install. The
          sender brings the same list that the Stellar Disbursement Platform takes.
        </>
      }
    >
      <Payouts />
    </Page>
  );
}
