//! Real RS256 tokens, one per attack in the threat model, each with the error
//! it must produce.
use sha2::{Digest, Sha256};

fn check(raw: &str, doc: &serde_json::Value) -> Result<(), String> {
    let text = |k: &str| doc[k].as_str().unwrap();
    let token = jwt::Token::parse(raw.as_bytes()).map_err(|e| format!("{e:?}"))?;
    let n: [u8; 256] = hex::decode(text("modulus")).unwrap().try_into().unwrap();
    let digest = Sha256::digest(token.signing_input).into();
    rs256::verify_digest(&n, &digest, &token.signature).map_err(|e| format!("{e:?}"))?;
    token
        .check_claims(
            text("clientId").as_bytes(),
            doc["now"].as_i64().unwrap(),
            text("nonce").as_bytes(),
            doc["sessionExpiry"].as_i64().unwrap(),
        )
        .map_err(|e| format!("{e:?}"))
}

#[test]
fn every_case() {
    let file = concat!(env!("CARGO_MANIFEST_DIR"), "/../../testdata/jwt_cases.json");
    let doc: serde_json::Value = serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap();
    let cases = doc["cases"].as_array().unwrap();
    assert!(cases.len() > 50);
    for c in cases {
        let want = c["error"].as_str().unwrap().replace("JSON", "Json").replace("UTF", "Utf");
        let got = check(c["token"].as_str().unwrap(), &doc).err().unwrap_or_default();
        assert_eq!(got, want, "{}", c["name"]);
    }
}

#[test]
fn base64url_encoding() {
    for (raw, want) in [("", ""), ("f", "Zg"), ("fo", "Zm8"), ("foo", "Zm9v"), ("foob", "Zm9vYg")] {
        assert_eq!(jwt::base64url_encode(raw.as_bytes()), want.as_bytes());
    }
    assert_eq!(jwt::base64url_encode(&[0xfb, 0xff]), b"-_8");
}
