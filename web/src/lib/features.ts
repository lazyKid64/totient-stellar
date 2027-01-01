import { CONTRACTS, contractUrl } from "./config";

// Every feature, in one short sentence each. Used by /features.
export type Feature = { title: string; what: string; label: string; href: string; external?: boolean; hard?: boolean };
export type FeatureGroup = { title: string; items: Feature[] };

const account: Feature[] = [
  {
    title: "Totient Account",
    what: "Hold and send XLM with your Google account. No wallet needed.",
    label: "Open your account",
    href: "/account",
  },
  {
    title: "Gift links",
    what: "Send XLM as a link. Your friend signs in with Google to claim it, or you take it back.",
    label: "Make a gift link",
    href: "/account#gift-h",
  },
];

const org: Feature[] = [
  {
    title: "Company votes",
    what: "Private votes by invite link. Each person signs in with Google and votes once.",
    label: "Open a vote",
    href: "/org",
  },
];

const drop: Feature[] = [
  {
    title: "Crowd drops",
    what: "One public link pays a whole crowd. Each Google account gets one share, and the contract refuses a second claim.",
    label: "Open a drop",
    href: "/drop",
  },
  {
    title: "USDC crowd drops",
    what: "The same link and the same one-share rule, paid in USDC into each person's smart wallet.",
    label: "Make a USDC drop",
    href: "/drop",
  },
  {
    title: "List payouts",
    what: "Bring a Stellar Disbursement Platform file. Each person gets a private link and their own amount, and you get a file back that SDP can pay.",
    label: "Pay a list",
    href: "/payout",
  },
  {
    title: "Smart wallet",
    what: "A real Stellar address that your Google account controls. It holds and sends USDC and XLM with no fee.",
    label: "Open your wallet",
    href: "/wallet",
  },
  {
    title: "Passkey as a second key",
    what: "Add your face or fingerprint, and a stolen Google login alone can't move your money.",
    label: "Add a passkey",
    href: "/wallet",
  },
  {
    title: "Cash out",
    what: "Send USDC or XLM to an anchor, the business that pays it into a bank. Shown with Stellar's test anchor, with no real money.",
    label: "Try a cash-out",
    href: "/cashout",
    hard: true,
  },
  {
    title: "Badges",
    what: "One badge per Google account that nobody can sell or move. Any contract can check for it.",
    label: "Get your badge",
    href: "/badge",
  },
];

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    title: "Sign in",
    items: [
      {
        title: "Google sign-in on chain",
        what: "A Stellar contract checks Google's RS256 signature itself. No oracle.",
        label: "Sign in",
        href: "/app",
      },
      {
        title: "Private sign-in",
        what: "A zero-knowledge proof shows that Google signed you in, and keeps your account number off the chain.",
        label: "Sign in privately",
        href: "/private",
      },
      {
        title: "No wallet, no seed phrase",
        what: "Your browser makes a one-time key that lasts for one short session.",
        label: "See your session",
        href: "/app",
      },
      {
        title: "Single-use signatures",
        what: "Each signature works once, for one action, in one contract.",
        label: "Try to reuse one",
        href: "/app#break",
      },
      {
        title: "Optional wallet link",
        what: "Connect a Stellar wallet to your Google identity with a fresh sign-in.",
        label: "Link a wallet",
        href: "/app?link=wallet",
      },
      {
        title: "No email, name or photo",
        what: "Only Google's account number goes on chain. You are pseudonymous, not anonymous.",
        label: "Read the limits",
        href: "/fees",
      },
    ],
  },
  {
    title: "Use it",
    items: [
      ...drop,
      ...account,
      ...org,
      {
        title: "One account, one vote",
        what: "The poll counts one vote per Google account.",
        label: "Vote",
        href: "/poll",
      },
      {
        title: "Poll links and QR codes",
        what: "Share a poll with anyone. They come back to it after signing in.",
        label: "Share a poll",
        href: "/poll",
      },
      {
        title: "Fees paid for you",
        what: "A relayer pays the fee, even when you sign with your own wallet. It can't change what you signed.",
        label: "See who pays",
        href: "/poll",
      },
    ],
  },
  {
    title: "Build on it",
    items: [
      {
        title: "Works in any contract",
        what: "The guestbook adds Google identity with a single import.",
        label: "Open the guestbook",
        href: "/guestbook",
      },
      {
        title: "Contract builder",
        what: "Pick a preset, name your app and copy a whole contract.",
        label: "Build a contract",
        href: "/build",
      },
      {
        title: "Measured costs",
        what: "Checking a Google signature takes about a tenth of one transaction's limit.",
        label: "See the numbers",
        href: "/fees",
      },
    ],
  },
  {
    title: "Check it yourself",
    items: [
      {
        title: "Re-check any login",
        what: "Verify a sign-in again in your own browser.",
        label: "Check a login",
        href: "/check",
        hard: true,
      },
      {
        title: "Public proof",
        what: "Look up what the chain knows about an identity or wallet.",
        label: "Look one up",
        href: "/verify",
      },
      {
        title: "Attack Lab",
        what: "Run 15 forged tokens against the live contract and watch it refuse them.",
        label: "Run an attack",
        href: "/lab",
      },
      {
        title: "Key registry with a delay",
        what: "New Google keys need 2 of 3 attesters and a public wait before they work.",
        label: "See the keys",
        href: "/trust",
      },
      {
        title: "Google key watch",
        what: "Compares Google's live keys with the ones on chain.",
        label: "Compare keys",
        href: "/trust",
      },
      {
        title: "Open on chain",
        what: "Every contract's state and calls are public, so you don't have to trust this site.",
        label: "Read the contract",
        href: contractUrl(CONTRACTS.login),
        external: true,
      },
    ],
  },
];

export const FEATURE_COUNT = FEATURE_GROUPS.reduce((n, g) => n + g.items.length, 0);
