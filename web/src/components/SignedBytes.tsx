"use client";

import { CONTRACTS, NETWORK_ID } from "@/lib/config";
import { ACTION_TAG, actionMessage, toHex } from "@/lib/encoding";

/** Shows exactly what a session key signs for authorize: each field of the
 *  message, the raw bytes, and the signature. */
export default function SignedBytes({
  callerContract,
  action,
  seq,
  sig,
}: {
  callerContract: string;
  action: string;
  seq: number;
  sig?: string;
}) {
  const msg = actionMessage(NETWORK_ID, CONTRACTS.login, callerContract, action, seq);
  const fields: [string, string, string][] = [
    ["domain", ACTION_TAG, "keeps this signature from meaning anything else"],
    ["network", NETWORK_ID, "useless on any other Stellar network"],
    ["login contract", CONTRACTS.login, "only this login contract accepts it"],
    ["calling contract", callerContract || "(none: a wallet calling directly)", "only this contract can spend it"],
    ["action", action, "what you agreed to; nobody can change it"],
    ["sequence", String(seq), "works once, then the session moves on"],
  ];
  return (
    <div className="signed">
      <table>
        <tbody>
          {fields.map(([k, v, why]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>
                <span className="mono">{v}</span>
                <span className="why">{why}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <details>
        <summary>Raw bytes signed ({msg.length} bytes, each field length-prefixed)</summary>
        <p className="mono hex">{toHex(msg)}</p>
        {sig && (
          <>
            <p className="muted" style={{ margin: "8px 0 4px" }}>
              ed25519 signature (64 bytes)
            </p>
            <p className="mono hex">{sig}</p>
          </>
        )}
      </details>
    </div>
  );
}
