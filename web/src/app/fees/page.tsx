import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";

export const metadata = { title: "Fees and limits · Totient" };

// Measured on Stellar testnet on 1 January 2027, by the end-to-end test
// (tools/e2e.sh): what each transaction was charged, and the instructions it
// declared. First use of a storage entry costs more, so some have a range.
const COSTS: [string, string, string][] = [
  ["Sign in: the whole Google token, RS256 included", "39.5 million", "0.025 – 0.050"],
  ["Private sign-in: the whole zero-knowledge proof", "123.3 million", "0.007 – 0.182"],
  ["Vote in a poll", "2.5 million", "0.015 – 0.036"],
  ["Sign the guestbook", "2.4 million", "0.040 – 0.057"],
  ["Send XLM to a wallet", "3.5 million", "0.002"],
  ["Pay another Google account", "3.4 million", "0.016"],
  ["Make a gift link", "3.6 million", "0.036 – 0.053"],
  ["Claim a gift", "4.4 million", "0.001"],
  ["Make a crowd drop (the sender pays)", "0.9 million", "0.084"],
  ["Claim a share of a crowd drop", "4.3 million", "0.016 – 0.031"],
  ["Get a badge", "2.3 million", "0.020 – 0.037"],
  ["Create a smart wallet", "1.6 million", "0.034"],
  ["Send USDC from a smart wallet", "2.6 million", "0.001"],
  ["Claim a share of a USDC drop", "2.7 million", "0.038"],
  ["Make a list payout", "1.0 million", "0.088"],
  ["Claim from a list payout", "4.4 million", "0.028"],
  ["Open a company vote", "2.6 million", "0.063"],
  ["Cast an invited vote", "3.6 million", "0.025"],
  ["Sign out", "1.7 million", "0.001"],
];

const LIMITS: [string, string][] = [
  [
    "Not a chain account",
    "A Totient identity is checked by contracts that call authorize. It signs no transactions by itself. Users who want that can link a wallet.",
  ],
  [
    "Identities are linkable",
    "In the normal sign-in the token is public, so one Google account maps to one identity across contracts. Totient asks only for the openid scope, so no email, name or photo is ever on chain. Private sign-in hides the account number too.",
  ],
  [
    "Attesters are trusted for keys",
    "Google publishes its keys over the web, which the chain can't read. The quorum, the public delay, vetoes and key expiry limit the damage; they don't remove it.",
  ],
  ["One vote per Google account", "This raises the cost of fake votes. It is not proof of personhood: new Google accounts are cheap."],
  [
    "Relayer for wallet-less users",
    "Transactions from users without a wallet come from one relayer address that pays the fee. It also pays for transactions your own wallet signs, up to 10 an hour per wallet; past that your wallet pays. It can refuse service, but it cannot forge a login or a vote: the contract checks every signature.",
  ],
  ["Google only", "Other providers (Apple, Microsoft) use the same RS256 flow and could be added as more issuers."],
];

export default function FeesPage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · fees and limits`}
      title="What it costs, and what it can't do"
      intro={
        <>
          The login contract does the RSA-2048 arithmetic itself, in Rust. Stellar checks SHA-256 and ed25519 for it. Every number below was
          measured on testnet, not estimated.
        </>
      }
    >
      <div style={{ display: "grid", gap: 24 }}>
        <div className="panel">
          <section className="card" style={{ padding: 0, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "var(--muted)", fontSize: 12 }}>
                  <th style={th}>Transaction</th>
                  <th style={th}>CPU instructions</th>
                  <th style={{ ...th, textAlign: "right" }}>Fee in XLM</th>
                </tr>
              </thead>
              <tbody>
                {COSTS.map(([what, work, fee]) => (
                  <tr key={what} style={{ borderTop: "1px solid var(--line)" }}>
                    <td style={td}>{what}</td>
                    <td style={{ ...td, color: "var(--muted)" }}>{work}</td>
                    <td style={{ ...td, textAlign: "right" }} className="mono">
                      {fee}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          A transaction may use 400 million instructions, so a login takes about a tenth of that. The relayer pays these fees, which include
          the rent for anything stored.
        </p>
        <section className="card">
          <h2 className="hd">Honest limits</h2>
          <dl className="rows">
            {LIMITS.map(([t, d]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </Page>
  );
}

const th: React.CSSProperties = { padding: "14px 18px", fontWeight: 600 };
const td: React.CSSProperties = { padding: "14px 18px" };
