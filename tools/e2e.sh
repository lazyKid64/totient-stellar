#!/usr/bin/env bash
# End-to-end test: the real web app and relayer against real contracts.
#
#   tools/e2e.sh
#
# Deploys a throwaway copy of every contract to Stellar testnet, with no key
# delay and a stand-in for Google's signing key, then signs in, votes, pays,
# gifts and runs a company vote through the app's own API. It works in a copy
# of the repository, so the recorded deployment is not touched.
#
# E2E_HOLD=<seconds> keeps the app running afterwards.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
PORT=3100
WEB_PID=
trap '[ -z "$WEB_PID" ] || kill "$WEB_PID" 2>/dev/null; rm -rf "$WORK"' EXIT

cd "$ROOT"
git ls-files -co --exclude-standard | while read -r f; do [ -f "$f" ] && echo "$f"; done | tar -c -T - | tar -x -C "$WORK"
cp -al web/node_modules "$WORK/web/node_modules"
mkdir -p contracts/target && ln -s "$ROOT/contracts/target" "$WORK/contracts/target"
cd "$WORK"

echo "== deploying a throwaway copy of the contracts"
# XLM stands in for USDC, which a new test account does not have.
USDC=$(stellar contract id asset --asset native --network "${STELLAR_NETWORK:-testnet}")
export USDC
KEY_DELAY=0 CODE_LEDGERS=17280 tools/deploy.sh >deploy.log 2>&1 || { tail -40 deploy.log; exit 1; }
id() { python3 -c 'import json,sys; print(json.load(open("web/src/deployments/testnet.json"))["contracts"][sys.argv[1]])' "$1"; }
invoke() {
  local contract=$1 as=$2
  shift 2
  stellar contract invoke --network "${STELLAR_NETWORK:-testnet}" --id "$(id "$contract")" --source-account "$as" -- "$@" >>deploy.log 2>&1
}
invoke poll totient-deployer create --question "Does it work?" --options '["Yes","No"]' --duration 3600

echo "== posting the stand-in signing key"
openssl genrsa -out google.pem 2048 2>/dev/null
MODULUS=$(openssl rsa -in google.pem -noout -modulus | cut -d= -f2 | tr A-F a-f)
# Private sign-in only reads key ids of Google's form, so the key has two.
for kid in e2e-key 9e7b714e8bfb4ef03bac2570eb322bfb7d686ee9; do
  for n in 1 2; do
    invoke keys "totient-attester-$n" propose_key --attester "totient-attester-$n" --kid "$kid" --modulus "$MODULUS"
  done
done

echo "== deploying a throwaway copy of private sign-in"
SALT_SECRET=$(node --no-warnings --experimental-strip-types tools/zk/salt_key.mjs new)
export SALT_SECRET
CODE_LEDGERS=17280 tools/deploy_private.sh >>deploy.log 2>&1 || { tail -40 deploy.log; exit 1; }

echo "== building and starting the web app"
cd web
RELAYER_SECRET=$(node -e 'console.log(require("@stellar/stellar-sdk").Keypair.random().secret())')
export RELAYER_SECRET GOOGLE_JWKS_URL=http://127.0.0.1:3199/certs E2E_KEY="$WORK/google.pem" E2E_WEB="http://127.0.0.1:$PORT"
npx next build >../web.log 2>&1 || { tail -40 ../web.log; exit 1; }
node node_modules/next/dist/bin/next start -p "$PORT" >>../web.log 2>&1 &
WEB_PID=$!

echo "== running the tests"
RESULT=0
npx vitest run --config vitest.e2e.config.mts || { RESULT=1; tail -40 ../web.log; }
if [ -n "${E2E_HOLD:-}" ]; then
  echo "== holding $E2E_WEB for $E2E_HOLD s"
  sleep "$E2E_HOLD"
fi
exit "$RESULT"
