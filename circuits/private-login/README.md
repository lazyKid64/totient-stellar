# Private sign-in circuit

A zero-knowledge proof of a Google sign-in, written in [Noir](https://noir-lang.org) and proved with UltraHonk. The [private login contract](../../contracts/private-login) verifies it on Stellar.

## What a proof shows

The prover holds an ID token, and:

1. Google's key `modulus` signed it (RS256, the whole padded block compared).
2. Google issued it for Totient's client ID. The claims are read by position, and everything read lies inside the signed part.
3. Its nonce is the hash of `domain`, `session`, `expires` and a random blind.
4. It lives at most an hour, and the session ends before it does.
5. `identity` is the one that the salt key `salt_key` gives to the token's account.

| Public | Private |
| --- | --- |
| `domain`, `session`, `expires`, `modulus`, `salt_key`, `identity` | The token and its signature, the account number, the Workspace domain, the blind, the salt |

## What it does not show

The contract checks these, because the circuit can't: that `modulus` is an active Google key, that `salt_key` is the right one, that `domain` names this network and contract, that the session window is right now, and that the session key is new.

Two things differ from the public login. A proof does not show that `iat` is in the past, because that needs the ledger's time; only Google could issue such a token. And the claims must be in the format and order Google uses today. If Google changes it, proofs stop working until there is a new circuit, but they never get weaker.

## The identity

A hash of the account number would hide nothing: every site you use Google sign-in on knows that number. So the identity also depends on a key that only the salt service has, through a verifiable random function on the Grumpkin curve: `P` is a point derived from the account number, `Y = k·P`, and `identity = H(Y.x)`. The circuit checks a Chaum-Pedersen proof that `Y` was made with the public key `K = k·G`. So one account has exactly one identity, and not even the salt service can make a second one.

## Size and setup

About 108,000 gates, and proofs of 9,152 bytes. UltraHonk has **no setup of its own per circuit**, so there is no secret of ours that could forge a proof. It uses the points of Aztec's public Ignition ceremony from 2020, which is safe if one of its 176 participants was honest.

## Build it yourself

With [nargo 1.0.0](https://github.com/noir-lang/noir/releases/tag/v1.0.0) and [bb 6.1.0](https://github.com/AztecProtocol/aztec-packages/releases/tag/v6.1.0):

```bash
tools/zk/build.sh --check   # the committed circuit and verification key match this source
```

`verification_key()` on the contract returns the key that is really in use.

## Known limits

- **Nobody has audited this circuit.** It also uses [noir-bignum](https://github.com/noir-lang/noir-bignum), whose authors say that it is not fully audited.
- The compiler warns twice about `build_msg_block_helper` in the `sha256` library. We read that code: the lines after the call rebuild every word from the message and compare it, so the warning is a false alarm.
- [`tools/zk/free_witnesses.py`](../../tools/zk/free_witnesses.py) lists the values that no constraint uses. They are the limbs of `redc`, a hint that can only make proving fail.
