import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import MyBadge from "./MyBadge";

export const metadata = { title: "Badge · Totient" };

export default function BadgePage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · badge contract`}
      title="Your badge"
      intro={
        <>
          One badge per Google account, and no way to sell or move it: the contract has no transfer function. Any Stellar contract can check
          for it before an airdrop or a vote.
        </>
      }
    >
      <MyBadge />
    </Page>
  );
}
