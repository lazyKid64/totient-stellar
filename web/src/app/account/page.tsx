import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import Account from "./Account";
import GiftLinks from "./GiftLinks";
import History from "./History";

export const metadata = { title: "Totient Account · hold and send XLM" };

export default function AccountPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · account contract`}
      title="Totient Account"
      intro={
        <>
          A contract that holds XLM for your Google identity. Fund anyone via their share link, spend from a browser session with no wallet,
          or withdraw directly with a linked Stellar wallet.
        </>
      }
    >
      <Account />
      <div style={{ marginTop: 24, display: "grid", gap: 24 }}>
        <GiftLinks />
        <History />
      </div>
    </Page>
  );
}
