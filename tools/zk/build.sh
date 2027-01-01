#!/usr/bin/env bash
# Compiles the private sign-in circuit and writes what depends on it: the
# circuit the browser proves with and the verification key inside the contract.
# Needs nargo 1.0.0 and bb 6.1.0 (see circuits/private-login/README.md).
#
#   tools/zk/build.sh          writes the files
#   tools/zk/build.sh --check  fails if the committed files differ
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ "$(nargo --version | head -1)" == "nargo version = 1.0.0" ]] || { echo "needs nargo 1.0.0" >&2; exit 1; }
[[ "$(bb --version)" == *6.1.0 ]] || { echo "needs bb 6.1.0" >&2; exit 1; }

OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
(cd circuits/private-login && nargo test && nargo compile --silence-warnings)
# The browser needs neither the debug symbols nor the file paths.
node -e '
  const { noir_version, hash, abi, bytecode } = JSON.parse(require("fs").readFileSync(process.argv[1]));
  require("fs").writeFileSync(process.argv[2], JSON.stringify({ noir_version, hash, abi, bytecode }));
' circuits/private-login/target/private_login.json "$OUT/private-login.json"
bb write_vk -t evm -b "$OUT/private-login.json" -o "$OUT" >/dev/null 2>&1

place() {
  if [[ "${CHECK:-}" ]]; then cmp "$1" "$2"; else cp "$1" "$2"; fi
}
[[ "${1:-}" == --check ]] && CHECK=1
place "$OUT/private-login.json" web/public/zk/private-login.json
place "$OUT/vk" contracts/private-login/src/vk.bin
echo "verification key: $(sha256sum contracts/private-login/src/vk.bin | cut -d' ' -f1)"
