//! Rules 1-17: from a raw Google token to an identity. Nothing here touches
//! storage, so `login` and the Attack Lab run exactly the same code. Errors are
//! the numeric codes of [`crate::Error`].
use crate::{Error, MAX_SESSION};
use soroban_sdk::{Bytes, BytesN, Env};
use totient_interface::{Identity, Message};

/// A token copied out of the host, of at most `jwt::MAX_TOKEN_LEN` bytes.
pub struct Raw {
    buf: [u8; jwt::MAX_TOKEN_LEN],
    len: usize,
}

impl Raw {
    pub fn as_slice(&self) -> &[u8] {
        &self.buf[..self.len]
    }
}

pub fn read(_env: &Env, token: &Bytes) -> Result<Raw, u32> {
    let len = token.len() as usize;
    if len > jwt::MAX_TOKEN_LEN {
        return Err(Error::TokenTooLong as u32);
    }
    let mut buf = [0; jwt::MAX_TOKEN_LEN];
    token.copy_into_slice(&mut buf[..len]);
    Ok(Raw { buf, len })
}

/// The hash a session puts in its Google sign-in request as the nonce (rule
/// 14). It names the network, the contract, the session key and its expiry.
pub fn nonce(env: &Env, network: &Bytes, contract: &Bytes, session: &BytesN<32>, expires: u64) -> BytesN<32> {
    let message = Message::new(env)
        .field_str("totient/v1/nonce")
        .field(network)
        .field(contract)
        .field(session.as_ref())
        .field_u64(expires)
        .bytes();
    env.crypto().sha256(&message).to_bytes()
}

/// Applies every stateless rule and returns the token's identity.
pub fn check(
    env: &Env,
    raw: &[u8],
    lookup: impl FnOnce(&[u8]) -> BytesN<256>,
    client_id: &Bytes,
    now: u64,
    nonce: &BytesN<32>,
    expires: u64,
) -> Result<Identity, u32> {
    if expires <= now || expires > now + MAX_SESSION {
        return Err(Error::SessionWindow as u32);
    }
    let token = jwt::Token::parse(raw).map_err(|e| e as u32)?;

    let modulus = lookup(&token.key_id).to_array();
    let digest = env.crypto().sha256(&Bytes::from_slice(env, token.signing_input)).to_array();
    rs256::verify_digest(&modulus, &digest, &token.signature).map_err(|e| match e {
        rs256::Error::ModulusTopBit => Error::ModulusTopBit,
        rs256::Error::ModulusEven => Error::ModulusEven,
        rs256::Error::SignatureLength => Error::SignatureLength,
        rs256::Error::SignatureRange => Error::SignatureRange,
        rs256::Error::BadSignature => Error::BadSignature,
    } as u32)?;

    let audience = client_id.to_alloc_vec();
    let want = jwt::base64url_encode(&nonce.to_array());
    token.check_claims(&audience, now as i64, &want, expires as i64).map_err(|e| e as u32)?;

    // Rule 17. The same Google account has the same identity on every network
    // that uses this client ID. Email and every other claim are never read.
    let message = Message::new(env)
        .field_str("totient/v1/id")
        .field(&Bytes::from_slice(env, jwt::ISSUER))
        .field(client_id)
        .field(&Bytes::from_slice(env, token.subject()))
        .bytes();
    Ok(env.crypto().sha256(&message).to_bytes())
}
