// Compiles every contract template of the website's /build page against this
// repository's interface crate.
//
//   node --experimental-strip-types tools/check_presets.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { CARGO, contractFile, PRESETS } from "../web/src/app/build/presets.ts";

const root = resolve(import.meta.dirname, "..");
const out = join(root, "contracts/target/presets");
const local = CARGO.replace(/\{ git = .*\}/, `{ path = "${join(root, "contracts/libs/interface")}" }`);

writeDir(out, "Cargo.toml", `[workspace]\nresolver = "2"\nmembers = ["*"]\nexclude = ["target"]\n`);
for (const p of PRESETS) {
  writeDir(join(out, p.id, "src"), "lib.rs", contractFile(p, "myapp:"));
  writeDir(join(out, p.id), "Cargo.toml", local.replace('name = "myapp"', `name = "preset-${p.id}"`).replace(/\[profile[\s\S]*/, ""));
}
execFileSync("cargo", ["check", "--quiet"], { cwd: out, stdio: "inherit", env: { ...process.env, RUSTFLAGS: "-D warnings" } });
console.log(`${PRESETS.length} templates compile`);

function writeDir(dir, file, text) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, file), text);
}
