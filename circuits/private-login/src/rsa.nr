//! RSASSA-PKCS1-v1_5 with SHA-256, for 2048-bit keys with exponent 65537. As in
//! the login contract, the whole padded block is rebuilt and compared, never
//! parsed.
use bignum::params::BigNumParams;
use bignum::RuntimeBigNum;

/// 120-bit limbs, least significant first.
pub type Limbs = [u128; 18];

/// `redc` is the modulus's Barrett parameter. It only helps the prover: a wrong
/// one makes proving fail, it cannot make a bad signature pass.
pub fn verify(digest: [u8; 32], signature: Limbs, modulus: Limbs, redc: Limbs) {
    let params: BigNumParams<18, 2048> = BigNumParams::new(false, modulus, redc);
    let sig = RuntimeBigNum::from_array(params, signature);
    let mut power = sig;
    for _ in 0..16 {
        power = power.sqr();
    }
    power = power * sig;
    // Equal as integers, which is stricter than equal modulo the key.
    assert(power.get_limbs() == encode(digest), "bad signature");
}

/// `00 01 FF.. 00 || DigestInfo(SHA-256) || digest`, as limbs.
fn encode(digest: [u8; 32]) -> Limbs {
    let info: [u8; 19] = [
        0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01,
        0x05, 0x00, 0x04, 0x20,
    ];
    let mut block: [u8; 256] = [0xff; 256]; // big-endian
    block[0] = 0;
    block[1] = 1;
    block[204] = 0;
    for i in 0..19 {
        block[205 + i] = info[i];
    }
    for i in 0..32 {
        block[224 + i] = digest[i];
    }
    let mut limbs = [0; 18];
    for i in 0..18 {
        let mut limb: Field = 0;
        for j in 0..15 {
            let k = 15 * i + 14 - j; // byte index from the end
            if k < 256 {
                limb = limb * 256 + block[255 - k] as Field;
            }
        }
        limbs[i] = limb as u128;
    }
    limbs
}
