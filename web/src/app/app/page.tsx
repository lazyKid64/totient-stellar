import { PageFrame } from "@/components/Page";
import SignIn from "./SignIn";

export const metadata = { title: "Sign in · Totient" };

export default function AppPage() {
  return (
    <PageFrame>
      <SignIn />
    </PageFrame>
  );
}
