//! Parses and checks Google ID tokens (RS256 JWTs) for Totient, strictly.
//!
//! Every rule is numbered as in the Totient specification, and every failure
//! names its rule. The crate holds no state and does no hashing: the caller
//! supplies the key and the SHA-256, so it runs the same in a contract and in
//! a native test.
//!
//! ```text
//! let token = Token::parse(raw)?;                         // rules 1-4
//! // rule 5: look token.key_id up in the key registry
//! // rules 6-9: rs256::verify_digest over token.signing_input
//! token.check_claims(client_id, now, want_nonce, expiry)?; // rules 10-15
//! ```
#![no_std]
extern crate alloc;

mod base64url;
mod json;

pub use base64url::encode as base64url_encode;
pub use json::Value;

use alloc::vec::Vec;

/// Longest accepted token (rule 1). Google ID tokens are about 1 KB.
pub const MAX_TOKEN_LEN: usize = 2048;
/// How far in the future a token may have been issued, in seconds (rule 12).
pub const MAX_CLOCK_SKEW: i64 = 60;
/// Longest token lifetime, in seconds (rule 12).
pub const MAX_LIFETIME: i64 = 3600;

/// Google uses both spellings of its issuer (rule 10).
pub const ISSUER: &[u8] = b"https://accounts.google.com";
const ISSUER_SHORT: &[u8] = b"accounts.google.com";

const MAX_KEY_ID_LEN: usize = 128;
const MAX_SUBJECT_LEN: usize = 255;
/// Header fields that could point a verifier at another key or algorithm.
const FORBIDDEN_HEADER: [&[u8]; 9] =
    [b"crit", b"jku", b"jwk", b"x5u", b"x5c", b"x5t", b"x5t#S256", b"zip", b"enc"];

/// Why a token was refused. The numbers are the login contract's error codes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    TooLong = 1,
    Segments = 2,
    Base64 = 3,
    HeaderAlg = 4,
    HeaderKid = 5,
    HeaderTyp = 6,
    HeaderField = 7,
    Json = 8,
    JsonDepth = 9,
    DuplicateKey = 10,
    Utf8 = 11,
    Issuer = 12,
    Audience = 13,
    AuthorizedParty = 14,
    TimeClaims = 15,
    Expired = 16,
    IssuedInFuture = 17,
    Lifetime = 18,
    Subject = 19,
    Nonce = 20,
    IssuedAt = 21,
    NotBefore = 22,
    SessionOutlivesToken = 29,
}

/// A parsed, not yet verified, ID token.
pub struct Token<'a> {
    pub key_id: Vec<u8>,
    /// `header "." payload`, as received: what the signature covers.
    pub signing_input: &'a [u8],
    pub signature: Vec<u8>,
    claims: json::Object,
}

impl<'a> Token<'a> {
    /// Applies rules 1-4. Checks neither the signature nor the claims.
    pub fn parse(raw: &'a [u8]) -> Result<Self, Error> {
        if raw.len() > MAX_TOKEN_LEN {
            return Err(Error::TooLong);
        }
        let mut parts = raw.split(|&c| c == b'.');
        let (Some(header), Some(payload), Some(signature), None) =
            (parts.next(), parts.next(), parts.next(), parts.next())
        else {
            return Err(Error::Segments);
        };
        let key_id = check_header(&json::parse_object(&base64url::decode(header)?)?)?;
        Ok(Token {
            key_id,
            claims: json::parse_object(&base64url::decode(payload)?)?,
            signature: base64url::decode(signature)?,
            signing_input: &raw[..header.len() + 1 + payload.len()],
        })
    }

    /// Applies rules 10-15. `now` is the ledger time in Unix seconds,
    /// `want_nonce` the nonce of the session being opened and `session_expiry`
    /// when that session would end.
    pub fn check_claims(
        &self,
        client_id: &[u8],
        now: i64,
        want_nonce: &[u8],
        session_expiry: i64,
    ) -> Result<(), Error> {
        match self.string(b"iss") {
            Some(iss) if iss == ISSUER || iss == ISSUER_SHORT => {}
            _ => return Err(Error::Issuer),
        }
        if client_id.is_empty() || self.string(b"aud") != Some(client_id) {
            return Err(Error::Audience);
        }
        if self.claims.get(b"azp").is_some() && self.string(b"azp") != Some(client_id) {
            return Err(Error::AuthorizedParty);
        }
        let (Some(exp), Some(iat)) = (self.integer(b"exp"), self.integer(b"iat")) else {
            return Err(Error::TimeClaims);
        };
        if now >= exp {
            return Err(Error::Expired);
        }
        if iat < 0 {
            return Err(Error::IssuedAt); // so that exp - iat cannot overflow
        }
        if iat > now + MAX_CLOCK_SKEW {
            return Err(Error::IssuedInFuture);
        }
        if exp < iat || exp - iat > MAX_LIFETIME {
            return Err(Error::Lifetime);
        }
        if self.claims.get(b"nbf").is_some()
            && !matches!(self.integer(b"nbf"), Some(nbf) if nbf <= now + MAX_CLOCK_SKEW)
        {
            return Err(Error::NotBefore);
        }
        if self.subject().is_empty() || self.subject().len() > MAX_SUBJECT_LEN {
            return Err(Error::Subject);
        }
        if want_nonce.is_empty() || self.string(b"nonce") != Some(want_nonce) {
            return Err(Error::Nonce);
        }
        if session_expiry > exp {
            return Err(Error::SessionOutlivesToken);
        }
        Ok(())
    }

    /// The Google account number, or empty if the claim is not a string.
    pub fn subject(&self) -> &[u8] {
        self.string(b"sub").unwrap_or_default()
    }

    fn string(&self, name: &[u8]) -> Option<&[u8]> {
        match self.claims.get(name) {
            Some(Value::String(s)) => Some(s),
            _ => None,
        }
    }

    fn integer(&self, name: &[u8]) -> Option<i64> {
        match self.claims.get(name) {
            Some(Value::Integer(n)) => Some(*n),
            _ => None,
        }
    }
}

/// Rule 3. Returns the key id.
fn check_header(h: &json::Object) -> Result<Vec<u8>, Error> {
    if FORBIDDEN_HEADER.iter().any(|f| h.get(f).is_some()) {
        return Err(Error::HeaderField);
    }
    if !matches!(h.get(b"alg"), Some(Value::String(s)) if s == b"RS256") {
        return Err(Error::HeaderAlg);
    }
    if !matches!(h.get(b"typ"), None | Some(Value::String(_)))
        || matches!(h.get(b"typ"), Some(Value::String(s)) if s != b"JWT")
    {
        return Err(Error::HeaderTyp);
    }
    match h.get(b"kid") {
        Some(Value::String(s)) if !s.is_empty() && s.len() <= MAX_KEY_ID_LEN => Ok(s.clone()),
        _ => Err(Error::HeaderKid),
    }
}
