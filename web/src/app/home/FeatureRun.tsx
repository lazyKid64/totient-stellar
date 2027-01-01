import Link from "next/link";
import { FEATURE_GROUPS, type Feature } from "@/lib/features";

/** The features shown on the ribbon, by their title in lib/features.ts. */
const PICKED = [
  "Crowd drops",
  "Private sign-in",
  "Smart wallet",
  "USDC crowd drops",
  "Passkey as a second key",
  "Cash out",
  "Badges",
  "Google sign-in on chain",
  "No wallet, no seed phrase",
  "Totient Account",
  "Gift links",
  "One account, one vote",
  "Fees paid for you",
  "Contract builder",
  "Attack Lab",
  "Key registry with a delay",
  "No email, name or photo",
];
const ALL = FEATURE_GROUPS.flatMap((g) => g.items);
const ITEMS = PICKED.map((t) => ALL.find((f) => f.title === t)).filter((f): f is Feature => f !== undefined);

/** A band of features that scrolls without end where the black hero meets the
 *  grey page. It stops under the pointer, on keyboard focus, and for people
 *  who ask for less motion. The second copy only fills the loop. */
export default function FeatureRun() {
  return (
    <nav className="frun" aria-label="Main features">
      <div className="frun__track">
        {[false, true].map((copy) => (
          <ul key={String(copy)} aria-hidden={copy || undefined}>
            {ITEMS.map((f) => (
              <li key={f.title}>
                {f.hard ? (
                  <a href={f.href} tabIndex={copy ? -1 : undefined}>
                    {f.title}
                  </a>
                ) : (
                  <Link href={f.href} tabIndex={copy ? -1 : undefined}>
                    {f.title}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </nav>
  );
}
