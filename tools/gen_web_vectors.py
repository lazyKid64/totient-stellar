#!/usr/bin/env python3
"""Write web/src/lib/vectors.json: byte-exact test vectors for the web app's
encoders, from a second, independent implementation. Deterministic.

Run from the repo root: python3 tools/gen_web_vectors.py
"""

import base64
import hashlib
import json
import pathlib
import struct

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ed25519

ROOT = pathlib.Path(__file__).resolve().parent.parent
CLIENT = "1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com"
NETWORK = hashlib.sha256(b"Test SDF Network ; September 2015").hexdigest()
DEPLOYED = json.loads((ROOT / "web/src/deployments/testnet.json").read_text())["contracts"]
LOGIN, POLL = DEPLOYED["login"], DEPLOYED["poll"]


def sha(b: bytes) -> bytes:
    return hashlib.sha256(b).digest()


def fields(*parts: str | bytes | int) -> bytes:
    out = b""
    for p in parts:
        b = struct.pack(">Q", p) if isinstance(p, int) else p.encode() if isinstance(p, str) else p
        out += struct.pack(">H", len(b)) + b
    return out


def key(seed: bytes) -> tuple[ed25519.Ed25519PrivateKey, bytes]:
    sk = ed25519.Ed25519PrivateKey.from_private_bytes(seed)
    return sk, sk.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)


seed = sha(b"totient web vectors")
sk, pub = key(seed)

nonces = []
for contract, exp in [(LOGIN, 1797001800), (LOGIN + "#link:G", 1), ("C", 2**40 + 7)]:
    nonce = base64.urlsafe_b64encode(sha(fields("totient/v1/nonce", NETWORK, contract, pub, exp))).rstrip(b"=")
    nonces.append({"network": NETWORK, "contract": contract, "exp": exp, "nonce": nonce.decode()})

actions = []
for caller, action, seq in [(POLL, "vote:1:0", 0), ("", "hello", 7), ("C", "é✓", 2**33)]:
    msg = fields("totient/v2/action", NETWORK, LOGIN, caller, action, seq)
    actions.append({"network": NETWORK, "login": LOGIN, "caller": caller, "action": action, "seq": seq})
    actions[-1] |= {"message": msg.hex(), "sig": sk.sign(msg).hex()}

identities = [
    {"sub": sub, "aud": CLIENT, "identity": sha(fields("totient/v1/id", "https://accounts.google.com", CLIENT, sub)).hex()}
    for sub in ["110169484474386276334", "1"]
]

# A gift and a company vote: five invites, so the tree is padded to eight.
who = identities[0]["identity"]
claim = fields("totient/account/claim", NETWORK, DEPLOYED["account"], pub.hex(), who)
invite_pubs = [key(sha(b"invite %d" % i))[1] for i in range(5)]


def tree(leaves: list[bytes]) -> dict:
    """The root over five leaves and the proof of each."""
    levels = [leaves + [bytes(32)] * 3]
    while len(levels[-1]) > 1:
        below = levels[-1]
        levels.append([sha(b"\1" + below[i] + below[i + 1]) for i in range(0, len(below), 2)])
    proofs = [b"".join(level[(i >> d) ^ 1] for d, level in enumerate(levels[:-1])).hex() for i in range(5)]
    return {"root": levels[-1][0].hex(), "proofs": proofs}


org = {
    "pubs": [p.hex() for p in invite_pubs],
    **tree([sha(b"\0" + p) for p in invite_pubs]),
    "invite": fields("totient/org/invite", NETWORK, DEPLOYED["org"], "1", "1", who).hex(),
}

# A list payout of the same five keys, each with its own amount.
amounts = [100_000, 12_500_000, 1, 2**33 + 7, 10_000_000_000]
payout = {
    "amounts": amounts,
    **tree([sha(b"\0" + p + a.to_bytes(16, "big")) for p, a in zip(invite_pubs, amounts)]),
    "slip": fields("totient/payout/slip", NETWORK, DEPLOYED["payout"], "3", "1", who).hex(),
}

out = {
    "network": NETWORK,
    "seed": seed.hex(),
    "pub": pub.hex(),
    "nonces": nonces,
    "actions": actions,
    "identities": identities,
    "claim": claim.hex(),
    "org": org,
    "payout": payout,
}
(ROOT / "web/src/lib/vectors.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
