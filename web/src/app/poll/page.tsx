import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import Polls from "./Polls";

export const metadata = { title: "Demo poll · Totient" };

export default function PollPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · poll contract`}
      title="Demo poll"
      intro={
        <>
          One vote per Google account, counted on chain. Your browser&apos;s session key signs the vote; the poll contract asks the login
          contract which Google account signed it. No wallet pop-up, no fee from you.
        </>
      }
    >
      <Polls />
    </Page>
  );
}
