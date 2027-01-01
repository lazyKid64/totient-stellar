# Totient on Stellar

**Sign in with Google. Use Stellar apps. No wallet, no seed phrase.**

Totient checks Google's signature inside a Stellar smart contract. One sign-in opens a session of up to an hour, and after that any contract can ask "who signed this?" and get back the same Google account every time. No server decides who you are.

> **Status:** an unaudited beta on Stellar testnet, built for Stellar Hacks: Full Orbit. Nothing here holds real money.

## Who it is for

- **People who have no wallet.** They already have a Google account. That is enough to vote, hold XLM, send it, and claim a gift sent as a link.
- **Contract developers** who need "one per person" or "the same person as yesterday" without running a login server. It takes one call.

The simplest example is the [poll](contracts/poll/src/lib.rs): one vote per Google account, without a wallet, counted by a contract.

## How to run it

You need [Node.js 22](https://nodejs.org) or later and a Google account. The contracts are already on testnet, so there is nothing to deploy.

```bash
git clone https://github.com/lazyKid64/totient-stellar
cd totient-stellar/web
npm ci
npm run demo
```

Open <http://localhost:3000> and press **Sign in with Google**. Keep port 3000: Google only accepts that address.

The first run makes a new testnet account to pay the fees, fills it with free test XLM and saves its key in `web/.env.local`, which git ignores. There are no other settings. [`web/.env.example`](web/.env.example) lists the optional ones:

| Variable | What it is |
| --- | --- |
| `RELAYER_SECRET` | The testnet account that pays fees. `npm run demo` makes it. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional. Shared counters for the spending limits when several servers run. |
| `RELAYER_DAILY_FEE`, `RELAYER_FLOOR` | Optional. The most the relayer spends in a day, and the balance at which it stops. |
| `RPC_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional. Another RPC server or Google client ID. |

### Things to try

1. **Sign in** at `/app`. The page shows each rule the contract checked and links to the transaction.
2. **Vote** at `/poll`, then try to vote again.
3. **Press "Try to break it"** at `/app`. It replays your own token and signatures, and the contract refuses them.
4. **Send a gift** at `/account`: a link that anyone with a Google account can claim. Fund the account first with a testnet wallet such as [Freighter](https://www.freighter.app).
5. **Run an attack** at `/lab`: 15 forged tokens, each refused by a different rule.
6. **Check a login yourself** at `/check`. Your browser verifies the public transaction with the keys Google publishes.

## How it works

```mermaid
sequenceDiagram
    participant B as Browser
    participant G as Google
    participant R as Relayer
    participant L as Login contract
    participant A as Any contract
    B->>B: make a one-hour session key
    B->>G: sign in (the nonce names the key, network and contract)
    G-->>B: ID token signed with RS256
    B->>R: token
    R->>L: login(token, key), fee paid by the relayer
    L->>L: check the signature and 16 other rules
    B->>R: an action signed by the session key
    R->>A: vote(...)
    A->>L: authorize(...)
    L-->>A: which Google account signed
```

- **The signature check is in the contract.** [`libs/rs256`](contracts/libs/rs256/src/lib.rs) does the RSA-2048 arithmetic and compares the whole padded block. A complete sign-in takes 39.5 million CPU instructions, about a tenth of a transaction's limit, and its fee on testnet was 0.025 to 0.050 XLM.
- **A stolen token is useless.** Its nonce names one browser key, one network and one contract, and it works once.
- **A signature works once, for one action, in one contract.** The contract that asks must be the real caller.
- **The relayer only pays.** It cannot change or forge what was signed. Anyone can send the same calls without it.
- **Google's keys come from a registry.** A contract cannot fetch them, so attesters post them: 2 of 3 must agree, then a public delay passes in which one can veto.

To use it in your own contract, read the [integration guide](docs/INTEGRATE.md). The rules and the trust model are in [SECURITY.md](SECURITY.md).

## On testnet

| Contract | Address | What it does |
| --- | --- | --- |
| login | [`CAONL6C2WL3EYHRMSHTET4R365BBRYQRO2SE2NV6C6V4I2EW7ALJFYIX`](https://stellar.expert/explorer/testnet/contract/CAONL6C2WL3EYHRMSHTET4R365BBRYQRO2SE2NV6C6V4I2EW7ALJFYIX) | Checks Google tokens, holds sessions and wallet links |
| keys | [`CA67YHHK2JP3JOY7R5DZIDKIWL5BOCPDTU62L5PAW7WYQLFT3YNOVX3E`](https://stellar.expert/explorer/testnet/contract/CA67YHHK2JP3JOY7R5DZIDKIWL5BOCPDTU62L5PAW7WYQLFT3YNOVX3E) | The registry of Google's public keys |
| poll | [`CD6W2M7B5FY24UDRA6JESYLP2AMRBS2R7ENUYVLF6REEMUC5GIJJK2AX`](https://stellar.expert/explorer/testnet/contract/CD6W2M7B5FY24UDRA6JESYLP2AMRBS2R7ENUYVLF6REEMUC5GIJJK2AX) | One vote per Google account |
| guestbook | [`CBFWZHAXVKNZHY7TBEL575TYFVINO74GVP4VE7FPWWU4X25KDGI5HERD`](https://stellar.expert/explorer/testnet/contract/CBFWZHAXVKNZHY7TBEL575TYFVINO74GVP4VE7FPWWU4X25KDGI5HERD) | A small example of an app that uses Totient |
| account | [`CA2UPKHAAPMTIYITBO56XVX7TJEZUTCTRDI4EKSRBBBBUZ4MWGV75UXB`](https://stellar.expert/explorer/testnet/contract/CA2UPKHAAPMTIYITBO56XVX7TJEZUTCTRDI4EKSRBBBBUZ4MWGV75UXB) | Holds XLM for a Google identity, with payments and gift links |
| org | [`CDFKVSMZP2TWYBQ726PPURJ26HMZNSEAB7D2CEZ5L656FNXNHQRYX2KI`](https://stellar.expert/explorer/testnet/contract/CDFKVSMZP2TWYBQ726PPURJ26HMZNSEAB7D2CEZ5L656FNXNHQRYX2KI) | Company votes by private invite |
| lab | [`CCMNUT2DYEU4K66OEY6CFKXH6XO7S7Z7IEQTQWT2VA3U6P5GKQVLPDAK`](https://stellar.expert/explorer/testnet/contract/CCMNUT2DYEU4K66OEY6CFKXH6XO7S7Z7IEQTQWT2VA3U6P5GKQVLPDAK) | Runs forged tokens against the login rules |

Transactions to look at:

- [A forged token is refused](https://stellar.expert/explorer/testnet/tx/0779e18505e3eb0f536123bf671761be1d5c505bd116127b9be13a5ce9dff4f8) in the Attack Lab, and [the honest control passes](https://stellar.expert/explorer/testnet/tx/e54fd691454e37eadb7fb0ed9bfbef7972c40c18ffd71fdb4f5ff7083c6a9211).
- From the end-to-end test, which uses its own throwaway contracts and a stand-in for Google's key: [a sign-in](https://stellar.expert/explorer/testnet/tx/2d62e5c815dc657d9d58a57a042286e1bf5d6cf2e2e6b4cce356f677e0c67236), [a vote](https://stellar.expert/explorer/testnet/tx/f8f42516520d006a8c289f34aa12fdc3a640c978d8a905eb400bbb7b63f58157) and [a claimed gift](https://stellar.expert/explorer/testnet/tx/609c16abd0e6413c7dc2ac8013c2dfe97a8b9aff97b4a4f9a2d1648172242958).

## What is not finished

- **The team holds all three attester keys.** Two of them could approve a fake Google key. Independent attesters are the next step.
- **New Google keys wait only 10 minutes** on this testnet, so that a demo could start the same day. A real deployment should use hours. Someone has to run [`tools/attest.py`](tools/attest.py) when Google changes its keys.
- **Your Google account number is public.** It is inside the token, which is in the sign-in transaction. Your email, name and photo are not. Hiding it takes a zero-knowledge proof.
- **One Google account is not one person.** People can own several.
- **Nobody outside the team has audited it.**
- Nothing in the app is mocked. Only the automated tests use a stand-in for Google's signing key.

## What was made for this hackathon

The idea, the rules and the page designs come from our earlier version of Totient, for Gno.land. Everything that runs on Stellar was written for this hackathon: the seven contracts and their libraries in Rust, the tests, the relayer, the wallet support and the deployment.

## The code

| Folder | What is in it |
| --- | --- |
| [`contracts/`](contracts) | Seven Soroban contracts, three libraries and their tests |
| [`web/`](web) | The Next.js app, with the relayer in its API routes |
| [`tools/`](tools) | Deployment, key posting and the end-to-end test |
| [`docs/INTEGRATE.md`](docs/INTEGRATE.md) | How to use Totient in your contract |

Run the tests:

```bash
cd contracts && cargo test --workspace   # contracts (Rust)
cd web && npm run check                  # types, lint, format and unit tests
tools/e2e.sh                             # the whole app on testnet (needs the Stellar CLI)
```

To deploy your own copy, run `tools/deploy.sh` and then `tools/attest.py`. The first makes and funds the keys it needs on testnet.

## License

[MIT](LICENSE)
