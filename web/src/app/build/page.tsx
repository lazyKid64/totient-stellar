import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import BuildIt from "./BuildIt";

export const metadata = { title: "Add Google sign-in to your contract · Totient" };

export default function BuildPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · contract builder`}
      title={
        <>
          Add Google <span style={{ whiteSpace: "nowrap" }}>sign-in</span> to your contract
        </>
      }
      intro={
        <>
          Pick what you are building. You get a whole contract to paste, and the exact bytes a user&apos;s session key will sign for it,
          built by the same code the app uses. Your contract never sees a token, an email or a name: it gets one verified identity per
          Google account.
        </>
      }
    >
      <BuildIt />
    </Page>
  );
}
