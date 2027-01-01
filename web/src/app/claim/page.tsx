import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import ClaimIt from "./ClaimIt";

export const metadata = { title: "Claim your XLM · Totient" };

export default function ClaimPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · claim link`}
      title="Someone sent you XLM"
      intro={<>Sign in with Google and the XLM lands in your Totient Account. No wallet, no seed phrase, no fee.</>}
    >
      <ClaimIt />
    </Page>
  );
}
