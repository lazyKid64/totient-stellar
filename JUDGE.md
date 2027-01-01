# A 3-minute tour

Totient lets a Stellar contract check a Google sign-in itself. The clearest use is a **crowd drop**: one public link that pays a whole crowd, one share per Google account, with no wallet.

Everything here runs on Stellar testnet with free test XLM.

## With a Google account (2 to 3 minutes)

1. Open [/drop](https://totient-stellar.vercel.app/drop) and pick an open drop.
2. Press **Sign in with Google to claim**. Only your account number is used: no email, name or photo.
3. Press **Claim**. The XLM lands in your Totient Account. You had no wallet and paid no fee.
4. Press **Try to claim again**. You are refused, and so you would be from any other browser.
5. Open [/private](https://totient-stellar.vercel.app/private) and sign in privately, then vote. Your browser proves that Google signed you in, and your account number stays off the chain.
6. At [/app#break](https://totient-stellar.vercel.app/app#break), replay your own sign-in and signatures. The contract refuses them.

## Without signing in (1 minute)

1. Open [/lab](https://totient-stellar.vercel.app/lab) and run an attack. It sends a forged Google token to the real login rules on testnet, and links the transaction that refused it. There are 15.
2. Open [/check](https://totient-stellar.vercel.app/check) and paste a sign-in transaction. Your browser verifies Google's signature again, without trusting our server.

## If you have more time

- [/wallet](https://totient-stellar.vercel.app/wallet): your own Stellar address for USDC and XLM, controlled by your Google account. Add a passkey as a second key.
- [/payout](https://totient-stellar.vercel.app/payout): pay a list from a Stellar Disbursement Platform file, each person their own amount, and get a file back that the platform accepts.
- [/badge](https://totient-stellar.vercel.app/badge): one badge per Google account that can't be moved.
- [/cashout](https://totient-stellar.vercel.app/cashout): send USDC or XLM to Stellar's public test anchor. No real money moves.
- [/org](https://totient-stellar.vercel.app/org): a company vote, with one invite link per person.
- [/features](https://totient-stellar.vercel.app/features): everything else, in one sentence each.

## Where to look in the code

| Question | File |
| :--- | :--- |
| How is Google's signature checked in a contract? | [`contracts/libs/rs256`](contracts/libs/rs256/src/lib.rs), [`contracts/libs/jwt`](contracts/libs/jwt/src/lib.rs) |
| What stops a second claim? | [`claim` in `contracts/drop`](contracts/drop/src/lib.rs) |
| How does a list from the Stellar Disbursement Platform get paid? | [`contracts/payout`](contracts/payout/src/lib.rs), [`web/src/lib/payout.ts`](web/src/lib/payout.ts) |
| How does a Google account control a wallet, with a passkey? | [`contracts/wallet`](contracts/wallet/src/lib.rs), [`contracts/factory`](contracts/factory/src/lib.rs) |
| How does private sign-in work? | [the circuit](circuits/private-login/README.md), [`contracts/private-login`](contracts/private-login/src/lib.rs) |
| How does the wallet talk to an anchor? | [`web/src/lib/anchor.ts`](web/src/lib/anchor.ts) |
| How does another contract use Totient? | [`contracts/guestbook`](contracts/guestbook/src/lib.rs), [the guide](docs/INTEGRATE.md) |
| What is tested? | [`contracts/tests`](contracts/tests/tests), [`web/e2e`](web/e2e/app.e2e.test.ts) |

## Run it yourself

```bash
cd web && npm ci && npm run demo     # the app, on the live testnet contracts
cd contracts && cargo test --workspace   # the contract tests
```

## What is not finished

It is an unaudited beta on testnet. Our team holds all three keys that post Google's public keys on chain, your Google account number is public in a normal sign-in, and one person can own several Google accounts. Private sign-in hides the number, but only its own poll uses it, and its circuit is unaudited. Cash out works with a test anchor only. The full list is in the [README](README.md#what-is-not-finished).
