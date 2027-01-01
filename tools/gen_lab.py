#!/usr/bin/env python3
"""Writes contracts/lab/src/attacks.rs: the Attack Lab's crafted tokens. Each
targets one rule. Attack 0 is an honest token, a control that must pass.

The lab key is not in the key registry, so these tokens can never log in. Its
private half is made here and thrown away.

The tokens bind one network and one login contract:

    python3 tools/gen_lab.py <login contract id> ["<network passphrase>"]
"""
import base64, hashlib, hmac, json, pathlib, struct, sys
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives import hashes

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "contracts/lab/src/attacks.rs"
CLIENT = "1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com"
LOGIN = sys.argv[1]
PASSPHRASE = sys.argv[2] if len(sys.argv) > 2 else "Test SDF Network ; September 2015"
NETWORK = hashlib.sha256(PASSPHRASE.encode()).hexdigest()
OTHER_NETWORK = hashlib.sha256(b"Public Global Stellar Network ; September 2015").hexdigest()
NOW = 1_797_400_000  # the moment the attacks are evaluated at
PUB = hashlib.sha256(b"totient attack lab session").digest()
SESS_EXP = NOW + 1800

def b64(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def field(b): return struct.pack(">H", len(b)) + b
def nonce(network=NETWORK, contract=LOGIN, exp=SESS_EXP):
    buf = field(b"totient/v1/nonce") + field(network.encode()) + field(contract.encode()) + field(PUB) + field(struct.pack(">Q", exp))
    return b64(hashlib.sha256(buf).digest())

def lab_key():
    """A key whose modulus starts 0x80-0x9f, so "signature + modulus" still fits
    in 256 bytes for the out-of-range attack."""
    while True:
        k = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        if (k.public_key().public_numbers().n >> 2040) < 0xa0:
            return k

# The other key has the smaller modulus, so its signatures are in range for the
# lab key too and fail on the signature itself.
other, key = sorted([lab_key(), lab_key()], key=lambda k: k.public_key().public_numbers().n)
n = key.public_key().public_numbers().n
d = key.private_numbers().d
N = n.to_bytes(256, "big")

def claims(**over):
    c = {"iss": "https://accounts.google.com", "azp": CLIENT, "aud": CLIENT, "sub": "110169484474386276334",
         "iat": NOW - 120, "exp": NOW + 3480, "nonce": nonce()}
    for k, v in over.items():
        c[k] = v
    return c

def enc(o): return b64(json.dumps(o, separators=(",", ":")).encode())
HDR = {"alg": "RS256", "kid": "lab-1", "typ": "JWT"}

def signed(payload=None, header=None, k=key, raw_payload=None):
    si = enc(header or HDR) + "." + (raw_payload if raw_payload is not None else enc(payload or claims()))
    return si + "." + b64(k.sign(si.encode(), padding.PKCS1v15(), hashes.SHA256()))

def raw_sig(si, em):
    return pow(int.from_bytes(em, "big"), d, n)

# Each attack names the login contract's error code it must get.
attacks = []
def add(name, what, token, expect, sess_exp=SESS_EXP):
    attacks.append((name, what, token, expect, sess_exp))

honest = signed()
add("Honest token (control)", "A correctly signed token for this session. It must pass, or the lab proves nothing.", honest, 0)

h, p, s = honest.split(".")
add("Tampered claims", "Change the account number after Google signed the token.",
    h + "." + enc(claims(sub="999999999999999999999")) + "." + s, 27)

# PKCS#1 v1.5 with the DigestInfo NULL parameter dropped: lax parsers accept it.
si = enc(HDR) + "." + enc(claims())
digest = hashlib.sha256(si.encode()).digest()
info = bytes.fromhex("302f300b0609608648016503040201") + b"\x04\x20" + digest
em = b"\x00\x01" + b"\xff" * (256 - 3 - len(info)) + b"\x00" + info
add("Loose PKCS#1 padding", "A real RSA signature over a padding variant (DigestInfo without NULL) that lax verifiers accept.",
    si + "." + b64(raw_sig(si, em).to_bytes(256, "big")), 27)

# s + n: the same value mod n, so a verifier that skips the range check accepts it.
for i in range(200):
    si = enc(HDR) + "." + enc(claims(iat=NOW - 120 - i))
    sv = int.from_bytes(key.sign(si.encode(), padding.PKCS1v15(), hashes.SHA256()), "big")
    if sv + n < 1 << 2048:
        add("Signature above the modulus", "Add the modulus to a valid signature: same value mod n, different bytes.",
            si + "." + b64((sv + n).to_bytes(256, "big")), 26)
        break
else:
    raise SystemExit("no signature small enough; rerun")

add("Short signature", "Drop the signature's leading byte, as some encoders do.",
    h + "." + p + "." + b64(base64.urlsafe_b64decode(s + "==")[1:]), 25)
add("alg: none", "An unsigned token that claims it needs no signature.",
    enc({"alg": "none", "kid": "lab-1"}) + "." + enc(claims()) + ".", 4)
si = enc({"alg": "HS256", "kid": "lab-1", "typ": "JWT"}) + "." + enc(claims())
add("HS256 key confusion", "Sign with HMAC, using the public RSA key as the secret.",
    si + "." + b64(hmac.new(N, si.encode(), hashlib.sha256).digest()), 4)
add("Key URL injection (jku)", "Point the verifier at an attacker's key set in the header.",
    signed(header={**HDR, "jku": "https://evil.example/keys"}), 7)
add("Token for another app", "A genuine token issued to a different client ID.",
    signed(claims(aud="1234567890-evil.apps.googleusercontent.com", azp="1234567890-evil.apps.googleusercontent.com")), 13)
add("Look-alike issuer", "An issuer that only looks like Google.",
    signed(claims(iss="https://accounts.google.com.evil.example")), 12)
add("Expired token", "A token whose exp has passed.",
    signed(claims(iat=NOW - 4000, exp=NOW - 400)), 16)
add("Replay on another network", "A token whose nonce binds another Stellar network.",
    signed(claims(nonce=nonce(network=OTHER_NETWORK))), 20)
add("Replay on another contract", "A token whose nonce binds another login contract.",
    signed(claims(nonce=nonce(contract="C" + "A" * 55))), 20)
dup = json.dumps(claims(), separators=(",", ":"))
dup = '{"aud":"1234567890-evil.apps.googleusercontent.com",' + dup[1:]
add("Duplicate claim", "Two \"aud\" claims: parsers disagree on which one wins.",
    signed(raw_payload=b64(dup.encode())), 10)
add("Unregistered signing key", "A well-formed token signed by a key that is not the registered one.",
    signed(k=other), 27)
add("Session outlives token", "Ask for a session that ends after the token expires.",
    signed(claims(exp=NOW + 1000, nonce=nonce(exp=NOW + 1700))), 29, sess_exp=NOW + 1700)

def array(b):
    rows = [", ".join(f"0x{x:02x}" for x in b[i:i + 12]) for i in range(0, len(b), 12)]
    return "[\n" + "".join(f"    {r},\n" for r in rows) + "]"

def text(s): return json.dumps(s, ensure_ascii=False)

out = f"""// Written by tools/gen_lab.py. Do not edit.

pub struct Attack {{
    pub name: &'static str,
    pub what: &'static str,
    /// The login contract's error code this must get, or 0 to pass.
    pub expect: u32,
    pub expires: u64,
    pub token: &'static str,
}}

/// The login contract these tokens name.
pub const LOGIN: &str = {text(LOGIN)};
/// The moment the tokens are checked at, in Unix seconds.
pub const LAB_NOW: u64 = {NOW};
pub const LAB_SESSION: [u8; 32] = {array(PUB)};
pub const LAB_MODULUS: [u8; 256] = {array(N)};

pub const ATTACKS: &[Attack] = &[
"""
for name, what, token, expect, expires in attacks:
    out += f"""    Attack {{
        name: {text(name)},
        what: {text(what)},
        expect: {expect},
        expires: {expires},
        token: {text(token)},
    }},
"""
OUT.write_text(out + "];\n")
print(len(attacks), "attacks")
