// Starts the app on http://localhost:3000 with everything it needs:
//
//     npm run demo
//
// The contracts are already on Stellar testnet. The one thing missing is an
// account to pay the fees, so the first run makes a new testnet account,
// funds it with free test XLM from Friendbot and keeps its key in .env.local,
// which git ignores.
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk/base";

const WEB = new URL("../", import.meta.url);
const ENV = new URL(".env.local", WEB);

const env = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
if (!process.env.RELAYER_SECRET && !/^RELAYER_SECRET=\S/m.test(env)) {
  const relayer = Keypair.random();
  const funded = await fetch(`https://friendbot.stellar.org/?addr=${relayer.publicKey()}`);
  if (!funded.ok) throw new Error(`Friendbot did not fund the relayer (HTTP ${funded.status}). Try again in a minute.`);
  appendFileSync(ENV, `${env && !env.endsWith("\n") ? "\n" : ""}RELAYER_SECRET=${relayer.secret()}\n`, { mode: 0o600 });
  console.log(`Made a testnet relayer, ${relayer.publicKey()}, and saved its key in .env.local`);
}

// Google only accepts the address registered for the app, so the port is fixed.
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--port", "3000"], { cwd: WEB, stdio: "inherit" });
next.on("exit", (code) => process.exit(code ?? 0));
