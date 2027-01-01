# Security

Totient is an unaudited beta on Stellar testnet. Do not use it for anything of value.

## What you have to trust

- **Google**, as with any Google sign-in. Google could sign a token for any account.
- **The key attesters.** A contract cannot fetch Google's public keys, so attesters post them. A key needs 2 of 3 attesters and a public delay, in which any attester can veto it. **Today the team holds all three attester keys.** Two of them together could approve a fake key and, after the delay, sign in as anyone.
- **The delay on this testnet is 10 minutes**, so that a demo can start the same day. A real deployment should use hours.

You do not have to trust the website or the relayer. The relayer pays fees and can refuse to send something, but every contract checks the user's own signature.

## What the login contract checks

A login must pass every rule, or nothing is written. Each rule has its own error code.

| Rule | Check |
| --- | --- |
| 1-2 | At most 2048 bytes, three parts, one valid base64url form |
| 3 | `alg` is RS256, and no header can point to another key |
| 4 | Strict JSON: no repeated keys, limited depth, valid UTF-8 |
| 5 | The key is active in the registry |
| 6-9 | The RS256 signature: the whole padded block is rebuilt and compared, never parsed |
| 10-11 | Issued by Google, for this app |
| 12 | Not expired, not from the future, valid for at most an hour |
| 13 | It names an account |
| 14 | Its nonce names this network, this contract and this browser key |
| 15 | The session ends within the hour and before the token |
| 16 | The token was not used before |
| 17 | The identity is a hash of the issuer, the app and the account number |
| 18 | Every later action: an open session, the next sequence number and a signature for this exact action and contract |

The [Attack Lab](contracts/lab) runs 15 forged tokens against the live contract, and anyone can run them from the site.

## Known limits

- **Public account number.** A login transaction contains the Google token, so Google's account number (`sub`) is public. There is no email, name or photo in it. Users are pseudonymous, not anonymous. A zero-knowledge proof of the token would fix this.
- **One Google account is not one person.** Votes resist fakes only as far as Google accounts do.
- **Lost Google account.** Only a linked wallet can then withdraw from a Totient Account, and links last 90 days.
- **Pause.** One attester can pause the registry, which stops sign-ins and freezes the account contract until two attesters agree to unpause it.
- **Script injected in the page** could sign while the page is open. The key cannot be copied out of the browser, a session lasts at most an hour, and linking a wallet always takes a new Google sign-in.
- **Spending limits without Redis.** The relayer's limits are in memory unless Redis is set up, so they are weaker on a host with several instances.

Totient Account limits: 100 XLM per identity, 50 per session and 10,000 in total.

## How it is tested

- Contract tests for every rule and every contract, with real RS256 tokens: `cargo test` in `contracts/`.
- Wycheproof's RSA signature vectors for the RS256 library.
- An end-to-end test of the real app and relayer on testnet: `tools/e2e.sh`.

## Reporting

Please open a GitHub issue that asks for a private channel, and leave the details out of it.
