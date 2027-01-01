#!/usr/bin/env bash
# Builds every contract and deploys them to Stellar testnet, then writes their
# addresses to web/src/deployments/testnet.json.
#
#   SALT=<64 hex> tools/deploy.sh
#
# The keys are Stellar CLI identities (totient-deployer, totient-attester-1 to
# -3), made and funded here when they do not exist. No secret is printed or
# written to the repository.
set -euo pipefail
cd "$(dirname "$0")/.."

export STELLAR_NETWORK="${STELLAR_NETWORK:-testnet}"
PASSPHRASE="Test SDF Network ; September 2015"
CLIENT_ID="1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com"
# The public wait before a new Google key works. Three hours or more suits a
# real deployment; ten minutes lets a testnet demo start the same day.
KEY_DELAY="${KEY_DELAY:-600}"
# How long each contract's code is paid for: 30 days of 5-second ledgers.
CODE_LEDGERS="${CODE_LEDGERS:-518400}"
SALT="${SALT:-$(openssl rand -hex 32)}"
WASM=contracts/target/wasm32v1-none/release
OUT=web/src/deployments/testnet.json

identity() {
  stellar keys address "$1" >/dev/null 2>&1 || stellar keys generate "$1" --fund >&2
  stellar keys address "$1"
}
# deploy <name> <constructor arguments...>: prints the contract address.
deploy() {
  local name=$1
  shift
  stellar contract deploy --wasm "$WASM/totient_$name.wasm" --source-account totient-deployer \
    --salt "$(printf '%s:%s' "$SALT" "$name" | sha256sum | cut -d' ' -f1)" -- "$@"
  # Users never pay rent for the code, so it is paid here.
  stellar contract extend --wasm "$WASM/totient_$name.wasm" --source-account totient-deployer \
    --durability persistent --ledgers-to-extend "$CODE_LEDGERS" >&2
}

LEDGER=$(stellar ledger latest --output json | python3 -c 'import json,sys; print(json.load(sys.stdin)["sequence"])')
ADMIN=$(identity totient-deployer)
A1=$(identity totient-attester-1)
A2=$(identity totient-attester-2)
A3=$(identity totient-attester-3)
XLM=$(stellar contract id asset --asset native)
# Circle's USDC on testnet.
USDC="${USDC:-$(stellar contract id asset --asset USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5)}"

(cd contracts && stellar contract build)
KEYS=$(deploy keys --admin "$ADMIN" --attesters "[\"$A1\",\"$A2\",\"$A3\"]" --threshold 2 --delay "$KEY_DELAY")
LOGIN=$(deploy login --keys "$KEYS" --client_id "$CLIENT_ID")

# The lab's tokens name the login contract, so they are made for its address.
python3 tools/gen_lab.py "$LOGIN" "$PASSPHRASE"
(cd contracts && cargo fmt -p totient-lab && stellar contract build --package totient-lab)

LAB=$(deploy lab --login "$LOGIN")
POLL=$(deploy poll --login "$LOGIN" --admin "$ADMIN")
GUESTBOOK=$(deploy guestbook --login "$LOGIN")
ACCOUNT=$(deploy account --login "$LOGIN" --keys "$KEYS" --xlm "$XLM")
BADGE=$(deploy badge --login "$LOGIN")
DROP=$(deploy drop --login "$LOGIN" --account "$ACCOUNT" --xlm "$XLM")
WALLET_CODE=$(stellar contract upload --wasm "$WASM/totient_wallet.wasm" --source-account totient-deployer)
stellar contract extend --wasm "$WASM/totient_wallet.wasm" --source-account totient-deployer --durability persistent --ledgers-to-extend "$CODE_LEDGERS" >&2
FACTORY=$(deploy factory --login "$LOGIN" --wallet_code "$WALLET_CODE")
ORG=$(deploy org --login "$LOGIN")
PAYOUT=$(deploy payout --login "$LOGIN" --factory "$FACTORY")

mkdir -p "$(dirname "$OUT")"
cat >"$OUT" <<JSON
{
  "network": "testnet",
  "passphrase": "$PASSPHRASE",
  "fromLedger": $LEDGER,
  "deployer": "$ADMIN",
  "attesters": ["$A1", "$A2", "$A3"],
  "contracts": {
    "login": "$LOGIN",
    "keys": "$KEYS",
    "poll": "$POLL",
    "guestbook": "$GUESTBOOK",
    "account": "$ACCOUNT",
    "badge": "$BADGE",
    "drop": "$DROP",
    "factory": "$FACTORY",
    "org": "$ORG",
    "payout": "$PAYOUT",
    "lab": "$LAB",
    "xlm": "$XLM",
    "usdc": "$USDC"
  }
}
JSON
cat "$OUT"
