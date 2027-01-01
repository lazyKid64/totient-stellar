import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import Drops from "./Drops";

export const metadata = { title: "Crowd drop · Totient" };

export default function DropPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · drop contract`}
      title="Crowd drop"
      intro={
        <>
          One link. A whole crowd. One share each. People sign in with Google and the money is theirs, in XLM or USDC, with no wallet and no
          fee. The contract pays each Google account once, so the link can go on a poster.
        </>
      }
    >
      <Drops />
    </Page>
  );
}
