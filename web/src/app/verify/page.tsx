import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import VerifyIt from "./VerifyIt";

export const metadata = { title: "Public proof of an identity · Totient" };

export default function VerifyPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · login contract`}
      title="Public proof"
      intro={
        <>
          Paste a Totient identity (64 hex characters) or a G... wallet linked to one, and see everything the chain holds for it, read live
          from the contracts. An identity is a hash of Google&apos;s issuer, this app&apos;s client ID and the account number: no email,
          name or photo is ever stored.
        </>
      }
    >
      <VerifyIt />
    </Page>
  );
}
