#!/usr/bin/env python3
"""Lists the values of the private sign-in circuit that no constraint uses, so
that a dishonest prover could choose them freely. Only `redc` may be there: a
wrong one makes proving fail, it cannot make a bad signature pass.

    cd circuits/private-login
    nargo compile --force --print-acir --silence-warnings | python3 ../../tools/zk/free_witnesses.py
"""
import re
import sys

# Witness numbers of the 18 limbs of `redc`, which follow the inputs before it.
BEFORE = 24 + 40 + 540 + 3 + 18
REDC = set(range(BEFORE, BEFORE + 18))

seen, used = set(), set()
for line in sys.stdin:
    if line.startswith("unconstrained func"):
        break
    witnesses = {int(w) for w in re.findall(r"\bw(\d+)\b", line)}
    seen |= witnesses
    # A hint or a bare range check does not tie a value to any other.
    if not line.startswith(("BRILLIG CALL", "BLACKBOX::RANGE", "private", "public", "return")):
        used |= witnesses
free = seen - used
print(f"{len(seen)} values, {len(free)} unused by any constraint")
if free != REDC:
    sys.exit(f"unexpected: {sorted(free ^ REDC)}")
print("they are exactly the limbs of redc, as intended")
