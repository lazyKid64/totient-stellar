import { CONTRACTS, contractUrl } from "@/lib/config";
import { FEATURE_COUNT } from "@/lib/features";

// What the navbar's drop-down menus hold, and the icons the navbar uses.

type IconProps = { size?: number; stroke?: number; className?: string; children: React.ReactNode };

/** A line icon on a 24 x 24 grid. */
export function Icon({ size = 13, stroke = 1.8, className, children }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** Icons of the navbar's own entries, by menu or page. */
export const NAV_ICONS = {
  features: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />,
  protocol: (
    <>
      <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2V4Z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7V4Z" />
    </>
  ),
  "/lab": (
    <>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="M12 8v4M12 16h.01" />
    </>
  ),
  "/trust": (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.85 12.15 8.15-8.15M16 7l3 3M18 5l2 2" />
    </>
  ),
  "/drop": <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />,
  "/wallet": (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5V18a2 2 0 0 0 2 2h14V8H6.5A2.5 2.5 0 0 1 4 7.5Z" />
      <path d="M16 14h.01" />
    </>
  ),
  "/badge": (
    <>
      <circle cx="12" cy="9" r="6" />
      <path d="m8.5 14-1.5 7 5-3 5 3-1.5-7" />
    </>
  ),
  "/private": (
    <>
      <path d="M9.9 5.2A9.6 9.6 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.6 3.5M6.1 7.1A16.3 16.3 0 0 0 2.5 12S6 19 12 19a9.4 9.4 0 0 0 4.6-1.2" />
      <path d="m3 3 18 18M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  "/account": (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  "/app": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

export type DrawerItem = {
  title: string;
  desc: string;
  href: string;
  external?: boolean;
  /** Load as a full page, so the page's own Content-Security-Policy applies. */
  hard?: boolean;
  icon: React.ReactNode;
};

/** The Features menu. */
export const FEATURES_ITEMS: DrawerItem[] = [
  {
    title: "Crowd drops",
    desc: "One link pays a crowd, one share per person",
    href: "/drop",
    hard: true,
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />
        <path d="M9.5 14.5A2.5 2.5 0 0 0 12 17" />
      </Icon>
    ),
  },
  {
    title: "Smart wallet",
    desc: "USDC and XLM, guarded by your face or finger",
    href: "/wallet",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5V18a2 2 0 0 0 2 2h14V8H6.5A2.5 2.5 0 0 1 4 7.5Z" />
        <path d="M16 14h.01" />
      </Icon>
    ),
  },
  {
    title: "Cash out",
    desc: "USDC to a bank, shown with a test anchor",
    href: "/cashout",
    hard: true,
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M3 10 12 4l9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" />
      </Icon>
    ),
  },
  {
    title: "Badges",
    desc: "One per Google account, never transferable",
    href: "/badge",
    icon: (
      <Icon size={15} stroke={1.7}>
        <circle cx="12" cy="9" r="6" />
        <path d="m8.5 14-1.5 7 5-3 5 3-1.5-7" />
      </Icon>
    ),
  },
  {
    title: "Private sign-in",
    desc: "Prove the login, hide your account number",
    href: "/private",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M9.9 5.2A9.6 9.6 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.6 3.5M6.1 7.1A16.3 16.3 0 0 0 2.5 12S6 19 12 19a9.4 9.4 0 0 0 4.6-1.2" />
        <path d="m3 3 18 18M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      </Icon>
    ),
  },
  {
    title: "Guestbook Contract",
    desc: "Example importer: session key & linked wallet",
    href: "/guestbook",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z" />
        <path d="M8 8h8M8 12h6" />
      </Icon>
    ),
  },
  {
    title: "Live poll",
    desc: "One Google account, one vote",
    href: "/poll",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M4 19h16M7 15V9M12 15V5M17 15v-3" />
      </Icon>
    ),
  },
  {
    title: "Company votes",
    desc: "Private votes by invite link, one per person",
    href: "/org",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M4 21V5l8-2v18M12 9h8v12M3 21h18M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01" />
      </Icon>
    ),
  },
  {
    title: `All ${FEATURE_COUNT} Features`,
    desc: "Every capability linked to live chain state",
    href: "/features",
    icon: (
      <Icon size={15} stroke={1.7}>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </Icon>
    ),
  },
];

/** The Resources menu. */
export const PROTOCOL_ITEMS: DrawerItem[] = [
  {
    title: "Check a login yourself",
    desc: "Re-verify any sign-in in your own browser",
    href: "/check",
    hard: true,
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />
        <path d="m8.5 12 2.5 2.5 4.5-5" />
      </Icon>
    ),
  },
  {
    title: "Public proof",
    desc: "What the chain holds for any identity or wallet",
    href: "/verify",
    icon: (
      <Icon size={15} stroke={1.7}>
        <circle cx="11" cy="11" r="6" />
        <path d="m20 20-4.5-4.5" />
      </Icon>
    ),
  },
  {
    title: "Fees & Limits",
    desc: "Measured costs & honest trade-offs",
    href: "/fees",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8Z" />
      </Icon>
    ),
  },
  {
    title: "Build with Totient",
    desc: "Pick a preset, copy a whole contract",
    href: "/build",
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z" />
      </Icon>
    ),
  },
  {
    title: "Integrate Guide",
    desc: "Add authorize to your own contract",
    href: "https://github.com/lazyKid64/totient-stellar/blob/main/docs/INTEGRATE.md",
    external: true,
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="m8 9-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12" />
      </Icon>
    ),
  },
  {
    title: "Inspect on the explorer",
    desc: "The login contract, its calls and its events",
    href: contractUrl(CONTRACTS.login),
    external: true,
    icon: (
      <Icon size={15} stroke={1.7}>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </Icon>
    ),
  },
];
