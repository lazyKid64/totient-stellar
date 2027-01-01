"use client";

import { useMemo, useState } from "react";
import CodeWindow from "@/components/CodeWindow";
import { CONTRACTS, NETWORK_ID, NETWORK_NAME } from "@/lib/config";
import { actionMessage, toHex } from "@/lib/encoding";
import { CARGO, contractFile, PRESETS } from "./presets";

export default function BuildIt() {
  const [preset, setPreset] = useState(PRESETS[0]);
  const [address, setAddress] = useState(CONTRACTS.guestbook);
  const [prefix, setPrefix] = useState("myapp:");

  const addressOk = /^C[A-Z2-7]{55}$/.test(address);
  const prefixOk = /^[a-z0-9_-]{1,24}:$/.test(prefix) && prefix !== "totient:";
  const shown = prefixOk ? prefix : "myapp:";
  const action = preset.action(shown);
  const bytes = useMemo(
    () => (action && addressOk ? toHex(actionMessage(NETWORK_ID, CONTRACTS.login, address, action, 0)) : ""),
    [action, address, addressOk],
  );
  const deploy = `stellar contract build
stellar contract deploy --network testnet --source-account me \\
  --wasm target/wasm32v1-none/release/myapp.wasm \\
  -- --login ${CONTRACTS.login}`;

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div className="panel">
        <section className="card" style={{ display: "grid", gap: 16 }}>
          <h2 className="hd">What are you building?</h2>
          <div role="radiogroup" aria-label="What are you building?" className="segs">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={p.id === preset.id} className="seg" onClick={() => setPreset(p)}>
                {p.name}
              </button>
            ))}
          </div>
          <p className="muted" style={{ margin: 0 }}>
            {preset.what}
          </p>
          {action !== "" && (
            <label style={{ display: "grid", gap: 6, maxWidth: 360 }}>
              <span className="muted">Action prefix (names your app)</span>
              <input
                className="mono"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.trim())}
                spellCheck={false}
                style={{ padding: "10px 12px" }}
              />
              {!prefixOk && (
                <span className="bad">Lowercase letters, digits, - or _, ending in &quot;:&quot;. &quot;totient:&quot; is reserved.</span>
              )}
            </label>
          )}
        </section>
      </div>

      <div className="panel">
        <section className="card" style={{ display: "grid", gap: 12 }}>
          <h2 className="hd">Your contract</h2>
          <CodeWindow code={contractFile(preset, shown)} file="lib.rs" path="myapp/src" />
          <CodeWindow code={CARGO} file="Cargo.toml" path="myapp" language="TOML" />
          <h3 className="hd" style={{ fontSize: 18, margin: "8px 0 0" }}>
            Build and deploy it
          </h3>
          <pre className="code" style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {deploy}
          </pre>
        </section>
      </div>

      {action && (
        <div className="panel">
          <section className="card" style={{ display: "grid", gap: 10 }}>
            <h2 className="hd" style={{ fontSize: 20, margin: 0 }}>
              What the session key signs
            </h2>
            <label style={{ display: "grid", gap: 6 }}>
              <span className="muted">Your contract&apos;s address (the guestbook&apos;s, until you have one)</span>
              <input
                className="mono"
                value={address}
                onChange={(e) => setAddress(e.target.value.trim())}
                spellCheck={false}
                style={{ padding: "10px 12px" }}
              />
              {!addressOk && <span className="bad">A contract address is C and 55 more letters and digits.</span>}
            </label>
            <p className="muted" style={{ margin: 0 }}>
              For the action <span className="mono">{action}</span> at sequence 0 on {NETWORK_NAME}. Each field is a 2-byte length and its
              bytes. Your contract&apos;s address is inside, so a signature made for your contract can&apos;t be spent anywhere else.
            </p>
            {bytes && (
              <pre className="code" style={{ margin: 0, wordBreak: "break-all", whiteSpace: "pre-wrap" }}>
                {bytes}
              </pre>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
