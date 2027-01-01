use crate::Error;
use alloc::vec::Vec;

const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

fn value(c: u8) -> Result<u32, Error> {
    Ok(match c {
        b'A'..=b'Z' => c - b'A',
        b'a'..=b'z' => c - b'a' + 26,
        b'0'..=b'9' => c - b'0' + 52,
        b'-' => 62,
        b'_' => 63,
        _ => return Err(Error::Base64),
    } as u32)
}

/// Decodes one JWT segment as canonical base64url (rule 2): no padding, no
/// whitespace, and zero unused trailing bits, so that each byte string has
/// exactly one accepted encoding.
pub fn decode(s: &[u8]) -> Result<Vec<u8>, Error> {
    let mut out = Vec::with_capacity(s.len() / 4 * 3 + 2);
    for chunk in s.chunks(4) {
        let mut bits = 0;
        for &c in chunk {
            bits = bits << 6 | value(c)?;
        }
        match chunk.len() {
            4 => out.extend_from_slice(&[(bits >> 16) as u8, (bits >> 8) as u8, bits as u8]),
            3 if bits & 0x03 == 0 => out.extend_from_slice(&[(bits >> 10) as u8, (bits >> 2) as u8]),
            2 if bits & 0x0f == 0 => out.push((bits >> 4) as u8),
            _ => return Err(Error::Base64),
        }
    }
    Ok(out)
}

/// Unpadded base64url.
pub fn encode(b: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(b.len() * 4 / 3 + 2);
    for chunk in b.chunks(3) {
        let mut bits = 0u32;
        for i in 0..3 {
            bits = bits << 8 | chunk.get(i).copied().unwrap_or(0) as u32;
        }
        for i in 0..=chunk.len() {
            out.push(ALPHABET[(bits >> (18 - 6 * i) & 63) as usize]);
        }
    }
    out
}
