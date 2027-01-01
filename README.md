<p align="center">
  <a href="https://totient-stellar.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/totient-banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="logo/totient-banner-light.svg" />
    <img alt="Totient: Google sign-in verified on Stellar" src="logo/totient-banner-dark.svg" width="760" />
  </picture>
  </a>
</p>

<p align="center">
  <strong>One link. A whole crowd. One claim each. No wallet.</strong><br />
  Pay a room full of people on Stellar with a single public link: they sign in with Google, and a contract pays each account once.<br />
  Totient checks Google's RS256 signature inside a Stellar smart contract, so any contract can trust which Google account is acting.<br />
  <strong>Live on Stellar testnet.</strong>
</p>

<p align="center">
  <a href="https://totient-stellar.vercel.app"><strong>Open the app</strong></a> ·
  <a href="https://youtu.be/D6spKfHr9QU"><strong>Watch the demo video</strong></a> ·
  <a href="https://totient-stellar.vercel.app/drop"><strong>Crowd drop</strong></a> ·
  <a href="https://totient-stellar.vercel.app/wallet"><strong>Smart wallet</strong></a> ·
  <a href="https://totient-stellar.vercel.app/private"><strong>Private sign-in</strong></a> ·
  <a href="JUDGE.md"><strong>3-minute tour</strong></a> ·
  <a href="#how-to-run-it"><strong>Run it</strong></a> ·
  <a href="#feature-guide">Feature guide</a> ·
  <a href="#live-on-stellar-testnet">Contracts</a> ·
  <a href="docs/INTEGRATE.md">Integrate</a> ·
  <a href="SECURITY.md">Security</a>
</p>

<p align="center">
  <img alt="Live on Stellar testnet" src="https://img.shields.io/badge/Stellar-testnet_live-050505?style=flat-square&labelColor=141418&color=6fd3a0" />
  <img alt="Sign-in uses 39.5M CPU instructions" src="https://img.shields.io/badge/sign--in-39.5M_instructions-050505?style=flat-square&labelColor=141418&color=f2f2f2" />
  <img alt="Attack Lab: 15 of 15 refused" src="https://img.shields.io/badge/attack_lab-15%2F15_refused-050505?style=flat-square&labelColor=141418&color=6fd3a0" />
  <a href="https://github.com/lazyKid64/totient-stellar/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/lazyKid64/totient-stellar/actions/workflows/ci.yml/badge.svg" /></a>
</p>

> **Status:** an unaudited beta on **Stellar testnet**, built for Stellar Hacks: Full Orbit. It uses free test XLM, which has no value. See [what is not finished](#what-is-not-finished).

## Why Totient

Most people leave a web3 app at the "install a wallet, write down 12 words" step. Totient removes that step. A user signs in with the Google account they already have, and a Stellar contract verifies the sign-in itself: no identity oracle, no company server holding your keys, and no email or name on chain. When the user is ready for a wallet, they link it to the same identity and keep everything they did before.

People can use that one sign-in on testnet to do real things: claim a share of a [crowd drop](#1-crowd-drop), vote in polls and company votes (one vote per Google account), hold XLM in a **Totient Account** owned by their Google identity, pay other Google users or any `G...` address, and send or receive XLM through **gift links**, all without a wallet or fees. Any other Stellar contract can use the same sign-in with one call.

**Who it is for:** people who have a Google account but no wallet, and contract developers who need "one per person" without running a login server.

| | |
| :--- | :--- |
| **Network** | Stellar testnet |
| **What the user needs** | A Google account (`openid` scope only). A passkey is optional. |
| **Sign-in** | 39.5M CPU instructions, about a tenth of a transaction's limit, once per session |
| **Each action after that** | 1.7M to 4.4M instructions, signed by a browser session key |
| **Fees** | 0.001 to 0.063 XLM per action on testnet, paid by a relayer, also for people who sign with their own wallet |
| **Rules checked on chain** | 20 |
| **What you can do with it** | Crowd drops in XLM or USDC, list payouts from a Stellar Disbursement Platform file, a smart wallet with a passkey, badges, polls, company votes, a Totient Account, payments, gift links, a guestbook, wallet link, private sign-in with a zero-knowledge proof, and a cash-out demo with Stellar's test anchor |

## How to run it

The quickest way to try Totient is the [live site](https://totient-stellar.vercel.app). To run it on your own computer, you need [Node.js 22](https://nodejs.org) or later and a Google account. The contracts are already on testnet, so there is nothing to deploy.

```bash
git clone https://github.com/lazyKid64/totient-stellar
cd totient-stellar/web
npm ci
npm run demo
```

Open <http://localhost:3000> and press **Sign in with Google**. Keep port 3000: Google only accepts that address.

The first run makes a new testnet account to pay the fees, fills it with free test XLM and saves its key in `web/.env.local`, which git ignores. Everything works without other settings, except private sign-in. [`web/.env.example`](web/.env.example) lists the optional ones:

| Variable | What it is |
| --- | --- |
| `RELAYER_SECRET` | The testnet account that pays fees. `npm run demo` makes it. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional. Shared counters for the spending limits when several servers run. |
| `SALT_SECRET` | Only for private sign-in. It must match the key in the private login contract, so a copy of this site needs its own contract. |
| `RELAYER_DAILY_FEE`, `RELAYER_FLOOR` | Optional. The most the relayer spends in a day, and the balance at which it stops. |
| `RPC_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional. Another RPC server or Google client ID. |

### What to try

0. **Claim a crowd drop** at [/drop](https://totient-stellar.vercel.app/drop), then press "Try to claim again" and see the contract's rule refuse you.
1. **Sign in** at [/app](https://totient-stellar.vercel.app/app). The page shows each rule the contract checked and links to the transaction.
2. **Vote** at [/poll](https://totient-stellar.vercel.app/poll), then try to vote again.
3. **Press "Try to break it"** at [/app](https://totient-stellar.vercel.app/app). It replays your own token and signatures, and the contract refuses them.
4. **Send a gift** at [/account](https://totient-stellar.vercel.app/account): a link that anyone with a Google account can claim. Fund the account first with a testnet wallet: the picker offers [Varial](https://varialwallet.com) (formerly Freighter), xBull, Albedo, Rabet and Hana.
5. **Run an attack** at [/lab](https://totient-stellar.vercel.app/lab): 15 forged tokens, each refused by a different rule.
6. **Check a login yourself** at [/check](https://totient-stellar.vercel.app/check). Your browser verifies the public transaction with the keys Google publishes.
7. **Open your smart wallet** at [/wallet](https://totient-stellar.vercel.app/wallet): your own `C...` address for USDC and XLM. Add a passkey there as a second key.
8. **Get your badge** at [/badge](https://totient-stellar.vercel.app/badge), then ask for a second one.
9. **Sign in privately** at [/private](https://totient-stellar.vercel.app/private) and vote. Your browser makes the proof, which takes a few seconds on a computer.
10. **Pay a list** at [/payout](https://totient-stellar.vercel.app/payout): download the sample list, lock the total with a testnet wallet, and open one of the links.
11. **Cash out** at [/cashout](https://totient-stellar.vercel.app/cashout) with Stellar's test anchor. No real money moves, so don't type real bank details.

## Feature guide

Every feature below is live on Stellar testnet at [totient-stellar.vercel.app](https://totient-stellar.vercel.app).

| Feature | Try it | Main code |
| :--- | :--- | :--- |
| [1. Crowd drop](#1-crowd-drop) | [/drop](https://totient-stellar.vercel.app/drop) | [`drop`](contracts/drop/src/lib.rs) |
| [2. Google sign-in checked on chain](#2-google-sign-in-checked-on-chain) | [/app](https://totient-stellar.vercel.app/app) | [`login`](contracts/login/src/lib.rs), [`rs256`](contracts/libs/rs256/src/lib.rs), [`jwt`](contracts/libs/jwt/src/lib.rs) |
| [3. Session keys and signed actions](#3-session-keys-and-signed-actions) | any action after sign-in | [`authorize`](contracts/login/src/lib.rs), [`session.ts`](web/src/lib/session.ts) |
| [4. The fee relayer](#4-the-fee-relayer) | used by every walletless action | [`relayer.ts`](web/src/lib/relayer.ts), [`guard.ts`](web/src/lib/guard.ts) |
| [5. Polls](#5-polls-one-google-account-one-vote) | [/poll](https://totient-stellar.vercel.app/poll) | [`poll`](contracts/poll/src/lib.rs) |
| [6. Company votes](#6-company-votes-with-invite-links) | [/org](https://totient-stellar.vercel.app/org) | [`org`](contracts/org/src/lib.rs) |
| [7. Totient Account](#7-totient-account) | [/account](https://totient-stellar.vercel.app/account) | [`account`](contracts/account/src/lib.rs) |
| [8. Gift links](#8-gift-links) | [/account](https://totient-stellar.vercel.app/account) | [`gift.rs`](contracts/account/src/gift.rs) |
| [9. Account history](#9-account-history) | [/account](https://totient-stellar.vercel.app/account) | [`history.ts`](web/src/lib/history.ts) |
| [10. Wallet link](#10-wallet-link) | [/app](https://totient-stellar.vercel.app/app) | [`link_wallet`](contracts/login/src/lib.rs) |
| [11. Guestbook](#11-guestbook-a-second-app-built-on-totient) | [/guestbook](https://totient-stellar.vercel.app/guestbook) | [`guestbook`](contracts/guestbook/src/lib.rs) |
| [12. Key registry](#12-the-2-of-3-key-registry) | [/trust](https://totient-stellar.vercel.app/trust) | [`keys`](contracts/keys/src/lib.rs) |
| [13. Attack Lab](#13-attack-lab) | [/lab](https://totient-stellar.vercel.app/lab) | [`lab`](contracts/lab/src/lib.rs) |
| [14. Check a login yourself](#14-check-a-login-yourself) | [/check](https://totient-stellar.vercel.app/check) | [`txcheck.ts`](web/src/lib/txcheck.ts) |
| [15. Key watcher and public proof](#15-key-watcher-and-public-proof) | [/trust](https://totient-stellar.vercel.app/trust), [/verify](https://totient-stellar.vercel.app/verify) | [`keywatchread.ts`](web/src/lib/keywatchread.ts) |
| [16. Contract builder](#16-contract-builder) | [/build](https://totient-stellar.vercel.app/build) | [`presets.ts`](web/src/app/build/presets.ts) |
| [17. Badges](#17-badges) | [/badge](https://totient-stellar.vercel.app/badge) | [`badge`](contracts/badge/src/lib.rs) |
| [18. Sponsored fees for wallet users](#18-sponsored-fees-for-wallet-users) | any action signed in a wallet | [`relayer.ts`](web/src/lib/relayer.ts) |
| [19. Smart wallet](#19-smart-wallet) | [/wallet](https://totient-stellar.vercel.app/wallet) | [`wallet`](contracts/wallet/src/lib.rs), [`factory`](contracts/factory/src/lib.rs) |
| [20. Passkey as a second key](#20-passkey-as-a-second-key) | [/wallet](https://totient-stellar.vercel.app/wallet) | [`wallet`](contracts/wallet/src/lib.rs) |
| [21. USDC crowd drops](#21-usdc-crowd-drops) | [/drop](https://totient-stellar.vercel.app/drop) | [`drop.rs`](contracts/factory/src/drop.rs) |
| [22. Cash out through an anchor](#22-cash-out-through-an-anchor) | [/cashout](https://totient-stellar.vercel.app/cashout) | [`anchor.ts`](web/src/lib/anchor.ts) |
| [23. Private sign-in](#23-private-sign-in) | [/private](https://totient-stellar.vercel.app/private) | [circuit](circuits/private-login), [`private-login`](contracts/private-login/src/lib.rs) |
| [24. List payouts for the Stellar Disbursement Platform](#24-list-payouts-for-the-stellar-disbursement-platform) | [/payout](https://totient-stellar.vercel.app/payout) | [`payout`](contracts/payout/src/lib.rs), [`payout.ts`](web/src/lib/payout.ts) |

### 1. Crowd drop

**The problem.** Giveaways, classes and communities want to pay each person once, but one person can make a thousand wallets.

**What it does.** Lock XLM for a number of equal shares and get one public link and QR code for everyone. Each person signs in with Google and claims one share into their Totient Account, without a wallet or a fee. When the drop has ended, unclaimed shares go back to the wallet that paid for them.

**How it works.**
- `create` is called by the sender's wallet, and the contract takes the full amount at once. The sender can't take it back while the drop is open.
- `claim` calls `authorize` with the action `drop:claim:<number>`, records the identity it returns, and deposits the share for that identity in the account contract. A second claim from the same Google account is refused, from any browser.
- The link holds only the drop's number. Unlike a gift link, seeing it gives nobody more than their own share, so it can be posted in public.
- The relayer sends the claim but can't redirect it: the share goes to the identity that signed.
- `refund` works only after the end, once, and only pays the sender. Anyone can call it.
- Limits in this beta: 0.1 to 50 XLM each, up to 1,000 people and 1,000 XLM per drop, open for 10 minutes to 30 days.
- Honest limit: someone with several Google accounts can claim once with each. That is harder than making wallets, but it is not proof of one person.

**See it.** [Claim from the live demo drop](https://totient-stellar.vercel.app/drop#1), then press "Try to claim again". [A Google user with no wallet has already claimed a share](https://stellar.expert/explorer/testnet/tx/97cb7ac707a0aa0f2c2baf02795de5cb1094462d23eff813ab2c5106c0df4132).

### 2. Google sign-in checked on chain

**What it does.** You press "Continue with Google", pick an account, and you are signed in on Stellar. Only the `openid` scope is asked for, so Totient never sees your email, name or photo.

**How it works.**
- Google returns an ID token (a JWT) signed with RS256, that is RSA-2048 with SHA-256. The relayer passes it unchanged to `login` in the login contract.
- `jwt` parses the token strictly. Base64url must be in its single canonical form, JSON must be strict (no duplicate keys, depth at most 4, valid UTF-8), and dangerous headers such as `jku`, `jwk` and `x5u` are refused. This removes the "two parsers read the same token differently" class of bugs.
- The contract looks up Google's public key for the token's `kid` in the on-chain key registry.
- `rs256` verifies the signature. Stellar has no built-in RSA, so the arithmetic is written in Rust: it computes `sig^65537 mod n` and compares the result with the full 256-byte block it expects. It never parses the padding, which blocks the forgeries that padding parsers allow.
- The claims are checked next: the issuer is Google, the audience is Totient's client ID, the times are valid, and the `nonce` is a hash of the network, the login contract, the session key and its expiry. The nonce ties this one Google login to one browser key on one network.
- The nonce is stored as used, so the same token can never sign in twice. A session lasts at most 1 hour.
- Your identity is `SHA-256(issuer, client ID, Google sub)`: a stable 64-character ID that is the same every time you sign in.

### 3. Session keys and signed actions

**What it does.** After you sign in once, every vote, payment or message is signed silently in the background until the session ends.

**How it works.**
- Before sign-in, the browser makes an Ed25519 key with WebCrypto, marked non-extractable and stored in IndexedDB. Page scripts can ask it to sign, but nobody can copy the private key out. A browser without WebCrypto Ed25519 falls back to a key kept in that tab, and the page says so.
- Each action is signed over the network, the login contract, the calling contract, the action and a sequence number.
- The app's contract calls `authorize(...)`. The login contract makes sure the contract named in the call is really the one calling, so a signature made for the poll can't be used in the guestbook. The sequence number must be exactly the next one, so each signature works once.
- `authorize` returns the Google identity, and that is all an app ever needs.
- `logout` ends a session on chain.

### 4. The fee relayer

**What it does.** Pays the fees, so that people with no XLM can still use apps.

**How it works.**
- A Next.js API route signs the transaction with the relayer's key and sends it. The key exists only as a server secret.
- The relayer can't cheat: everything it submits is already signed by the user's session key, and the contract checks that signature. It can refuse to send something, but it can't change or forge it.
- Before paying, the server runs the same checks the contract will run and simulates the call, so bad requests cost nothing.
- Spending is limited by a same-origin check, per-IP, per-identity and global rate limits, a daily fee budget and a balance floor. With Redis set up, the counters hold across server instances, and the relayer refuses to pay if Redis fails. Without it, they are kept in memory.

### 5. Polls: one Google account, one vote

**What it does.** Vote in a public poll and share it with anyone by link or QR code. Each Google account votes once, so making more wallets doesn't give anyone more votes. Public polls are opened by the poll contract's admin; anyone can open their own with [company votes](#6-company-votes-with-invite-links).

**How it works.**
- `vote` calls `authorize` with the action `vote:<poll>:<option>` and records the vote under the identity it returns. A second vote from the same identity is refused.
- `vote_with_wallet` lets a linked wallet vote for the same identity, so voting through the wallet and through Google still counts once.
- Poll links carry a "return to" path, so people who open one come back to that poll after signing in.

### 6. Company votes with invite links

**What it does.** A company, club or team opens a vote and sends one invite link to each person, by copy, download, QR code or WhatsApp. Each person signs in with any Google account and votes once. The page shows turnout, a countdown and the result.

**How it works.**
- The organiser's browser makes one Ed25519 key pair per invite and builds a Merkle tree over the public keys. Only the 32-byte root goes on chain, for up to 1,024 invites.
- Each invite link carries its private key and Merkle proof in the URL `#fragment`, which browsers never send to a server.
- To vote, the browser sends the invite's public key and proof, the vote signed by the session key, and a signature by the invite key over this vote and this identity.
- The contract checks that the proof leads to the root, that neither the invite nor the Google identity has voted yet, and that the invite key signed for this exact identity. Because of that last check, someone who sees the transaction can't take the invite for themselves.
- Honest limits: votes are public, the organiser's name is text they typed, and the organiser, who makes all the links, could use unused ones. It suits team polls, not secret elections.

### 7. Totient Account

**What it does.** Hold test XLM with your Google identity instead of a seed phrase. Receive it through a share link, pay another Google user or any `G...` address, and withdraw with a linked wallet.

**How it works.**
- The account contract keeps a balance for each identity.
- `deposit` takes XLM from a wallet and credits it to an identity.
- `send` (to an address) and `transfer` (to another identity) need a session signature over the recipient and the amount, so the relayer can't change who gets paid or how much.
- `withdraw` works only from the wallet linked to that identity.
- During the beta, each identity can hold at most 100 XLM, each session can spend at most 50 XLM, and the whole contract can hold at most 10,000 XLM.

### 8. Gift links

**What it does.** Turn XLM into a link or QR code and send it to anyone, even someone with no crypto at all. They sign in with Google and the XLM lands in their Totient Account. You can take back an unclaimed gift, and links last from 1 hour to 30 days.

**How it works.**
- The sender's browser makes a one-off Ed25519 "link key" and puts its private half in the link's `#fragment`. The XLM is locked on chain under the public half, funded from a wallet or from the sender's Totient Account.
- To claim it, the receiver signs in, and the browser makes two signatures: the session key signs the claim, and the link key signs the receiver's identity.
- Because the link key signs the identity, nobody who sees the claim can redirect the gift to themselves.
- A used link can never be reused. Each sender can have at most 10 open gifts, and can list and cancel them on chain even if the link is lost.

### 9. Account history

**What it does.** Shows the deposits, payments, withdrawals and gifts for your account in one list.

**How it works.** The account contract publishes an event for every money movement. The web app reads that contract's events from the Stellar RPC server and rebuilds the list. The server keeps events for 7 days; older movements are still on any explorer.

### 10. Wallet link

**What it does.** When you are ready for a real wallet, link a Stellar wallet to your Google identity and keep everything you did before. You pick it from a list: Varial (formerly Freighter), xBull, Albedo, Rabet or Hana. Albedo and xBull need no extension. A linked wallet can vote, sign and withdraw for that identity.

**How it works.**
- The list is [Stellar Wallets Kit](https://stellarwalletskit.dev). Every button on the site that uses your own wallet opens it, and we offer only wallets that can sign for testnet.
- The wallet itself calls `link_wallet` with a fresh Google token whose nonce names that wallet.
- A link therefore needs both the wallet's approval and a fresh Google sign-in. A stolen session key alone can't link anything.
- Links last 90 days. A new link replaces the old one, and `unlink` removes it. Apps read links with `identity_of(wallet)`.

### 11. Guestbook: a second app built on Totient

**What it does.** Leave one message per Google account. It shows that another contract can use Totient.

**How it works.** The contract is under 150 lines and has no login code of its own. It calls `authorize` for walletless users and `identity_of` for linked wallets. Characters used to disguise text are refused.

### 12. The 2-of-3 key registry

**What it does.** Keeps Google's public keys on chain, so the login contract can check signatures without asking any server.

**How it works.**
- A contract can't fetch Google's keys from the web, so attesters post them. A key becomes usable only after 2 of 3 attesters approve the same modulus and a public delay passes. The delay is 10 minutes on this testnet.
- During the delay, any single attester can `veto` the key. Two can `revoke` it for good, and any one can `pause` the whole registry in an emergency.
- Changes to the attester list or the admin need a 48-hour public notice, which attesters can cancel.
- A key works for 30 days unless the attesters renew it.

### 13. Attack Lab

**What it does.** Lets anyone throw 15 known login attacks at the real verifier on testnet and watch each one get refused.

**How it works.** The lab contract holds 15 forged tokens, including `alg: none`, a padding forgery, a signature bigger than the modulus, a duplicate JSON claim, an injected `jku` key URL, a token for another app and replays on another network and contract. `try_attack` runs one through the same code that `login` uses and records which rule stopped it. A control token signed by the lab's own key shows that the checks do pass valid input. The lab key is never put in the registry, so it can't be used to sign in. All 15 have been run on testnet, and all 15 were refused.

### 14. Check a login yourself

**What it does.** Paste any sign-in transaction hash from the last 7 days and your own browser re-checks it, with no need to trust our server.

**How it works.** The page fetches the raw transaction and hashes it to make sure it matches the hash you typed. It fetches Google's keys directly from Google, and then runs the RS256 check and the numbered rules in your browser.

### 15. Key watcher and public proof

**What it does.** The watcher shows whether the keys on chain match the keys Google publishes. `/verify` shows what the chain holds for any identity or wallet.

**How it works.** The watcher downloads Google's published keys and compares them with the registry. A key whose value differs shows as a mismatch in public. `/verify` reads links, votes and entries straight from the contracts.

### 16. Contract builder

**What it does.** Pick a template (one-person poll, one claim per person, linked-wallet gate or signed message board) and copy a whole Rust contract that uses Totient.

**How it works.** The templates use `authorize` for walletless users and `identity_of` for wallets, and CI compiles every one of them.

### 17. Badges

**What it does.** Gives each Google account one badge that can't be sold or moved. Any Stellar contract can check for it before an airdrop or a vote.

**How it works.**
- `mint` calls `authorize` with the action `badge:mint` and records the badge under the identity it returns. A second one is refused, from any browser.
- The contract has no transfer, approve or burn function, so a badge stays where it was made.
- Other contracts ask `badge_of(identity)`, or `is_holder(wallet)` for a wallet linked to a Google account.
- Honest limit: a badge shows one Google account, not one person.

### 18. Sponsored fees for wallet users

**What it does.** People who sign with their own wallet, such as Varial or Albedo, don't pay network fees either.

**How it works.**
- The wallet signs its own transaction as usual. The relayer then wraps it in a Stellar fee bump, which pays the fee and can't change anything inside.
- Before paying, the server checks that the transaction calls a Totient contract and simulates it, so a call that would fail costs nobody anything.
- Each wallet gets up to 10 sponsored transactions an hour, within the relayer's daily budget. After that, the same signed transaction is sent with the wallet paying.

### 19. Smart wallet

**What it does.** Gives each Google account its own Stellar address, a `C...` contract that holds and sends USDC and XLM. There is no seed phrase and no fee for the user.

**How it works.**
- The factory works out the address from the identity, so it exists on paper before the contract does. People can be paid first and create the wallet later.
- The wallet is a Stellar custom account. When a token contract asks it to approve a transfer, its `__check_auth` calls Totient's `authorize` and checks that the identity is the owner.
- The browser builds the authorization itself and signs its hash, which covers the coin, the amount, the receiver, the network and an end time. The relayer sends it and can't change any of them.
- It is separate from the Totient Account, which holds XLM only. Your session must be live to send, so sign in again after it ends.
- Honest limit: this is testnet USDC, which has no value.

### 20. Passkey as a second key

**What it does.** Adds your face, fingerprint or security key to the smart wallet. After that, a stolen Google login alone can't move the money.

**How it works.**
- The passkey's P-256 public key is stored in the wallet contract, and the contract checks each WebAuthn signature itself. The challenge is the same hash that the session key approves.
- It requires that the device verified the user, and it refuses a signature made for any other payment.
- Lost it? Your Google login can ask for its removal, which takes three days. During that time the passkey can cancel it, so a thief who only has your Google login can be stopped.
- Honest limit: a passkey belongs to the website's domain, so this one works on totient-stellar.vercel.app only.

### 21. USDC crowd drops

**What it does.** The crowd drop, paid in USDC. Each share goes into the person's smart wallet, even if they have not created it yet.

**How it works.**
- `create_drop` takes the full amount from the sender's wallet at once. `claim_drop` pays one share per Google account, and `refund_drop` returns the rest to the sender after the end.
- The contract takes any Stellar token. The app offers Circle's testnet USDC.

### 22. Cash out through an anchor

**What it does.** Sends USDC or XLM from the smart wallet to an anchor, the business that turns it into money in a bank account. This is a demo with [Stellar's public test anchor](https://testanchor.stellar.org/.well-known/stellar.toml), so no real money moves.

**How it works.**
- The smart wallet signs in at the anchor itself with SEP-45, the sign-in for contract accounts. The browser first checks that the anchor asks for a sign-in and nothing else.
- SEP-24 opens the anchor's own form in a new tab. Totient never sees what is typed there.
- The payment is a normal transfer from the wallet. The anchor's memo goes into the address (`M...`), because a contract's payment can't carry a memo.
- The browser talks to the anchor directly, and refuses to pay more than the anchor's limit of 10.
- Honest limit: paying real money needs a licensed anchor and an agreement with it.

### 23. Private sign-in

**What it does.** Signs you in with Google without putting your Google account number on chain. The chain sees that Google signed someone in, and a private identity. One Google account still gets one identity, so one account still has one vote.

**How it works.**
- Your browser makes a zero-knowledge proof that it holds a token which Google signed for this app, this contract and this session key. The token itself never goes on chain.
- The [`private-login`](contracts/private-login/src/lib.rs) contract checks the proof with Stellar's own zero-knowledge functions (below), and checks Google's key in the same registry as the normal sign-in.
- After that it works like the normal login contract: apps call the same `authorize`. The [private poll](https://totient-stellar.vercel.app/private) is the normal poll contract, unchanged, pointed at the private login.
- A hash of your account number would hide nothing, because every site you sign in to with Google knows that number. So the identity also depends on a secret number that our server derives for your account. It proves to your browser that it used its published key, and the circuit checks that too, so not even we can give one account two identities.
- The proof system (UltraHonk) needs no setup of ours, so there is no secret that could forge a proof.

**Stellar's built-in functions do the heavy math.** The contract has no curve arithmetic of its own. Its [verifier library](https://github.com/NethermindEth/rs-soroban-ultrahonk) calls the network's functions instead:

| Step | Stellar function | Since |
| :--- | :--- | :--- |
| Final check that the proof is valid | `bn254_multi_pairing_check` | Protocol 25 |
| Checking and adding up the proof's curve points | `bn254_g1_is_on_curve`, `bn254_g1_msm` | Protocol 26 |
| Arithmetic on the proof's numbers | `bn254_fr_add`, `bn254_fr_sub`, `bn254_fr_mul`, `bn254_fr_pow`, `bn254_fr_inv` | Protocol 26 |
| Deriving the proof's challenges | `keccak256` | Before Protocol 25 |

A whole private sign-in uses 123.3M CPU instructions, under a third of what one transaction may use. Stellar's Poseidon functions are not used on chain: the circuit hashes with Poseidon2 inside the proof, and the contract's own hashing is Keccak, which is only about 0.6% of the cost.

**Honest limits.**
- It hides you from the chain, not from our server, which sees the token for a moment and could match private identities with account numbers. It can't sign in as you.
- All actions of one private identity are linked to each other, and the time of a sign-in is public.
- Nobody has audited the circuit or the zero-knowledge mode of the verifier. A mistake there could let someone forge a login, so it is a separate contract that nothing else trusts. [SECURITY.md](SECURITY.md#private-sign-in) has the details.

### 24. List payouts for the Stellar Disbursement Platform

**The problem.** The [Stellar Disbursement Platform](https://github.com/stellar/stellar-disbursement-platform-backend) (SDP) is the Stellar Development Foundation's open-source tool for paying many people at once. It is built for organisations: you run a server that holds everyone's contact details, and each person registers a wallet or makes a passkey wallet there before they are paid. A crowd drop needs no server of yours, but pays everyone the same.

**What it does.** Bring the CSV file you would upload to SDP. Totient locks the total and gives you one private link per person, each for that person's own amount. They sign in with Google and the money is in their smart wallet. Then download a file with everyone's wallet address filled in, which SDP accepts as it is, so SDP can pay the same people next time with no registration step.

**How it works.**
- The file is read in your browser. It uses SDP's columns (`email` or `phone`, `id`, `amount`, optional `paymentID`) and SDP's rules for them. Emails and phone numbers are never sent to our server or put on chain, and SDP's `verification` column is not read at all.
- The browser makes one key per row and a Merkle tree over the keys and amounts. `create` stores only the 32-byte root and takes the total from your wallet, so a list of 1,000 costs the same as a list of 10.
- `claim` checks that the row is in the tree, that neither the row nor the Google account was paid before, and that the link's key signed for this identity, so nobody who sees a claim can take it. It pays the address that the factory gives for that identity.
- The root can't prove what the amounts add up to, so the contract also refuses to pay out more than that sender locked.
- `wallets` returns the wallet each row was paid to, and the browser joins it with your list to write the file for SDP. SDP takes contract addresses (`C...`) for its "email (or phone) and wallet address" disbursements.
- `refund` returns what nobody claimed to the sender after the end.
- Limits in this beta: 0.01 or more each, up to 1,000 people and 1,000 XLM or USDC per payout.

**How far it is tested with SDP.** We ran files that Totient exports through the header check, parser and validator in SDP's own source code (its main repository on 28 December 2026), and every row was accepted. We have not run a payout on a live SDP server.

**Honest limits.** You send the links yourself, and whoever opens a link first gets that row. The chain shows each amount and wallet once it is claimed, but not whose they are. If you lose the links file, unclaimed money comes back to you only after the end.

## Add it to your contract

Your contract never handles JWTs, nonces or RSA keys. It gets one stable `identity`. The full guide is in [docs/INTEGRATE.md](docs/INTEGRATE.md), and the [guestbook](contracts/guestbook/src/lib.rs) is a small working example.

```rust
use totient_interface::{LoginClient, Message};

// Walletless user: a browser session key signs, a relayer pays the fee.
pub fn act(env: Env, item: u32, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> BytesN<32> {
    let action = Message::text(&env, "myapp:act").number(item.into()).bytes();
    login(&env).authorize(&env.current_contract_address(), &session, &action, &seq, &sig)
}

// User calling from a linked wallet.
pub fn act_with_wallet(env: Env, wallet: Address) -> BytesN<32> {
    wallet.require_auth();
    login(&env).identity_of(&wallet).expect("link this wallet first")
}
```

## How it works

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (session key)
    participant G as Google (openid only)
    participant R as Fee relayer (untrusted)
    participant K as Key registry (2 of 3)
    participant T as Login contract
    participant A as Any contract (poll, guestbook, yours)

    B->>B: Make a non-extractable Ed25519 session key
    B->>G: Redirect with nonce = H(network, login contract, key, expiry)
    G-->>B: ID token signed with RS256
    B->>R: Token, session key, expiry
    R->>T: login(token, key, expiry)
    T->>K: lookup(kid), rule 5
    K-->>T: Google's 2048-bit modulus
    T->>T: Rules 1-4 and 6-17: format, RS256, claims, nonce, replay
    T-->>B: Session opened for this identity

    B->>B: Sign (network, login contract, target contract, action, sequence number)
    B->>R: Action and signature
    R->>A: vote(...) or sign(...)
    A->>T: authorize(...)
    T->>T: Rule 18: live session, real caller, next number, valid signature
    T-->>A: The Google identity
```

<details>
<summary><strong>The 20 rules checked on chain</strong></summary>

| # | Rule | Where |
| ---: | :--- | :--- |
| **1** | Token at most 2048 bytes, split into exactly three `.` segments | `jwt` |
| **2** | Canonical unpadded base64url only | `jwt` |
| **3** | Header: `alg` is `"RS256"`, `kid` is a non-empty string, `typ` is `"JWT"` if present; forbids `jku`, `jwk`, `x5u`, `x5c`, `x5t`, `x5t#S256`, `crit`, `zip`, `enc` | `jwt` |
| **4** | Strict JSON: no duplicate keys, max depth 4, valid UTF-8, no lone surrogates, no trailing bytes | `jwt` |
| **5** | `kid` must name a currently active key in an unpaused registry | `keys.lookup` |
| **6** | The modulus is exactly 2048 bits and odd; the exponent is fixed at `65537` | `rs256` |
| **7** | The signature is exactly 256 bytes | `rs256` |
| **8** | The signature, as an integer, is less than the modulus | `rs256` |
| **9** | `sig^65537 mod n` equals the full expected 256-byte PKCS#1 v1.5 block | `rs256` |
| **10** | `iss` is `"https://accounts.google.com"` or `"accounts.google.com"` | `jwt` |
| **11** | `aud`, and `azp` if present, match Totient's Google client ID | `jwt` |
| **12** | Not expired, not issued more than 60 s in the future, lifetime at most 3600 s, and `nbf` (if present) has passed | `jwt` |
| **13** | `sub` is a string of 1 to 255 bytes | `jwt` |
| **14** | `nonce` is the hash of the network, login contract, session key and expiry | `jwt`, `login` |
| **15** | The session ends within 1 hour and never after the token | `login`, `jwt` |
| **16** | Each token signs in at most once | `login` |
| **17** | The identity is the hash of the issuer, client ID and `sub` | `login` |
| **18** | An action needs a live session, the exact next sequence number, and a signature over the network, both contracts, the action and the number | `login.authorize` |
| **19** | A key is usable only with enough current-attester approvals, after its public delay, and while not paused, vetoed, revoked or expired | `keys` |
| **20** | Attester and admin changes need a 48 h public notice, and a new admin must accept | `keys` |

</details>

## Live on Stellar testnet

The contracts have no upgrade function, so nobody can change their code.

| Contract | Address | What it does |
| --- | --- | --- |
| login | [`CAONL6C2WL3EYHRMSHTET4R365BBRYQRO2SE2NV6C6V4I2EW7ALJFYIX`](https://stellar.expert/explorer/testnet/contract/CAONL6C2WL3EYHRMSHTET4R365BBRYQRO2SE2NV6C6V4I2EW7ALJFYIX) | Checks Google tokens, holds sessions and wallet links |
| keys | [`CA67YHHK2JP3JOY7R5DZIDKIWL5BOCPDTU62L5PAW7WYQLFT3YNOVX3E`](https://stellar.expert/explorer/testnet/contract/CA67YHHK2JP3JOY7R5DZIDKIWL5BOCPDTU62L5PAW7WYQLFT3YNOVX3E) | The registry of Google's public keys |
| poll | [`CD6W2M7B5FY24UDRA6JESYLP2AMRBS2R7ENUYVLF6REEMUC5GIJJK2AX`](https://stellar.expert/explorer/testnet/contract/CD6W2M7B5FY24UDRA6JESYLP2AMRBS2R7ENUYVLF6REEMUC5GIJJK2AX) | One vote per Google account |
| badge | [`CAINHMQPRMTA76VC7R6YIFAX24WXLUSNEXLL447OFYM2LLJ7KPCN6IAG`](https://stellar.expert/explorer/testnet/contract/CAINHMQPRMTA76VC7R6YIFAX24WXLUSNEXLL447OFYM2LLJ7KPCN6IAG) | One badge per Google account, never transferable |
| guestbook | [`CBFWZHAXVKNZHY7TBEL575TYFVINO74GVP4VE7FPWWU4X25KDGI5HERD`](https://stellar.expert/explorer/testnet/contract/CBFWZHAXVKNZHY7TBEL575TYFVINO74GVP4VE7FPWWU4X25KDGI5HERD) | A small example of an app that uses Totient |
| account | [`CA2UPKHAAPMTIYITBO56XVX7TJEZUTCTRDI4EKSRBBBBUZ4MWGV75UXB`](https://stellar.expert/explorer/testnet/contract/CA2UPKHAAPMTIYITBO56XVX7TJEZUTCTRDI4EKSRBBBBUZ4MWGV75UXB) | Holds XLM for a Google identity, with payments and gift links |
| drop | [`CCS6KVZ7GY2FFAI7LNNMCPZG45K7PA4JHLOPSRZVB6SKFPODVVT7PBE2`](https://stellar.expert/explorer/testnet/contract/CCS6KVZ7GY2FFAI7LNNMCPZG45K7PA4JHLOPSRZVB6SKFPODVVT7PBE2) | Pays a crowd from one link, one share per Google account |
| factory | [`CDRJQGZMJDBKXULXSIZ6EH4XNAGJNPDV5PORM2242UZSI4MGOL4W6IPJ`](https://stellar.expert/explorer/testnet/contract/CDRJQGZMJDBKXULXSIZ6EH4XNAGJNPDV5PORM2242UZSI4MGOL4W6IPJ) | Creates smart wallets and pays USDC crowd drops |
| payout | [`CA2UH5AVS2YC6ZSLXPQN2DKCOJJ7NBLXQWSPVC6BU57MSVGEI3PX7ZYS`](https://stellar.expert/explorer/testnet/contract/CA2UH5AVS2YC6ZSLXPQN2DKCOJJ7NBLXQWSPVC6BU57MSVGEI3PX7ZYS) | Pays a list of people, each their own amount |
| org | [`CDFKVSMZP2TWYBQ726PPURJ26HMZNSEAB7D2CEZ5L656FNXNHQRYX2KI`](https://stellar.expert/explorer/testnet/contract/CDFKVSMZP2TWYBQ726PPURJ26HMZNSEAB7D2CEZ5L656FNXNHQRYX2KI) | Company votes by private invite |
| private login | [`CD7KHU7TRXV2HXNXYO2FEQAQAU7UKL3EXW6VWNNTO6SI67TRFVDFZQPY`](https://stellar.expert/explorer/testnet/contract/CD7KHU7TRXV2HXNXYO2FEQAQAU7UKL3EXW6VWNNTO6SI67TRFVDFZQPY) | Checks zero-knowledge proofs of Google tokens, holds private sessions |
| private poll | [`CALQSB3ZBLIIXGCRNKNMJQ7RBAZVRPCXR7V7ZW5QU2FJQN5AVCYPA57A`](https://stellar.expert/explorer/testnet/contract/CALQSB3ZBLIIXGCRNKNMJQ7RBAZVRPCXR7V7ZW5QU2FJQN5AVCYPA57A) | The poll contract, for private sign-ins only |
| lab | [`CCMNUT2DYEU4K66OEY6CFKXH6XO7S7Z7IEQTQWT2VA3U6P5GKQVLPDAK`](https://stellar.expert/explorer/testnet/contract/CCMNUT2DYEU4K66OEY6CFKXH6XO7S7Z7IEQTQWT2VA3U6P5GKQVLPDAK) | Runs forged tokens against the login rules |

**Transactions to look at**
- A forged token is refused in the Attack Lab: [short signature](https://stellar.expert/explorer/testnet/tx/0779e18505e3eb0f536123bf671761be1d5c505bd116127b9be13a5ce9dff4f8), [changed account number](https://stellar.expert/explorer/testnet/tx/07830ba628d5c8572c855d3e9c164c642bc554243c9d6a89810de73de9044c8f), [loose padding](https://stellar.expert/explorer/testnet/tx/6533c8f3ed4e711355e6e8ad317956130b3cc1b50c3b72db9c981b9ff72c4563), [`alg: none`](https://stellar.expert/explorer/testnet/tx/b8794a28cd1d954e20e3bc5b69226648ed7179c579f93559ea2276440f8298f0). The [honest control](https://stellar.expert/explorer/testnet/tx/e54fd691454e37eadb7fb0ed9bfbef7972c40c18ffd71fdb4f5ff7083c6a9211) passes.
- A real Google user with no wallet [claims a share of the demo crowd drop](https://stellar.expert/explorer/testnet/tx/97cb7ac707a0aa0f2c2baf02795de5cb1094462d23eff813ab2c5106c0df4132), 10 seconds after signing in.
- A real Google user [is paid from a list payout](https://stellar.expert/explorer/testnet/tx/f91803b526a992f1c2356bf4cf5166e0b9b679747dcb66b8f8e958c50ccca6a0) into their smart wallet, 70 seconds after a real Stellar wallet [locked the money](https://stellar.expert/explorer/testnet/tx/045f6950962f4a3760afe74acb37bb77d6a04b1469c34d10b55e75b24079960d). The list was made from an SDP file with one person in it.
- A real Google user with no wallet [votes in the poll](https://stellar.expert/explorer/testnet/tx/9abe1033552f80ee7fe22dc6473c34bcecee87efc1cae3e77f99f7f42b6de116). Their sign-in was checked by the login contract 20 seconds earlier, and the relayer paid both fees.
- From the end-to-end test, which uses its own throwaway contracts and a stand-in for Google's key: [a crowd drop claim](https://stellar.expert/explorer/testnet/tx/92d495989ce6e49570c47c9a77769194f3b5be66b8ad077adf806232e8b0e369), [a sign-in](https://stellar.expert/explorer/testnet/tx/2d62e5c815dc657d9d58a57a042286e1bf5d6cf2e2e6b4cce356f677e0c67236), [a vote](https://stellar.expert/explorer/testnet/tx/f8f42516520d006a8c289f34aa12fdc3a640c978d8a905eb400bbb7b63f58157), [a claimed gift](https://stellar.expert/explorer/testnet/tx/609c16abd0e6413c7dc2ac8013c2dfe97a8b9aff97b4a4f9a2d1648172242958), [a list payout](https://stellar.expert/explorer/testnet/tx/912bac1bdad462571da185a87ad999f7513c64acd72729734a27d56ab65539ba) and [a claim from it](https://stellar.expert/explorer/testnet/tx/3954f26652d33edb0f56b5c252f737b8d8d84a7992f63a348f898143e12b268a). For the smart wallet, where XLM stands in for USDC: [a drop claimed into a wallet](https://stellar.expert/explorer/testnet/tx/8071ac01b9c58b18449fbf949b3af3d1689f6c6a55939350bc34dacb3e5b6236), [the wallet created after it was paid](https://stellar.expert/explorer/testnet/tx/6cd2e3509f6f54b71943c840d7ff81ea2a603798f674acc422c248abbb63eefc), [a payment from it](https://stellar.expert/explorer/testnet/tx/02c21aa3dbe922f53e5a57fc9d0c54136aabc0b7875171d49037d9064deb0681).
- From the same test, a [private sign-in](https://stellar.expert/explorer/testnet/tx/d94119e01bc7b6852d64af0d90174b4d895017d865143eb96c6e5bc8e23557ef), proved in a real browser. Its public data holds a proof and a private identity, and no account number.
- On the live contracts, [a list payout for three people](https://stellar.expert/explorer/testnet/tx/8bee49d2d0e734511d358d85224d61054ab54fe12b1dd17f58864435a665be16), made by us to test the page, and [600 testnet USDC locked in the demo USDC drop](https://stellar.expert/explorer/testnet/tx/a0ed6a7159b0de51d4d3d77ef5716e73e47dce9ad5bdeac95650dda833034929).

<details>
<summary><strong>Measured costs on Stellar testnet</strong></summary>

Measured on 1 January 2027 by the end-to-end test. A transaction may use 400 million CPU instructions. Fees include rent for stored data, so the first use of an entry costs more.

| Transaction | CPU instructions | Fee in XLM |
| :--- | ---: | ---: |
| Sign in (the whole token, RS256 included) | 39.5M | 0.025 – 0.050 |
| Vote in a poll | 2.5M | 0.015 – 0.036 |
| Sign the guestbook | 2.4M | 0.040 – 0.057 |
| Send XLM to a wallet | 3.5M | 0.002 |
| Pay another Google account | 3.4M | 0.016 |
| Make a gift link | 3.6M | 0.036 – 0.053 |
| Claim a gift | 4.4M | 0.001 |
| Make a crowd drop (paid by the sender) | 0.9M | 0.084 |
| Claim a share of a crowd drop | 4.3M | 0.016 – 0.031 |
| Get a badge | 2.3M | 0.020 – 0.037 |
| Create a smart wallet | 1.6M | 0.034 |
| Send from a smart wallet | 2.6M | 0.001 |
| Claim a share of a USDC drop | 2.7M | 0.038 |
| Make a list payout | 1.0M | 0.088 |
| Claim from a list payout | 4.4M | 0.028 |
| Open a company vote | 2.6M | 0.063 |
| Cast an invited vote | 3.6M | 0.025 |
| Sign out | 1.7M | 0.001 |
| Private sign-in (the whole proof) | 123.3M | 0.007 – 0.182 |

</details>

## Security

The trust model, the checks and the known limits are in [SECURITY.md](SECURITY.md).

<details>
<summary><strong>Threat model</strong></summary>

| Attacker | What they try | Why it fails |
| :--- | :--- | :--- |
| **Token forger** | Make a token without Google's private key: loose padding, `alg: none`, header injection, `sig >= n`, duplicate claims | Stopped by **rules 1–9**. The Attack Lab runs these on testnet. |
| **Token thief** | Replay a captured Google token | The `nonce` binds it to the victim's browser key (**rule 14**), and it works once (**rule 16**). |
| **Front-runner** | Copy a pending `login` transaction | It can only open the session for the victim's key, whose private half never left the browser. |
| **Malicious relayer** | Change a vote or spend a signature in another contract | The signature covers the exact action, number and calling contract (**rule 18**). A relayer can withhold service, never forge or redirect. |
| **Cross-network replay** | Reuse a token or signature on another network or contract | The network and contracts are inside everything that is hashed or signed (**rules 14 and 18**). |
| **Injected script** | Steal the session key or link its own wallet | The key is non-extractable and lasts at most 1 h, and a wallet link needs a fresh Google sign-in for that wallet. |
| **Google login thief** | Empty a smart wallet | If the owner added a passkey, every payment needs it too. Removing it with the Google login alone takes three public days, and the passkey can cancel that. |
| **Proof thief** | Copy or replay a private sign-in's proof | The proof names one session key and one contract, and that key can open a session only once. |
| **One rogue attester** | Slip in a fake Google key | It takes 2 of 3, a public delay with a veto, and 48 h notice to change attesters. Today the team holds all three keys; see below. |

</details>

## What is not finished

- **The team holds all three attester keys.** Two of them could approve a fake Google key. Independent attesters are the next step.
- **New Google keys wait only 10 minutes** on this testnet, so that a demo could start the same day. A real deployment should use hours. Someone has to run [`tools/attest.py`](tools/attest.py) when Google changes its keys.
- **The normal sign-in shows your Google account number.** It is inside the token, which is in the sign-in transaction. Your email, name and photo are not. [Private sign-in](#23-private-sign-in) hides the number, but only the private poll uses it so far.
- **One Google account is not one person.** People can own several.
- **Nobody outside the team has audited it.**
- **List payouts are not tested against a live SDP server.** SDP's own code accepts the files, but nobody has run both together.
- Nothing in the app is mocked. Only the automated tests use a stand-in for Google's signing key.

Based on the author's earlier Totient design; all Stellar code was written for this hackathon.

## Roadmap

- **Independent attesters**, so that no one team can approve a key, and a longer public delay.
- **Private sign-in everywhere.** After an audit, accounts, gifts and drops could accept it too. The secret number should then come from several independent servers, so that no single one can unmask anybody.
- **An outside audit** before any use on mainnet.

## Development

```bash
cd contracts && cargo test --workspace   # contracts (Rust)
cd web && npm run check                  # types, lint, format and unit tests
tools/e2e.sh                             # the whole app on testnet (needs the Stellar CLI)
```

To deploy your own copy to testnet, run `tools/deploy.sh` and then `tools/attest.py`. The first makes and funds the keys it needs.

| Folder | What is in it |
| :--- | :--- |
| [`contracts/`](contracts) | Thirteen Soroban contracts, three libraries and their tests |
| [`circuits/`](circuits) | The zero-knowledge circuit of the private sign-in |
| [`web/`](web) | The Next.js app, with the relayer in its API routes |
| [`tools/`](tools) | Deployment, key posting and the end-to-end test |
| [`docs/`](docs) | The [integration guide](docs/INTEGRATE.md) |
| [`logo/`](logo) | The README banners |

[MIT license](LICENSE).

<p align="center"><sub>Unaudited hackathon software on Stellar testnet, not affiliated with Google.</sub></p>
