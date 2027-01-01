import Link from "next/link";
import AppBar from "@/components/AppBar";
import Footer from "@/components/Footer";
import Ribbon from "@/components/Ribbon";
import DevPicker from "./home/DevPicker";
import CheckRing from "./home/CheckRing";
import FeatureRun from "./home/FeatureRun";
import LiveStats from "./home/LiveStats";
import Button from "@/components/ui/button";
import { FEATURE_COUNT } from "@/lib/features";

function Go({ children }: { children: string }) {
  return (
    <span className="prod__go">
      {children}
      <svg width="16" height="22" viewBox="0 0 16 22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M2 11h11M9 7l4 4-4 4" />
      </svg>
    </span>
  );
}

const ATTACKS = [
  ["Forged padding", "the signature does not match"],
  ["Unsigned token", "the token's alg is not RS256"],
  ["Token for another app", "the token was issued to another app"],
  ["Same token twice", "this token was already used"],
];

export default function Home() {
  return (
    <div className="stage">
      <AppBar overlay />
      <main>
        <section className="hero on-night">
          <div className="night-bg" aria-hidden="true">
            <Ribbon />
          </div>
          <div className="wrap">
            <h1>
              Login,
              <br />
              proven on chain
            </h1>
            <p>
              Sign in with Google. A Stellar contract checks the signature itself, so any contract can trust who you are. No wallet, no seed
              phrase.
            </p>
            <div className="row">
              <Button size="lg" href="/app">
                Sign in with Google
              </Button>
              <Button size="lg" variant="dark" href="/drop">
                Claim a crowd drop
              </Button>
            </div>
          </div>
          <div className="wrap">
            <LiveStats />
          </div>
          <FeatureRun />
        </section>

        <div className="wrap">
          <section className="sec" aria-labelledby="h-checks">
            <div className="sec__ring">
              <div>
                <h2 id="h-checks">Five checks behind every Google sign-in.</h2>
                <p>
                  Each normal sign-in runs through all five inside the contract, in one transaction. If any one fails, nothing is written.
                </p>
                <p>Drag the ring to turn it, or pick a check.</p>
                <Button variant="dark" href="/features" style={{ marginTop: 28 }}>
                  {`See all ${FEATURE_COUNT} features`}
                </Button>
              </div>
              <CheckRing />
            </div>
          </section>

          <section className="sec" aria-labelledby="h-use">
            <div className="sec__head">
              <h2 id="h-use">Your Google account, now useful on Stellar.</h2>
              <p>Sign in, hold XLM and send it to people who have never owned a wallet.</p>
            </div>
            <div className="trio">
              <Link className="prod" href="/drop">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>One link, whole crowd</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    1 <small>XLM each</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>First claim</span>
                    <span className="yes">paid</span>
                  </div>
                  <div className="prod__row">
                    <span>Same account again</span>
                    <span className="no">refused</span>
                  </div>
                  <div className="prod__row">
                    <span>Wallet needed</span>
                    <span className="yes">none</span>
                  </div>
                  <span className="fake end">Claim my 1 XLM</span>
                </div>
                <h3>Pay a crowd with one link</h3>
                <p>Put the QR code on a poster. Each Google account gets one share, and the contract refuses a second claim.</p>
                <Go>Open a crowd drop</Go>
              </Link>
              <Link className="prod" href="/drop">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Pay in dollars</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    5 <small>USDC each</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>Locked by the contract</span>
                    <span className="yes">✓</span>
                  </div>
                  <div className="prod__row">
                    <span>Share per Google account</span>
                    <span>one</span>
                  </div>
                  <div className="prod__row">
                    <span>Paid into</span>
                    <span>smart wallet</span>
                  </div>
                  <span className="fake end">Claim my 5 USDC</span>
                </div>
                <h3>Drop USDC on a crowd</h3>
                <p>The same link and the same one-share rule, paid in dollars. People can claim before they have ever made a wallet.</p>
                <Go>Make a USDC drop</Go>
              </Link>
              <Link className="prod" href="/wallet">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Smart wallet</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    25 <small>USDC</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>Owned by</span>
                    <span>your Google account</span>
                  </div>
                  <div className="prod__row">
                    <span>Cash out</span>
                    <span>through an anchor</span>
                  </div>
                  <div className="prod__row">
                    <span>Network fee</span>
                    <span>0 XLM</span>
                  </div>
                  <span className="fake end">Send USDC</span>
                </div>
                <h3>Hold and send USDC</h3>
                <p>
                  A real Stellar address that your Google account controls. Sending is free for you, and a test anchor shows how to cash
                  out.
                </p>
                <Go>Open your wallet</Go>
              </Link>
              <Link className="prod" href="/wallet">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Passkey</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    2 <small>keys</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>Google login</span>
                    <span className="yes">✓</span>
                  </div>
                  <div className="prod__row">
                    <span>Face or fingerprint</span>
                    <span className="yes">✓</span>
                  </div>
                  <div className="prod__row">
                    <span>Stolen Google login alone</span>
                    <span className="no">refused</span>
                  </div>
                  <span className="fake end">Add a passkey</span>
                </div>
                <h3>Add your face as a second key</h3>
                <p>Nothing leaves the wallet without your passkey. If you lose it, your Google login can remove it after three days.</p>
                <Go>Add a passkey</Go>
              </Link>
              <Link className="prod" href="/badge">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Badge</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    #12 <small>yours</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>Per Google account</span>
                    <span className="yes">one</span>
                  </div>
                  <div className="prod__row">
                    <span>Sell or move it</span>
                    <span className="no">impossible</span>
                  </div>
                  <div className="prod__row">
                    <span>Other contracts can check</span>
                    <span className="yes">✓</span>
                  </div>
                  <span className="fake end">Get my badge</span>
                </div>
                <h3>Get a badge nobody can sell</h3>
                <p>One per Google account. Any Stellar contract can check it before an airdrop or a vote.</p>
                <Go>Get your badge</Go>
              </Link>
              <Link className="prod" href="/fees">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Your own wallet</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    0 <small>XLM fee</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>You sign</span>
                    <span className="yes">Freighter</span>
                  </div>
                  <div className="prod__row">
                    <span>Totient pays the fee</span>
                    <span className="yes">✓</span>
                  </div>
                  <div className="prod__row">
                    <span>Changes your transaction</span>
                    <span className="no">never</span>
                  </div>
                  <span className="fake end">Sign in your wallet</span>
                </div>
                <h3>Keep your wallet, skip the fee</h3>
                <p>Sign with your own wallet and our relayer pays the network fee, within daily limits.</p>
                <Go>See fees and limits</Go>
              </Link>
              <Link className="prod prod--wide" href="/private">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Private sign-in</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    0 <small>account numbers on chain</small>
                  </span>
                  <hr />
                  <div className="prod__row">
                    <span>Signed by Google</span>
                    <span className="yes">proven</span>
                  </div>
                  <div className="prod__row">
                    <span>One vote per account</span>
                    <span className="yes">proven</span>
                  </div>
                  <div className="prod__row">
                    <span>Which account</span>
                    <span>hidden</span>
                  </div>
                  <span className="fake end">Sign in privately</span>
                </div>
                <h3>Sign in without showing who you are</h3>
                <p>Your browser proves that Google signed you in. The contract checks the proof and never sees your account number.</p>
                <Go>Try private sign-in</Go>
              </Link>
              <Link className="prod" href="/app">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Checked by the contract</span>
                    <span className="yes">passed</span>
                  </div>
                  <hr />
                  {["Google's key is active", "RS256 signature", "Issuer and audience", "Bound to this session", "Token used once"].map(
                    (t) => (
                      <div key={t} className="prod__row">
                        <span>{t}</span>
                        <span className="yes">✓</span>
                      </div>
                    ),
                  )}
                  <span className="fake end">Continue with Google</span>
                </div>
                <h3>Sign in without a wallet</h3>
                <p>One tap, one transaction. Your session key stays in your browser.</p>
                <Go>Sign in</Go>
              </Link>
              <Link className="prod" href="/account">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Your balance</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    25 <small>XLM</small>
                  </span>
                  <hr />
                  <span>Send to</span>
                  <span className="field">G... address or Google ID</span>
                  <span className="field">5 XLM</span>
                  <span className="fake end">Send without wallet</span>
                </div>
                <h3>Hold and send XLM</h3>
                <p>A Totient Account belongs to your Google identity. Up to 100 test XLM while in beta.</p>
                <Go>Open your account</Go>
              </Link>
              <Link className="prod" href="/account#gift-h">
                <div className="prod__ui" aria-hidden="true">
                  <div className="prod__row">
                    <span>Gift link</span>
                    <span>Example</span>
                  </div>
                  <span className="prod__big">
                    5 <small>XLM</small>
                  </span>
                  <span className="field">totient/claim#k=c476…9e4e</span>
                  <hr />
                  <div className="prod__row">
                    <span>Opened by your friend</span>
                    <span className="yes">✓</span>
                  </div>
                  <div className="prod__row">
                    <span>Signed in with Google</span>
                    <span className="yes">✓</span>
                  </div>
                  <span className="fake end">Claim 5 XLM</span>
                </div>
                <h3>Gift XLM with a link</h3>
                <p>They sign in with Google to claim it. Nobody does? Take it back.</p>
                <Go>Make a gift link</Go>
              </Link>
            </div>
          </section>

          <section className="sec" aria-labelledby="h-dev">
            <div className="sec__head">
              <h2 id="h-dev">Your contract, with Google sign-in built in.</h2>
              <p>One call gives you a verified identity. You never touch a token.</p>
            </div>
            <DevPicker />
          </section>

          <section className="sec" aria-labelledby="h-lab">
            <div className="slab">
              <div>
                <h2 id="h-lab">Go ahead, try to break it.</h2>
                <p>The Attack Lab sends 15 forged tokens to the live contract. Run any of them and watch the chain say no.</p>
                <Button href="/lab">Run an attack</Button>
              </div>
              <ul className="tries">
                {ATTACKS.map(([t, why]) => (
                  <li key={t}>
                    <span>{t}</span>
                    <span className="no">refused</span>
                    <small>{why}</small>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="sec" aria-labelledby="h-trust">
            <div className="two">
              <div>
                <h2 id="h-trust">Keys you can watch.</h2>
                <p className="muted" style={{ margin: "20px 0 30px", maxWidth: "46ch" }}>
                  The chain can&apos;t fetch Google&apos;s keys, so attesters post them. That is the one step you trust, and it happens
                  slowly and in public.
                </p>
                <Button variant="dark" href="/trust">
                  See the key registry
                </Button>
              </div>
              <dl className="keys">
                <div>
                  <dt>2 of 3 must agree</dt>
                  <dd>No single attester can add a key.</dd>
                </div>
                <div>
                  <dt>A public wait</dt>
                  <dd>Every new key waits before it works, and any attester can veto it.</dd>
                </div>
                <div>
                  <dt>Honest for now</dt>
                  <dd>Our team still holds all three attester keys. Independent attesters come next.</dd>
                </div>
              </dl>
            </div>
          </section>
        </div>
        <section className="last on-night">
          <div className="night-bg" aria-hidden="true">
            <Ribbon />
          </div>
          <div className="wrap">
            <h2>Try it with your own Google account.</h2>
            <div className="row">
              <Button size="lg" href="/app">
                Sign in with Google
              </Button>
              <Button size="lg" variant="dark" href="/features">
                See every feature
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer flush />
    </div>
  );
}
