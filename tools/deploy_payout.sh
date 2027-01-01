#!/usr/bin/env bash
# Deploys the list payout contract to Stellar testnet next to contracts that
# tools/deploy.sh already deployed, and adds its address to
# web/src/deployments/testnet.json. The contract has no admin, so the key that
# deploys it has no power over it afterwards.
#
#   tools/deploy_payout.sh
set -euo pipefail
cd "$(dirname "$0")/.."

export STELLAR_NETWORK="${STELLAR_NETWORK:-testnet}"
CODE_LEDGERS="${CODE_LEDGERS:-518400}"
SOURCE=totient-payout-deployer
WASM=contracts/target/wasm32v1-none/release/totient_payout.wasm
OUT=web/src/deployments/testnet.json
of() { node -p "require('./$OUT').contracts.$1"; }

stellar keys address "$SOURCE" >/dev/null 2>&1 || stellar keys generate "$SOURCE" --fund >&2
(cd contracts && stellar contract build --package totient-payout)
PAYOUT=$(stellar contract deploy --wasm "$WASM" --source-account "$SOURCE" -- --login "$(of login)" --factory "$(of factory)")
# Users never pay rent for the code, so it is paid here.
stellar contract extend --wasm "$WASM" --source-account "$SOURCE" --durability persistent --ledgers-to-extend "$CODE_LEDGERS" >&2
sed -i "s/^    \"org\": .*/&\n    \"payout\": \"$PAYOUT\",/" "$OUT"
echo "$PAYOUT"
