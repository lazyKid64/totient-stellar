//! Verifies RSASSA-PKCS1-v1_5 signatures with SHA-256 (JWT "RS256") for
//! 2048-bit keys with public exponent 65537.
//!
//! Soroban has no RSA or modular exponentiation host function, so the
//! arithmetic runs in Wasm: Montgomery multiplication over 32 64-bit limbs,
//! 16 squarings and 2 multiplications for the exponent.
//!
//! Verification is encode-then-compare (RFC 8017 section 8.2.2): the expected
//! 256-byte block is built from the digest and compared with the result of the
//! RSA operation. The padding is never parsed, which closes the
//! Bleichenbacher-2006 family of forgeries.
//!
//! The rules are numbered as in the Totient specification:
//!
//! 6. The modulus is 256 bytes, its top bit is set and it is odd. The exponent
//!    is fixed at 65537.
//! 7. The signature is exactly 256 bytes.
//! 8. The signature, as an integer, is less than the modulus.
//! 9. `sig^65537 mod n` equals `00 01 FF.. 00 || DigestInfo(SHA-256) || digest`.
#![no_std]

/// The only accepted modulus and signature length, in bytes.
pub const MODULUS_LEN: usize = 256;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Error {
    /// The modulus does not have its top bit set (rule 6).
    ModulusTopBit,
    /// The modulus is even (rule 6).
    ModulusEven,
    /// The signature is not exactly 256 bytes (rule 7).
    SignatureLength,
    /// The signature is not less than the modulus (rule 8).
    SignatureRange,
    /// The signature does not match (rule 9).
    BadSignature,
}

const LIMBS: usize = MODULUS_LEN / 8;
/// A 2048-bit number, least significant limb first.
type Num = [u64; LIMBS];

/// DER prefix of `DigestInfo { sha256, NULL, OCTET STRING(32) }`.
const DIGEST_INFO: [u8; 19] = [
    0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01, 0x05, 0x00,
    0x04, 0x20,
];

/// Enforces rule 6 on a modulus.
pub fn check_modulus(n: &[u8; MODULUS_LEN]) -> Result<(), Error> {
    if n[0] & 0x80 == 0 {
        return Err(Error::ModulusTopBit);
    }
    if n[MODULUS_LEN - 1] & 1 == 0 {
        return Err(Error::ModulusEven);
    }
    Ok(())
}

/// Checks that `sig` signs the message whose SHA-256 is `digest`, under the
/// public key with modulus `n` (big-endian) and exponent 65537.
pub fn verify_digest(n: &[u8; MODULUS_LEN], digest: &[u8; 32], sig: &[u8]) -> Result<(), Error> {
    check_modulus(n)?;
    let sig: &[u8; MODULUS_LEN] = sig.try_into().map_err(|_| Error::SignatureLength)?;
    let n = load(n);
    let s = load(sig);
    if at_least(&s, &n) {
        return Err(Error::SignatureRange);
    }
    if pow_65537(&s, &n) != load(&encode(digest)) {
        return Err(Error::BadSignature);
    }
    Ok(())
}

/// The 256-byte EMSA-PKCS1-v1_5 encoding of a SHA-256 digest.
fn encode(digest: &[u8; 32]) -> [u8; MODULUS_LEN] {
    const INFO: usize = MODULUS_LEN - 32 - DIGEST_INFO.len();
    let mut em = [0xff; MODULUS_LEN];
    em[0] = 0x00;
    em[1] = 0x01;
    em[INFO - 1] = 0x00;
    em[INFO..INFO + DIGEST_INFO.len()].copy_from_slice(&DIGEST_INFO);
    em[MODULUS_LEN - 32..].copy_from_slice(digest);
    em
}

fn load(b: &[u8; MODULUS_LEN]) -> Num {
    let mut r = [0; LIMBS];
    for (limb, chunk) in r.iter_mut().rev().zip(b.as_chunks::<8>().0) {
        *limb = u64::from_be_bytes(*chunk);
    }
    r
}

fn at_least(a: &Num, b: &Num) -> bool {
    for i in (0..LIMBS).rev() {
        if a[i] != b[i] {
            return a[i] > b[i];
        }
    }
    true
}

/// `a -= b`, modulo 2^2048.
fn sub(a: &mut Num, b: &Num) {
    let mut borrow = false;
    for i in 0..LIMBS {
        let (x, p) = a[i].overflowing_sub(b[i]);
        let (y, q) = x.overflowing_sub(borrow as u64);
        a[i] = y;
        borrow = p | q;
    }
}

/// Montgomery product `a * b / 2^2048 mod n` (coarsely integrated operand
/// scanning). `k` is `-1/n mod 2^64`.
fn mont_mul(a: &Num, b: &Num, n: &Num, k: u64) -> Num {
    let mut t = [0u64; LIMBS + 2];
    for &ai in a {
        let mut carry = 0u128;
        for j in 0..LIMBS {
            let v = t[j] as u128 + ai as u128 * b[j] as u128 + carry;
            t[j] = v as u64;
            carry = v >> 64;
        }
        let v = t[LIMBS] as u128 + carry;
        t[LIMBS] = v as u64;
        t[LIMBS + 1] = (v >> 64) as u64;

        let m = t[0].wrapping_mul(k);
        let mut carry = (t[0] as u128 + m as u128 * n[0] as u128) >> 64;
        for j in 1..LIMBS {
            let v = t[j] as u128 + m as u128 * n[j] as u128 + carry;
            t[j - 1] = v as u64;
            carry = v >> 64;
        }
        let v = t[LIMBS] as u128 + carry;
        t[LIMBS - 1] = v as u64;
        t[LIMBS] = t[LIMBS + 1] + (v >> 64) as u64;
    }
    let mut r = [0; LIMBS];
    r.copy_from_slice(&t[..LIMBS]);
    if t[LIMBS] != 0 || at_least(&r, n) {
        sub(&mut r, n);
    }
    r
}

/// `s^65537 mod n`, for `s < n` and an odd `n` with its top bit set.
fn pow_65537(s: &Num, n: &Num) -> Num {
    // Newton's iteration doubles the correct low bits each step: 1, 2, .. 64.
    let mut inv = 1u64;
    for _ in 0..6 {
        inv = inv.wrapping_mul(2u64.wrapping_sub(n[0].wrapping_mul(inv)));
    }
    let k = inv.wrapping_neg();

    // R^2 mod n, with R = 2^2048. Start from R mod n = R - n (the top bit of n
    // is set), double 64 times to reach 2^64 * R, then square up to 2^2048 * R.
    let mut r2 = [0; LIMBS];
    sub(&mut r2, n);
    for _ in 0..64 {
        let overflow = r2[LIMBS - 1] >> 63 == 1;
        for i in (1..LIMBS).rev() {
            r2[i] = r2[i] << 1 | r2[i - 1] >> 63;
        }
        r2[0] <<= 1;
        if overflow || at_least(&r2, n) {
            sub(&mut r2, n);
        }
    }
    for _ in 0..5 {
        r2 = mont_mul(&r2, &r2, n, k);
    }

    let mut y = mont_mul(s, &r2, n, k);
    for _ in 0..16 {
        y = mont_mul(&y, &y, n, k);
    }
    // Multiplying by plain s also takes the result out of Montgomery form.
    mont_mul(&y, s, n, k)
}
