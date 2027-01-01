use soroban_sdk::contracterror;

/// Why the contract refused. Codes 1 to 29 match the `jwt` crate's errors, the
/// RSA rules and the session window, and are what `explain` returns.
#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// Rule 1: longer than 2048 bytes.
    TokenTooLong = 1,
    /// Rule 1: not exactly three segments.
    Segments = 2,
    /// Rule 2: not canonical base64url.
    Base64 = 3,
    /// Rule 3: `alg` is not RS256.
    HeaderAlg = 4,
    /// Rule 3: `kid` is missing or not a short string.
    HeaderKid = 5,
    /// Rule 3: `typ` is present and not JWT.
    HeaderTyp = 6,
    /// Rule 3: a field that could redirect the verifier.
    HeaderField = 7,
    /// Rule 4: malformed JSON.
    Json = 8,
    /// Rule 4: nested too deeply.
    JsonDepth = 9,
    /// Rule 4: a duplicate key.
    DuplicateKey = 10,
    /// Rule 4: invalid UTF-8 or a lone surrogate.
    Utf8 = 11,
    /// Rule 10: not issued by Google.
    Issuer = 12,
    /// Rule 11: issued to another app.
    Audience = 13,
    /// Rule 11: `azp` is another app.
    AuthorizedParty = 14,
    /// Rule 12: `exp` or `iat` is not an integer.
    TimeClaims = 15,
    /// Rule 12: expired.
    Expired = 16,
    /// Rule 12: issued in the future.
    IssuedInFuture = 17,
    /// Rule 12: lives longer than an hour.
    Lifetime = 18,
    /// Rule 13: `sub` is not a string of 1 to 255 bytes.
    Subject = 19,
    /// Rule 14: the nonce does not name this network, contract and session.
    Nonce = 20,
    /// Rule 12: `iat` is negative.
    IssuedAt = 21,
    /// Rule 12: not valid yet.
    NotBefore = 22,
    /// Rule 6: the modulus is not a 2048-bit number.
    ModulusTopBit = 23,
    /// Rule 6: the modulus is even.
    ModulusEven = 24,
    /// Rule 7: the signature is not 256 bytes.
    SignatureLength = 25,
    /// Rule 8: the signature is not less than the modulus.
    SignatureRange = 26,
    /// Rule 9: the signature does not match.
    BadSignature = 27,
    /// Rule 15: the session must end within the next hour.
    SessionWindow = 28,
    /// Rule 15: the session would outlive the token.
    SessionOutlivesToken = 29,
    /// Rule 16: the token was already used.
    TokenUsed = 30,
    /// The session key is already signed in.
    SessionInUse = 31,
    /// Rule 18: no session for this key.
    UnknownSession = 32,
    /// Rule 18: the session ended.
    SessionExpired = 33,
    /// Rule 18: not the next sequence number.
    WrongSequence = 34,
    /// An action is 1 to 512 bytes.
    ActionLength = 35,
    /// Actions that start with `totient:` are reserved.
    ReservedAction = 36,
    /// The wallet has no link.
    NotLinked = 37,
}
