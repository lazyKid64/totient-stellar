# Security

Totient is an unaudited beta on Stellar testnet. Do not use it for anything of value.

## What you have to trust

- **Google**, as with any Google sign-in. Google could sign a token for any account.
- **The key attesters.** A contract cannot fetch Google's public keys, so attesters post them. A key needs 2 of 3 attesters and a public delay, in which any attester can veto it. **Today the team holds all three attester keys.** Two of them together could approve a fake key and, after the delay, sign in as anyone.
- **The delay on this testnet is 10 minutes**, so that a demo can start the same day. A real deployment should use hours. Someone has to run [`tools/attest.py`](tools/attest.py) when Google changes its keys.

You do not have to trust the relayer. It pays fees and can refuse to send something, but every contract checks the user's own signature. The website's code does run in your browser, so a hacked site could sign as you while your session is open.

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

## Private sign-in

A separate contract, [`private-login`](contracts/private-login), takes a zero-knowledge proof of the Google token instead of the token. The [circuit](circuits/private-login) describes exactly what a proof shows.

**What you have to trust, besides the list above**

- **The circuit and the proof system.** A mistake in either could let someone forge a login. Nobody has audited the circuit, and the [verifier library](https://github.com/NethermindEth/rs-soroban-ultrahonk) was audited in an earlier version, without the zero-knowledge mode that we use. Nobody should use it for anything of value before an audit.
- **The Ignition ceremony of 2020**, whose points the proofs use. It is safe if one of its 176 participants was honest. There is no setup of our own, so no secret of ours can forge a proof.
- **The salt service, for privacy only.** It is part of our web server. It sees the token when you sign in, and its key can match private identities with account numbers. It cannot sign in as anyone, give one account two identities, or hand you a wrong number without your browser noticing.

**What it does not hide:** that someone signed in at that time, with which of Google's keys, and everything that the same private identity does afterwards.

**If the salt key is lost,** nobody can sign in privately again, and it can't be replaced in this contract. **If it leaks,** the private identities can be unmasked, but no login can be forged.

## Smart wallet and passkey

- **Google alone controls a new wallet.** Until you add a passkey, whoever can sign in with your Google account can spend from it. So could two attesters with a fake key.
- **Once a passkey is set, every approval needs it,** except a request to remove it. The wallet contract checks the WebAuthn signature itself: it must cover this exact approval, and the device must have verified the person.
- **Losing the passkey:** the Google login can ask for its removal. That takes three days, anyone can see the request, and the passkey can cancel it.
- **Losing the Google account:** nothing else can open the wallet, and the money in it stays there. A passkey is a second key, not a spare one.
- **No limits.** Unlike the Totient Account, the wallet contract has no cap on what it holds, and the registry's pause does not stop sessions that are already open.
- **What you approve** is a hash. The browser shows the payment, so a hacked site could show one payment and ask for another.

## List payouts

- **A link is money.** Whoever opens a link first and signs in gets that row. Links hold their key after the `#`, which browsers do not send to servers, but the sender's file holds all of them.
- **What the sender must trust:** the website's code, which makes the keys in their browser. The contract never sees emails or phone numbers.
- **What a person must trust:** nothing about the sender is checked, and the payout's name is text they typed. The money is locked before any link works, and the sender can't take it back before the end.
- **A list that adds up to more than was locked** pays until the money runs out. It can't touch another payout's money.
- **The sender learns** the wallet address of each person who claims, and so can see what that wallet does on the public chain.

## Sponsored fees and cash out

- **Sponsored fees.** The relayer wraps a transaction that your wallet already signed. It can't change it, and it pays only for calls to Totient's contracts.
- **The anchor is another company.** Once a payment reaches it, Totient can't get it back. The site uses Stellar's public test anchor only, pays at most 10 each time, and never sees what you type in the anchor's form.

## Known limits

- **Public account number.** A login transaction contains the Google token, so Google's account number (`sub`) is public. There is no email, name or photo in it. Users are pseudonymous, not anonymous. The [private sign-in](#private-sign-in) hides it.
- **One Google account is not one person.** Votes resist fakes only as far as Google accounts do.
- **Lost Google account.** Only a linked wallet can then withdraw from a Totient Account, and links last 90 days.
- **Pause.** One attester can pause the registry, which stops sign-ins and freezes the account contract until two attesters agree to unpause it.
- **Script injected in the page** could sign while the page is open. The key cannot be copied out of the browser, a session lasts at most an hour, and linking a wallet always takes a new Google sign-in.
- **List payouts and a live SDP server.** SDP's own code accepts the files we export, but nobody has run both together.
- **Spending limits without Redis.** The relayer's limits are in memory unless Redis is set up, so they are weaker on a host with several instances.

Totient Account limits: 100 XLM per identity, 50 per session and 10,000 in total. A crowd drop or a list payout holds at most 1,000 XLM or 1,000 USDC.

## How it is tested

- Contract tests for every rule and every contract, with real RS256 tokens: `cargo test` in `contracts/`.
- Wycheproof's RSA signature vectors for the RS256 library.
- For the private sign-in, forged tokens against the circuit (`npx vitest run src/lib/zk` in `web/`) and damaged, stolen and reused proofs against the contract.
- An end-to-end test of the real app and relayer on testnet: `tools/e2e.sh`.

## Reporting

Please open a GitHub issue that asks for a private channel, and leave the details out of it.
