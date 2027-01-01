#!/usr/bin/env python3
"""Posts Google's current signing keys to the key registry on testnet, as two
attesters. A key works after the registry's public delay. Run it again when
Google publishes a new key, or to renew one that is about to expire.

    python3 tools/attest.py
"""
import base64, json, os, pathlib, subprocess, time, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
GOOGLE = "https://www.googleapis.com/oauth2/v3/certs"
ATTESTERS = ["totient-attester-1", "totient-attester-2"]
RENEW_BEFORE = 10 * 86400
KEYS = json.loads((ROOT / "web/src/deployments/testnet.json").read_text())["contracts"]["keys"]


def call(source, *args):
    cmd = ["stellar", "contract", "invoke", "--network", os.environ.get("STELLAR_NETWORK", "testnet"), "--id", KEYS, "--source-account", source, "--", *args]
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout.strip()


info = json.loads(call(ATTESTERS[0], "info"))
known = {k["kid"]: k for k in info["keys"]}
with urllib.request.urlopen(GOOGLE) as r:
    published = json.load(r)["keys"]

for key in published:
    kid, raw = key["kid"], base64.urlsafe_b64decode(key["n"] + "==")
    assert key["kty"] == "RSA" and key["e"] == "AQAB" and len(raw) == 256, f"unexpected key {kid}"
    on_chain = known.get(kid)
    if on_chain and int(on_chain["expires"]) - time.time() > RENEW_BEFORE:
        print(f"{kid}: already posted")
        continue
    for a in ATTESTERS:
        call(a, "propose_key", "--attester", a, "--kid", kid, "--modulus", raw.hex())
        print(f"{kid}: approved by {a}")
