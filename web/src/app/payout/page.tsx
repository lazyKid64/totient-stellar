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
          A crowd drop where each person gets their own amount. Bring a CSV file made for the Stellar Disbursement Platform, and get one
          private link per person. They sign in with Google to get paid, with no wallet to install.
        </>
      }
    >
      <Payouts />
    </Page>
  );
}
