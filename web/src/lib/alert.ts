// The alert dialog: any client code raises one, PromptAlertHost shows it.

import { WALLET_SITE } from "./config";

export type PromptAlertPayload = {
  badge: string;
  title: string;
  message: string;
  action?: { label: string; href: string; external?: boolean };
};

export const ALERT_EVENT = "totient:alert";

/** How an error is presented, by words in its message. The first match wins. */
const RULES: { test: (low: string) => boolean; show: Omit<PromptAlertPayload, "message"> }[] = [
  {
    test: (low) => low.includes("wallet not found"),
    show: {
      badge: "WALLET NOT FOUND",
      title: "Stellar wallet not found",
      action: { label: "Get the wallet", href: WALLET_SITE, external: true },
    },
  },
  {
    test: has("your wallet", "the wallet", "switch accounts"),
    show: { badge: "WALLET ERROR", title: "Wallet request failed" },
  },
  {
    test: has("session is not on chain", "no longer on chain", "key is gone", "sign in with google first"),
    show: { badge: "SESSION EXPIRED", title: "Session unavailable", action: { label: "Go to Sign In", href: "/app" } },
  },
  {
    test: has("write 1 to 140 bytes"),
    show: { badge: "INVALID INPUT", title: "Invalid message" },
  },
  {
    test: has("relayer", "rate limit", "budget", "timed out"),
    show: { badge: "RELAYER ERROR", title: "Relayer unavailable" },
  },
];

function has(...words: string[]) {
  return (low: string) => words.some((w) => low.includes(w));
}

/** The dialog for a refusal, wallet failure or relayer error. */
function alertFor(error: unknown, fallbackTitle: string): PromptAlertPayload {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const message = raw.trim() || "Something went wrong.";
  const rule = RULES.find((r) => r.test(message.toLowerCase()));
  return { ...(rule?.show ?? { badge: "REFUSED", title: fallbackTitle }), message };
}

/** Shows an error in the alert dialog. */
export function promptAlertFromError(error: unknown, fallbackTitle = "Transaction refused"): void {
  window.dispatchEvent(new CustomEvent<PromptAlertPayload>(ALERT_EVENT, { detail: alertFor(error, fallbackTitle) }));
}
