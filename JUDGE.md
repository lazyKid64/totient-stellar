# A 3-minute tour

Totient lets a Stellar contract check a Google sign-in itself. The clearest use is a **crowd drop**: one public link that pays a whole crowd, one share per Google account, with no wallet.

Everything here runs on Stellar testnet with free test XLM.

## With a Google account (2 minutes)

1. Open [/drop](https://totient-stellar.vercel.app/drop) and pick an open drop.
2. Press **Sign in with Google to claim**. Only your account number is used: no email, name or photo.
3. Press **Claim**. The XLM lands in your Totient Account. You had no wallet and paid no fee.
4. Press **Try to claim again**. You are refused, and so you would be from any other browser.
5. At [/app#break](https://totient-stellar.vercel.app/app#break), replay your own sign-in and signatures. The contract refuses them.

## Without signing in (1 minute)

1. Open [/lab](https://totient-stellar.vercel.app/lab) and run an attack. It sends a forged Google token to the real login rules on testnet, and links the transaction that refused it. There are 15.
2. Open [/check](https://totient-stellar.vercel.app/check) and paste a sign-in transaction. Your browser verifies Google's signature again, without trusting our server.

## Where to look in the code

| Question | File |
| :--- | :--- |
| How is Google's signature checked in a contract? | [`contracts/libs/rs256`](contracts/libs/rs256/src/lib.rs), [`contracts/libs/jwt`](contracts/libs/jwt/src/lib.rs) |
| What stops a second claim? | [`claim` in `contracts/drop`](contracts/drop/src/lib.rs) |
| How does another contract use Totient? | [`contracts/guestbook`](contracts/guestbook/src/lib.rs), [the guide](docs/INTEGRATE.md) |
| What is tested? | [`contracts/tests`](contracts/tests/tests), [`web/e2e`](web/e2e/app.e2e.test.ts) |

## Run it yourself

```bash
cd web && npm ci && npm run demo     # the app, on the live testnet contracts
cd contracts && cargo test --workspace   # the contract tests
```

## What is not finished

It is an unaudited beta on testnet. Our team holds all three keys that post Google's public keys on chain, your Google account number is public in the sign-in transaction, and one person can own several Google accounts. The full list is in the [README](README.md#what-is-not-finished).
