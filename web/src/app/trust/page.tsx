import Link from "next/link";
import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import KeyWatch from "./KeyWatch";
import Trust from "./Trust";

export const metadata = { title: "Who you are trusting · Totient" };

export default function TrustPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · key registry`}
      title="Who you are trusting"
      intro={
        <>
          The chain can&apos;t fetch Google&apos;s public keys itself, so attesters post them. A key becomes usable only after enough
          attesters agree and a public delay passes, during which any attester can veto it. Everything else is checked on chain.
        </>
      }
    >
      <Trust />
      <div style={{ marginTop: 24 }}>
        <KeyWatch />
      </div>
      <div className="panel" style={{ marginTop: 24 }}>
        <section className="card">
          <h2 className="hd" style={{ fontSize: 20, margin: "0 0 12px" }}>
            Known limits, and what comes next
          </h2>
          <dl className="kv limits">
            <dt>Privacy</dt>
            <dd>
              No email, name or photo is ever on chain, but Google&apos;s account number (<span className="mono">sub</span>) is in each
              login transaction, and Google uses the same number for every app. Identities are pseudonymous, not anonymous. The{" "}
              <Link href="/private">private sign-in</Link> proves the token in zero knowledge instead, so <span className="mono">sub</span>{" "}
              never appears on chain.
            </dd>
            <dt>Key attesters</dt>
            <dd>
              The chain can&apos;t fetch Google&apos;s keys, so people attest them. The registry needs 2 of 3 attesters, a public delay with
              vetoes (shown live above: only 10 minutes on this testnet, so the demo could start the same day; a real deployment should use
              hours), and 48 hours&apos; notice before the attester set or admin can change. Any one attester can pause the registry in an
              emergency. For now the Totient team holds all three attester keys, so the quorum shows the mechanism, not yet independent
              people: acting together, the three key holders could approve a fake key and, after the delay, sign in as any user. Google,
              like every Google sign-in system, could also sign a token for any account. Next: independent attesters, and an admin that is
              itself a multi-signature account.
            </dd>
            <dt>Session keys</dt>
            <dd>
              A session lasts at most an hour, and its key can&apos;t be read out of the browser. Injected script could still sign with it
              while the page is open, so linking a wallet needs a fresh Google sign-in for that wallet: a stolen session can act for an
              hour, but can&apos;t take over the account.
            </dd>
            <dt>One account, one vote</dt>
            <dd>
              One identity per Google account is not proof of personhood: one person can own several accounts. Polls here are
              Sybil-resistant only as far as Google accounts are.
            </dd>
            <dt>Relayer</dt>
            <dd>
              Users without a wallet rely on a relayer to pay fees. It can refuse to send, but can&apos;t change or forge an action, and it
              has per-account limits and a daily fee budget. Anyone can call the contracts directly instead.
            </dd>
            <dt>Upgrades</dt>
            <dd>
              These contracts have no upgrade function, so nobody can change their code, not even us. Fixes ship as new contracts.
              Identities are the same in every version, so apps keep their users when they move to a new one.
            </dd>
          </dl>
        </section>
      </div>
    </Page>
  );
}
