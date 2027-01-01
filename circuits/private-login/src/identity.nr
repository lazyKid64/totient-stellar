//! The private identity of a Google account.
//!
//! A plain hash of the account number would not hide it: every site you sign
//! in to with Google knows that number and could compute the same hash. So the
//! identity also depends on a key that only Totient's salt service holds:
//!
//! ```text
//! P = map_to_curve(account)      a point nobody knows the logarithm of
//! Y = k * P                      k: the service's key, K = k * G is public
//! identity = H(Y.x)
//! ```
//!
//! The service sends Y with a Chaum-Pedersen proof that Y/P and K/G have the
//! same logarithm, and the circuit checks it. Together this is a verifiable
//! random function: one account has exactly one identity, and not even the
//! service can make a second one.
use poseidon::poseidon2::Poseidon2;
use std::embedded_curve_ops::{EmbeddedCurvePoint, EmbeddedCurveScalar, multi_scalar_mul};

/// Each try gives a point with chance 1/2, so 1 account in 2^32 has none.
pub global TRIES: u32 = 32;
/// Not a square in the field, so of `a` and `5 * a` exactly one is a square.
global NON_SQUARE: Field = 5;

// Domain separators: the text as a big-endian number.
global TAG_ACCOUNT: Field = 0x746f7469656e742f7a6b2f6163636f756e74; // totient/zk/account
global TAG_CURVE: Field = 0x746f7469656e742f7a6b2f6375727665; // totient/zk/curve
global TAG_PROOF: Field = 0x746f7469656e742f7a6b2f70726f6f66; // totient/zk/proof
global TAG_IDENTITY: Field = 0x746f7469656e742f7a6b2f6964656e74697479; // totient/zk/identity

pub struct SaltProof {
    /// For each try, a square root of the try or of five times the try.
    pub roots: [Field; TRIES],
    /// Y = k * P.
    pub point: [Field; 2],
    /// The Chaum-Pedersen proof (c, s), with s = s[0] + 2^128 * s[1].
    pub challenge: Field,
    pub response: [u128; 2],
}

/// Checks the service's answer and returns the account's identity.
pub fn derive(subject: Field, salt_key: [Field; 2], salt: SaltProof) -> Field {
    let key = on_curve(salt_key);
    let y = on_curve(salt.point);
    let p = map_to_curve(Poseidon2::hash([TAG_ACCOUNT, subject], 2), salt.roots);

    let c = EmbeddedCurveScalar::from_field(salt.challenge);
    let s = EmbeddedCurveScalar::new(salt.response[0] as Field, salt.response[1] as Field);
    let r1 = multi_scalar_mul([EmbeddedCurvePoint::generator(), key], [s, c]);
    let r2 = multi_scalar_mul([p, y], [s, c]);
    let transcript = [TAG_PROOF, key.x, key.y, p.x, p.y, y.x, y.y, r1.x, r1.y, r2.x, r2.y];
    assert(Poseidon2::hash(transcript, 11) == salt.challenge, "salt proof");

    // Only x: the prover may pick either of P and -P, and both give this x.
    Poseidon2::hash([TAG_IDENTITY, y.x], 2)
}

/// The first of `H(seed, 0)`, `H(seed, 1)`, ... that is the x of a point. The
/// prover must show that every earlier one is not, so it cannot skip any.
pub fn map_to_curve(seed: Field, roots: [Field; TRIES]) -> EmbeddedCurvePoint {
    let mut found = false;
    let mut point = EmbeddedCurvePoint::point_at_infinity();
    for i in 0..TRIES {
        let x = Poseidon2::hash([TAG_CURVE, seed, i as Field], 3);
        let y2 = x * x * x - 17;
        assert(y2 != 0);
        let square = roots[i] * roots[i];
        let is_point = square == y2;
        assert(is_point | (square == NON_SQUARE * y2), "wrong root");
        if is_point & !found {
            point = EmbeddedCurvePoint::new(x, roots[i]);
        }
        found = found | is_point;
    }
    assert(found, "no point for this account");
    point
}

/// Grumpkin has a prime order, so every point on it is in the right group. The
/// point at infinity, written (0, 0), is not accepted.
fn on_curve(p: [Field; 2]) -> EmbeddedCurvePoint {
    assert(p[1] * p[1] == p[0] * p[0] * p[0] - 17, "not on the curve");
    EmbeddedCurvePoint::new(p[0], p[1])
}
