import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import CheckIt from "./CheckIt";

export const metadata = { title: "Check a login yourself · Totient" };

export default function CheckPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · client verifier`}
      title="Don't trust us. Check it yourself."
      intro={
        <>
          Paste the hash of any Totient sign-in. Your browser downloads the raw transaction, checks that it hashes to what you pasted,
          decodes it, fetches Google&apos;s public keys straight from Google, and re-verifies the RS256 signature and every rule the
          contract applied. Our server only relays public bytes, and it can&apos;t change them without the hash check failing.
        </>
      }
    >
      <CheckIt />
    </Page>
  );
}
