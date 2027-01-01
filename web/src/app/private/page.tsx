import Page from "@/components/Page";
import { CONTRACTS, contractUrl, NETWORK_NAME, SOURCE_URL } from "@/lib/config";
import PrivateSignIn from "./PrivateSignIn";

export const metadata = {
  title: "Private sign-in · Totient",
  description: "Sign in to a Stellar contract with Google, without putting your Google account number on chain.",
};

const SEEN: [string, string, string][] = [
  ["Your Google account number", "public", "hidden"],
  ["Google's signed token", "public", "hidden, only proven"],
  ["Your identity on chain", "computable from your account number", "needs a secret number to compute"],
  ["Which Google key signed, and when the session ends", "public", "public"],
  ["Your session key, votes and their times", "public", "public"],
];

const PROVEN = [
  "Google's key from the on-chain registry signed the token (RSA-2048, SHA-256).",
  "Google made the token for Totient, and for this session key, contract and network.",
  "The session ends before the token does.",
  "The identity belongs to the account in the token. One account always gets the same one, so one account still has one vote.",
];

const LIMITS: [string, string][] = [
  [
    "Hidden from the chain, not from us",
    "Your browser sends the token to our server once, to get your secret number. We don't store or log it, but you trust us for that. Whoever holds the service's key can match private identities with account numbers. Nobody can sign in as you with it.",
  ],
  [
    "Your votes are linked to each other",
    "The same private identity votes each time, so its votes form one history. Only the person behind it is hidden.",
  ],
  ["Timing", "Someone who knows when you signed in can look for a login at that minute. The fewer people sign in, the better that works."],
  [
    "A separate identity",
    "The public and the private sign-in give you different identities. An app should accept one of them, or you could act twice.",
  ],
  ["Not audited", "The circuit, and the zero-knowledge mode of the verifier library, have had no independent audit. Keep this to testnet."],
  [
    "Google's exact format",
    "The circuit reads tokens as Google writes them today. If Google changes the order, private sign-in stops working until we update it.",
  ],
];

export default function PrivatePage() {
  return (
    <Page
      eyebrow={`${NETWORK_NAME} · private login contract`}
      title="Private sign-in"
      intro={
        <>
          Prove that Google signed you in, without showing who you are. Your browser turns Google&apos;s token into a zero-knowledge proof,
          and a Stellar contract checks the proof. Your account number never goes on chain.
        </>
      }
    >
      <PrivateSignIn />

      <section className="card fade" aria-labelledby="seen-h" style={{ marginTop: 24, overflowX: "auto" }}>
        <h2 id="seen-h" className="hd" style={{ fontSize: 22, margin: "0 0 14px" }}>
          What the whole world can see
        </h2>
        <table className="seen">
          <thead>
            <tr>
              <th scope="col">&nbsp;</th>
              <th scope="col">Normal sign-in</th>
              <th scope="col">Private sign-in</th>
            </tr>
          </thead>
          <tbody>
            {SEEN.map(([what, normal, hidden]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>{normal}</td>
                <td className={hidden === "public" ? undefined : "ok"}>{hidden}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card fade" aria-labelledby="proven-h" style={{ marginTop: 24 }}>
        <h2 id="proven-h" className="hd" style={{ fontSize: 22, margin: "0 0 14px" }}>
          What the proof shows
        </h2>
        <ul className="plain">
          {PROVEN.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="muted" style={{ margin: "14px 0 0", fontSize: 14 }}>
          Read the{" "}
          <a href={`${SOURCE_URL}/tree/main/circuits/private-login`} target="_blank" rel="noreferrer">
            circuit
          </a>{" "}
          or see the{" "}
          <a href={contractUrl(CONTRACTS.privateLogin)} target="_blank" rel="noreferrer">
            contract on the explorer
          </a>
          .
        </p>
      </section>

      <section className="card fade" aria-labelledby="limits-h" style={{ marginTop: 24 }}>
        <h2 id="limits-h" className="hd" style={{ fontSize: 22, margin: "0 0 14px" }}>
          What it does not do
        </h2>
        <dl className="kv limits">
          {LIMITS.map(([t, d]) => (
            <div key={t} style={{ display: "contents" }}>
              <dt>{t}</dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Page>
  );
}
