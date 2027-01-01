// Makes the zero-knowledge proof of a private sign-in, in the browser. The
// token and the account number are inputs here and never leave this page.
import type { CompiledCircuit, InputMap } from "@noir-lang/noir_js";
import { toHex } from "../encoding";
import type { Inputs } from "./token";

/** The points in srs.bin: as many as the circuit has rows. */
const POINTS = 2 ** 17;
/** The ceremony's point of G2 (see tools/zk/srs.mjs). */
const G2 =
  "0118c4d5b837bcc2bc89b5b398b5974e9f5944073b32078b7e231fec938883b0260e01b251f6f1c7e7ff4e580791dee8ea51d87a358e038b4efe30fac09383c122febda3c0c0632a56475b4214e5615e11e6dd3f96e6cea2854a87d4dacc5e5504fc6369f7110fe3d25156c1bb9a72859cf2a04641f99ba4ee413c80da6a5fe4";

async function fromSite(name: string): Promise<Response> {
  const r = await fetch(`/zk/${name}`);
  if (!r.ok) throw new Error(`Could not load ${name} (HTTP ${r.status}). Please try again.`);
  return r;
}

/** Proves that a token with these inputs exists. Returns the proof in hex.
 *  `file` reads one of the two files in public/zk. */
export async function prove(inputs: Inputs, file = fromSite): Promise<string> {
  const [{ Noir }, { Barretenberg, BackendType, UltraHonkBackend }, circuit, points] = await Promise.all([
    import("@noir-lang/noir_js"),
    import("@aztec-foundation/bb.js"),
    file("private-login.json").then((r) => r.json() as Promise<CompiledCircuit>),
    file("srs.bin").then((r) => r.arrayBuffer()),
  ]);
  // Runs the circuit, which fails here if any of its checks would.
  const { witness } = await new Noir(circuit).execute(inputs as InputMap);
  // The library would fetch the points from another host, so it gets them here.
  const api = await Barretenberg.new({ backend: BackendType.WasmWorker, skipSrsInit: true });
  try {
    await api.srsInitSrs({
      pointsBuf: new Uint8Array(points),
      numPoints: POINTS,
      g2Point: Uint8Array.from(G2.match(/../g)!, (h) => parseInt(h, 16)),
    });
    const { proof } = await new UltraHonkBackend(circuit.bytecode, api).generateProof(witness, { verifierTarget: "evm" });
    return toHex(proof);
  } finally {
    await api.destroy();
  }
}
