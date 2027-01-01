import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import Guestbook from "./Guestbook";

export const metadata = { title: "Guestbook · Totient" };

export default function GuestbookPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · guestbook contract`}
      title="Guestbook"
      intro={
        <>
          A separate contract that uses Totient, to show that any contract can. It keeps one entry per Google account. It never sees a
          token: it asks the login contract who signed, and trusts the answer.
        </>
      }
    >
      <Guestbook />
    </Page>
  );
}
