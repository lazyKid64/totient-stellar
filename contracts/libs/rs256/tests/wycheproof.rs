//! Every Wycheproof RSASSA-PKCS1-v1_5 SHA-256 vector for 2048-bit keys with
//! exponent 65537, the only exponent this crate accepts.
use sha2::{Digest, Sha256};

#[test]
fn wycheproof_vectors() {
    let file =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../testdata/wycheproof_rsa_signature_2048_sha256_test.json");
    let doc: serde_json::Value = serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap();
    let (mut accepted, mut refused, mut other_exponent) = (0, 0, 0);
    for group in doc["testGroups"].as_array().unwrap() {
        let bytes = |v: &serde_json::Value| hex::decode(v.as_str().unwrap()).unwrap();
        let key = &group["publicKey"];
        if key["publicExponent"] != "010001" {
            other_exponent += group["tests"].as_array().unwrap().len();
            continue;
        }
        let modulus = bytes(&key["modulus"]);
        let n: [u8; 256] = modulus[modulus.len() - 256..].try_into().unwrap();
        for t in group["tests"].as_array().unwrap() {
            let digest: [u8; 32] = Sha256::digest(bytes(&t["msg"])).into();
            let ok = rs256::verify_digest(&n, &digest, &bytes(&t["sig"])).is_ok();
            // "acceptable" marks a missing NULL in the DigestInfo: refused here.
            assert_eq!(ok, t["result"] == "valid", "case {}: {}", t["tcId"], t["comment"]);
            if ok {
                accepted += 1;
            } else {
                refused += 1;
            }
        }
    }
    println!("accepted {accepted}, refused {refused}, other exponent {other_exponent}");
    assert!(accepted > 0 && refused > 200);
}

#[test]
fn modulus_rules() {
    use rs256::{check_modulus, Error};
    let mut n = [0xff; 256];
    assert_eq!(check_modulus(&n), Ok(()));
    n[255] = 0xfe;
    assert_eq!(check_modulus(&n), Err(Error::ModulusEven));
    n[0] = 0x7f;
    assert_eq!(check_modulus(&n), Err(Error::ModulusTopBit));
}

#[test]
fn signature_range_and_length() {
    use rs256::{verify_digest, Error};
    let n = [0xff; 256];
    assert_eq!(verify_digest(&n, &[0; 32], &n), Err(Error::SignatureRange));
    assert_eq!(verify_digest(&n, &[0; 32], &n[1..]), Err(Error::SignatureLength));
    assert_eq!(verify_digest(&n, &[0; 32], &[]), Err(Error::SignatureLength));
}
