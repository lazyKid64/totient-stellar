import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import Lab from "./Lab";

export const metadata = { title: "Attack Lab · Totient" };

export default function LabPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · attack lab`}
      title="Attack Lab"
      intro={
        <>
          The known ways to fool an RSA or JWT verifier, each aimed at one rule. Press Run and the chain checks the token with the login
          contract&apos;s own <span className="mono">explain</span>, the code that <span className="mono">login</span> uses, and records its
          answer in a ledger. The lab&apos;s signing key is not in the key registry, so these tokens can never open a session.
        </>
      }
    >
      <Lab />
    </Page>
  );
}
