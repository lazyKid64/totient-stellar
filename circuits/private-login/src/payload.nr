//! Reads Google's token by position. Google writes a fixed header and always
//! the same claims in the same order, so the circuit compares whole stretches
//! of text with what they must be and reads only what is left. Nothing is
//! searched for, so there is no second place where a claim could be found.
//! If Google changes its format, proofs stop working; they do not get weaker.
use crate::base64;

pub global KID_LEN: u32 = 40;
pub global HEADER_CHARS: u32 = 102;
/// Longest payload, in bytes and in base64url characters.
pub global MAX_LEN: u32 = 540;
pub global MAX_CHARS: u32 = 720;
/// Longest account number. Google's have 21 digits today.
pub global MAX_SUB: u32 = 24;
/// Longest Google Workspace domain.
pub global MAX_DOMAIN: u32 = 64;

/// The claims before the account number. They fix the issuer and the audience.
global PREFIX: [u8; 208] = "{\"iss\":\"https://accounts.google.com\",\"azp\":\"1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com\",\"aud\":\"1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com\",\"sub\":\""
    .as_bytes();
global NONCE_TAG: [u8; 16] = "totient/zk/nonce".as_bytes();

pub struct Claims {
    /// The account number's digits as one number in base 256. It fits a field
    /// element, and no digit is a zero byte, so no two numbers look the same.
    pub subject: Field,
    pub nonce: [u8; 64],
    pub issued: u64,
    pub expires: u64,
}

/// `base64url(header) "." base64url(payload)`. Characters after the end of the
/// real payload are not part of what Google signed: `parse` stays before it.
pub fn signed_bytes(kid: [u8; KID_LEN], payload: [u8; MAX_LEN]) -> [u8; crate::MAX_SIGNED] {
    let before = "{\"alg\":\"RS256\",\"kid\":\"".as_bytes();
    let after = "\",\"typ\":\"JWT\"}".as_bytes();
    let mut header = [0; 78]; // 76 bytes, and 2 zeros that the cut below drops
    for i in 0..22 {
        header[i] = before[i];
    }
    for i in 0..KID_LEN {
        assert(is_hex(kid[i]), "key id");
        header[22 + i] = kid[i];
    }
    for i in 0..14 {
        header[62 + i] = after[i];
    }
    let h: [u8; 104] = base64::encode(header);
    let p: [u8; MAX_CHARS] = base64::encode(payload);
    let mut out = [0; crate::MAX_SIGNED];
    for i in 0..HEADER_CHARS {
        out[i] = h[i];
    }
    out[HEADER_CHARS] = 0x2e; // "."
    for i in 0..MAX_CHARS {
        out[HEADER_CHARS + 1 + i] = p[i];
    }
    out
}

/// Reads the claims of a payload of `chars` base64url characters:
///
/// ```text
/// PREFIX <sub> " [,"hd":"<domain>"] ,"nonce":"<64 hex>","nbf":<10>,"iat":<10>,"exp":<10>,
/// ```
pub fn parse(payload: [u8; MAX_LEN], chars: u32, sub_len: u32, domain_len: u32) -> Claims {
    for i in 0..208 {
        assert(payload[i] == PREFIX[i], "issuer or audience");
    }

    // The account number: digits up to the closing quote.
    assert((sub_len >= 1) & (sub_len <= MAX_SUB), "account number length");
    let mut subject: Field = 0;
    for i in 0..MAX_SUB {
        if i < sub_len {
            let c = payload[208 + i];
            assert(is_digit(c), "account number");
            subject = subject * 256 + c as Field;
        }
    }
    let mut at = 208 + sub_len;
    at = expect(payload, at, "\"".as_bytes());

    // Accounts of a Google Workspace have their domain here.
    assert(domain_len <= MAX_DOMAIN, "domain length");
    if domain_len != 0 {
        let start = expect(payload, at, ",\"hd\":\"".as_bytes());
        for i in 0..MAX_DOMAIN {
            if i < domain_len {
                assert(is_domain(payload[start + i]), "domain");
            }
        }
        at = expect(payload, start + domain_len, "\"".as_bytes());
    }

    at = expect(payload, at, ",\"nonce\":\"".as_bytes());
    let mut nonce = [0; 64];
    for i in 0..64 {
        nonce[i] = payload[at + i];
    }
    at = expect(payload, at + 64, "\",\"nbf\":".as_bytes());
    let _ = seconds(payload, at);
    at = expect(payload, at + 10, ",\"iat\":".as_bytes());
    let issued = seconds(payload, at);
    at = expect(payload, at + 10, ",\"exp\":".as_bytes());
    let expires = seconds(payload, at);
    at = expect(payload, at + 10, ",".as_bytes());

    // `at` bytes were read. All their characters must be inside the signature,
    // or a prover could write the claims after the end of a real token.
    assert(4 * at <= 3 * chars, "claims outside the signed part");
    Claims { subject, nonce, issued, expires }
}

/// The hash a browser sends to Google as the nonce. `blind` is random, so that
/// Google cannot match the nonce with the session key it later sees on chain.
pub fn nonce(domain: Field, session: [Field; 2], expires: u64, blind: [u8; 32]) -> [u8; 32] {
    let mut m = [0; 119];
    for i in 0..16 {
        m[i] = NONCE_TAG[i];
    }
    let d: [u8; 31] = domain.to_be_bytes();
    for i in 0..31 {
        m[16 + i] = d[i];
    }
    for half in 0..2 {
        let s: [u8; 16] = session[half].to_be_bytes();
        for i in 0..16 {
            m[47 + 16 * half + i] = s[i];
        }
    }
    let e: [u8; 8] = (expires as Field).to_be_bytes();
    for i in 0..8 {
        m[79 + i] = e[i];
    }
    for i in 0..32 {
        m[87 + i] = blind[i];
    }
    sha256::digest(m)
}

pub fn hex(bytes: [u8; 32]) -> [u8; 64] {
    let digits = "0123456789abcdef".as_bytes();
    let mut out = [0; 64];
    for i in 0..32 {
        // Safety: two 4-bit halves that add up to the byte are its only ones.
        let (high, low) = unsafe { halves(bytes[i] as u32) };
        (high as Field).assert_max_bit_size::<4>();
        (low as Field).assert_max_bit_size::<4>();
        assert(high as Field * 16 + low as Field == bytes[i] as Field);
        out[2 * i] = digits[high];
        out[2 * i + 1] = digits[low];
    }
    out
}

unconstrained fn halves(byte: u32) -> (u32, u32) {
    (byte >> 4, byte & 15)
}

/// Requires `text` at position `at` and returns the position after it.
fn expect<let N: u32>(payload: [u8; MAX_LEN], at: u32, text: [u8; N]) -> u32 {
    for i in 0..N {
        assert(payload[at + i] == text[i], "unexpected token format");
    }
    at + N
}

/// A Unix time of exactly 10 digits, which covers the years 2001 to 2286.
fn seconds(payload: [u8; MAX_LEN], at: u32) -> u64 {
    let mut n: Field = 0;
    for i in 0..10 {
        let c = payload[at + i];
        assert(is_digit(c), "time");
        n = n * 10 + (c as Field - 48);
    }
    n as u64
}

fn is_digit(c: u8) -> bool {
    (c >= 48) & (c <= 57)
}

fn is_hex(c: u8) -> bool {
    is_digit(c) | ((c >= 97) & (c <= 102))
}

fn is_domain(c: u8) -> bool {
    is_digit(c) | ((c >= 97) & (c <= 122)) | ((c >= 65) & (c <= 90)) | (c == 45) | (c == 46)
}
