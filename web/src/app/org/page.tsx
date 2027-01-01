import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import OrgVotes from "./OrgVotes";

export const metadata = { title: "Company votes · Totient" };

export default function OrgPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · company votes contract`}
      title="Company votes"
      intro={
        <>
          Open a vote for your company, club or team. You get one private link per person. Each person signs in with any Google account and
          votes once, and the contract refuses everyone else.
        </>
      }
    >
      <OrgVotes />
    </Page>
  );
}
