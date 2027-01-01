# Use Totient in your Stellar contract

Your contract asks the login contract one question: who signed this? The answer is an identity: 32 bytes that are the same every time for one Google account. Your contract never sees a token, an email or a name.

There are two ways to ask.

| | What the user needs | Your contract calls | Who pays the fee |
| --- | --- | --- | --- |
| Session key | A Google sign-in | `authorize(...)` | A relayer, or anyone |
| Linked wallet | A wallet linked to the Google account (lasts 90 days) | `identity_of(wallet)` | The wallet |

[`contracts/guestbook`](../contracts/guestbook/src/lib.rs) is a complete example that does both. The [/build page](../web/src/app/build/presets.ts) writes starter contracts, and CI compiles every one of them.

> Google only accepts sign-ins for Totient's client ID from Totient's own site, so users sign in there. To run sign-in on your own site, deploy the contracts with your own client ID. Identities belong to one client ID.

## 1. Add the interface

```toml
[dependencies]
soroban-sdk = "30.1.0"
totient-interface = { git = "https://github.com/lazyKid64/totient-stellar" }
```

Keep the login contract's address when your contract is deployed. The testnet one is in [`testnet.json`](../web/src/deployments/testnet.json).

## 2. Accept a session signature

```rust
use totient_interface::{LoginClient, Message};

pub fn vote(env: Env, poll: u32, option: u32, session: BytesN<32>, seq: u64, sig: BytesN<64>) {
    let action = Message::text(&env, "myapp:vote").number(poll.into()).number(option.into()).bytes();
    let who = LoginClient::new(&env, &login_address)
        .authorize(&env.current_contract_address(), &session, &action, &seq, &sig);
    // `who` is the Google identity. Store it, count it, limit it.
}
```

`authorize` fails, and undoes the whole call, unless the session is open, `seq` is its next number, and the signature covers exactly these bytes:

```text
field("totient/v2/action") field(network id) field(login contract)
field(your contract) field(action) field(seq as 8 bytes)
```

Each `field` is its length as 2 bytes, then its bytes. The network id is in hex and contracts are `C...` addresses. Your contract has to be the real caller, so a signature made for your contract is useless in any other.

Rules for actions:

- Put every argument that matters in the action. Whoever sends the transaction can change what you leave out.
- Start with a name for your app. Names that start with `totient:` are reserved.
- Use 1 to 512 bytes.

## 3. Sign in the browser

[`encoding.ts`](../web/src/lib/encoding.ts) builds the same bytes:

```ts
const message = actionMessage(NETWORK_ID, LOGIN, YOUR_CONTRACT, "myapp:vote:1:0", seq);
const sig = ed25519.sign(message, sessionKey);
```

Read `seq` from `session(key).next_seq`. Then anyone may send the call: the user, or a relayer that pays the fee. A relayer can refuse to send it, but it cannot change it.

## 4. Accept a linked wallet

```rust
wallet.require_auth();
let who = LoginClient::new(&env, &login_address).identity_of(&wallet).expect("link this wallet first");
```

The same person gets the same identity either way, so they cannot vote once with each.

## 5. Pay a Google account

Every identity has a smart wallet address, even before its owner creates the wallet. Ask the factory for it and transfer any Stellar token there. The factory's address is in [`testnet.json`](../web/src/deployments/testnet.json).

```rust
#[contractclient(name = "FactoryClient")]
pub trait Factory {
    fn wallet_of(env: Env, identity: BytesN<32>) -> Address;
}

let to = FactoryClient::new(&env, &factory_address).wallet_of(&who);
token::TokenClient::new(&env, &usdc).transfer(&env.current_contract_address(), &to, &amount);
```

The owner opens it later at [/wallet](https://totient-stellar.vercel.app/wallet). A smart wallet is a normal contract account, so it also works in any contract that calls `require_auth`.

## 6. Check for a badge

A badge shows that a Google account signed in and asked for it. Each account gets one, and it can't be moved.

```rust
#[contractclient(name = "BadgeClient")]
pub trait Badge {
    fn is_holder(env: Env, wallet: Address) -> bool;
}

wallet.require_auth();
assert!(BadgeClient::new(&env, &badge_address).is_holder(&wallet));
```

`is_holder` needs a wallet that is linked to the Google account. One account can link several wallets over time, so to pay each account once, count identities and not wallets.

## 7. Accept private sign-ins

With a [private sign-in](../SECURITY.md#private-sign-in), a zero-knowledge proof replaces the Google token and the account number stays off the chain. Your code does not change: give your contract the `privateLogin` address from [`private.json`](../web/src/deployments/private.json) instead of the normal login contract, and sign actions for that address.

- **Use one login contract or the other, not both.** One person has a different identity in each, so they could act twice.
- **There are no linked wallets.** `identity_of` always returns `None` there.
- **Nobody has audited it.** A mistake in the circuit or the verifier could let someone forge a login.

The [private poll](https://totient-stellar.vercel.app/private) is the normal poll contract, set up this way.

## What an identity proves

It proves one Google account, not one human: a person can own several. Trust in it rests on the [key registry](../SECURITY.md#what-you-have-to-trust).

## Test your contract

[`contracts/tests`](../contracts/tests/src/lib.rs) has a `World` with a stand-in for Google's key. It makes real RS256 tokens and session signatures, so your tests can sign people in without Google.
