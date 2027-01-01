import Link from "next/link";
import SessionLink from "@/components/SessionLink";
import { NETWORK_NAME, CONTRACTS, contractUrl } from "@/lib/config";

/** `flush` joins a page that already ends in black. */
export default function Footer({ flush = false }: { flush?: boolean }) {
  return (
    <footer className={`foot-band on-night${flush ? " is-flush" : ""}`}>
      <div className="wrap foot">
        <div>
          <b className="hd" style={{ fontSize: 22 }}>
            Totient
          </b>
          <p className="muted" style={{ margin: 0, maxWidth: "34ch" }}>
            Google sign-in that a Stellar contract checks itself.
          </p>
        </div>
        <nav aria-label="Product">
          <b>Product</b>
          <SessionLink />
          <a href="/drop">Crowd drop</a>
          <Link href="/wallet">Smart wallet</Link>
          <a href="/cashout">Cash out</a>
          <Link href="/badge">Badge</Link>
          <Link href="/private">Private sign-in</Link>
          <Link href="/account">Account and gifts</Link>
          <Link href="/poll">Poll</Link>
          <Link href="/features">All features</Link>
        </nav>
        <nav aria-label="Build">
          <b>Build</b>
          <Link href="/build">Contract builder</Link>
          <a href="https://github.com/lazyKid64/totient-stellar/blob/main/docs/INTEGRATE.md">Integration guide</a>
          <Link href="/fees">Fees and limits</Link>
          <a href="https://github.com/lazyKid64/totient-stellar">GitHub</a>
        </nav>
        <nav aria-label="Verify">
          <b>Verify</b>
          <Link href="/trust">Key registry</Link>
          <Link href="/lab">Attack Lab</Link>
          {/* A full page load, so /check gets its own policy that may reach Google. */}
          <a href="/check">Check a login</a>
          <a href={contractUrl(CONTRACTS.login)}>Login contract</a>
        </nav>
        <div className="foot__end">
          <p>
            Running on {NETWORK_NAME}. Unaudited beta. Not affiliated with Google. <Link href="/privacy">Privacy policy</Link>
          </p>
          <a className="netbadge" href="https://stellar.org" target="_blank" rel="noreferrer" aria-label="Built on Stellar">
            <span>Built on</span>
            <b>Stellar</b>
          </a>
        </div>
      </div>
    </footer>
  );
}
