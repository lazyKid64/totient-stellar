//! Totient's private sign-in circuit.
//!
//! A proof says: "I hold an ID token that Google signed for Totient's client
//! ID. Its nonce commits to this session key, this expiry and this contract,
//! the token outlives the session, and `identity` is the private identity of
//! its Google account." It reveals neither the token nor the account number.
//!
//! What the proof does NOT say, and the contract must check itself:
//! - that `modulus` is a Google key that is active now,
//! - that `salt_key` is the salt service's key,
//! - that `domain` names this network and this contract,
//! - that `expires` is in the future and at most an hour away,
//! - that the session key was not used before.

mod base64;
mod identity;
mod payload;
mod rsa;
mod tests;

use identity::SaltProof;

/// Header, ".", and the longest payload, all in base64url.
global MAX_SIGNED: u32 = payload::HEADER_CHARS + 1 + payload::MAX_CHARS;

fn main(
    // What the contract knows.
    domain: pub Field,
    session: pub [Field; 2],
    expires: pub u64,
    modulus: pub [u128; 18],
    salt_key: pub [Field; 2],
    // The token.
    kid: [u8; payload::KID_LEN],
    claims: [u8; payload::MAX_LEN],
    claims_chars: u32,
    sub_len: u32,
    domain_len: u32,
    signature: [u128; 18],
    redc: [u128; 18],
    // What the nonce hides, and the salt service's answer.
    blind: [u8; 32],
    salt: SaltProof,
) -> pub Field {
    // 1. Google signed exactly these bytes.
    let signed = payload::signed_bytes(kid, claims);
    assert(claims_chars <= payload::MAX_CHARS, "payload too long");
    let digest = sha256::sha256_var(signed, payload::HEADER_CHARS + 1 + claims_chars);
    rsa::verify(digest, signature, modulus, redc);

    // 2. They say what we need, all of it inside the signed part.
    let token = payload::parse(claims, claims_chars, sub_len, domain_len);

    // 3. The nonce commits to the session, its expiry and the contract.
    let nonce = payload::nonce(domain, session, expires, blind);
    assert(token.nonce == payload::hex(nonce), "wrong nonce");

    // 4. The session ends before the token, which lives at most an hour.
    assert(token.issued <= token.expires, "token times");
    assert(token.expires - token.issued <= 3600, "token lives too long");
    assert(expires <= token.expires, "session outlives the token");

    // 5. The identity is the one the salt key gives to this account.
    identity::derive(token.subject, salt_key, salt)
}
