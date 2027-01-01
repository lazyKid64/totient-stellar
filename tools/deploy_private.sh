#!/usr/bin/env bash
# Deploys private sign-in to Stellar testnet next to contracts that tools/
# deploy.sh already deployed: the private login contract, which reads the same
# key registry, and a poll that accepts private sign-ins only. Writes their
# addresses to web/src/deployments/private.json.
#
#   SALT_SECRET=<64 hex> tools/deploy_private.sh
#
# SALT_SECRET is the salt service's key, the same as in the web server's
# environment. Make one with `node tools/zk/salt_key.mjs new`. The contract keeps
# its public half for good: lose the secret and nobody can sign in privately,
# leak it and anyone can match private identities with account numbers.
set -euo pipefail
cd "$(dirname "$0")/.."

export STELLAR_NETWORK="${STELLAR_NETWORK:-testnet}"
CODE_LEDGERS="${CODE_LEDGERS:-518400}"
SOURCE=totient-private-deployer
WASM=contracts/target/wasm32v1-none/release
KEYS=$(node -p 'require("./web/src/deployments/testnet.json").contracts.keys')
SALT_KEY=$(node --no-warnings --experimental-strip-types tools/zk/salt_key.mjs public)

deploy() {
  local name=$1
  shift
  stellar contract deploy --wasm "$WASM/totient_$name.wasm" --source-account "$SOURCE" -- "$@"
  # Users never pay rent for the code, so it is paid here.
  stellar contract extend --wasm "$WASM/totient_$name.wasm" --source-account "$SOURCE" \
    --durability persistent --ledgers-to-extend "$CODE_LEDGERS" >&2
}

stellar keys address "$SOURCE" >/dev/null 2>&1 || stellar keys generate "$SOURCE" --fund >&2
ADMIN=$(stellar keys address "$SOURCE")
(cd contracts && stellar contract build --package totient-private-login && stellar contract build --package totient-poll)
LOGIN=$(deploy private_login --keys "$KEYS" --salt_key "$SALT_KEY")
POLL=$(deploy poll --login "$LOGIN" --admin "$ADMIN")
# The longest a poll can be open: 30 days.
stellar contract invoke --id "$POLL" --source-account "$SOURCE" -- create \
  --question "Should more apps hide who signed in?" \
  --options '["Yes, always","Only for votes","No, I do not mind"]' --duration 2592000 >&2

cat >web/src/deployments/private.json <<JSON
{
  "deployer": "$ADMIN",
  "saltKey": "$SALT_KEY",
  "contracts": {
    "privateLogin": "$LOGIN",
    "privatePoll": "$POLL"
  }
}
JSON
cat web/src/deployments/private.json
