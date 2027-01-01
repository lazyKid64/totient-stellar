// Passkeys in the browser (WebAuthn): Face ID, a fingerprint or a security key.
import { p256 } from "@noble/curves/nist.js";
import { fromHex, toHex } from "./encoding";
import type { Assertion } from "./smart";

const ES256 = -7;
/** Long enough to find the phone. */
const TIMEOUT = 120_000;

const hex = (b: ArrayBuffer) => toHex(new Uint8Array(b));
const buffer = (h: string) => new Uint8Array(fromHex(h)) as Uint8Array<ArrayBuffer>;

export const canUsePasskeys = () => typeof window !== "undefined" && "PublicKeyCredential" in window;

/** Makes a passkey for this site. Returns its public key and id in hex. */
export async function makePasskey(identity: string): Promise<{ key: string; credential: string }> {
  const made = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Totient" },
      user: { id: buffer(identity), name: `Totient wallet ${identity.slice(0, 8)}`, displayName: "Totient wallet" },
      pubKeyCredParams: [{ type: "public-key", alg: ES256 }],
      authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
      timeout: TIMEOUT,
    },
  })) as PublicKeyCredential | null;
  const der = (made?.response as AuthenticatorAttestationResponse | undefined)?.getPublicKey();
  if (!made || !der) throw new Error("This browser did not make a passkey.");
  // The public key's DER form ends with the 65-byte point that Stellar checks.
  return { key: hex(der.slice(-65)), credential: hex(made.rawId) };
}

/** Asks for the passkey's approval of `payload` (32 bytes in hex). */
export async function askPasskey(credential: string, payload: string): Promise<Assertion> {
  const got = (await navigator.credentials.get({
    publicKey: {
      challenge: buffer(payload),
      allowCredentials: [{ type: "public-key", id: buffer(credential) }],
      userVerification: "required",
      timeout: TIMEOUT,
    },
  })) as PublicKeyCredential | null;
  if (!got) throw new Error("The passkey did not answer.");
  const r = got.response as AuthenticatorAssertionResponse;
  const s = p256.Signature.fromBytes(new Uint8Array(r.signature), "der");
  // Stellar only takes the lower of a signature's two forms.
  const low = s.hasHighS() ? new p256.Signature(s.r, p256.Point.Fn.neg(s.s)) : s;
  return { authenticatorData: hex(r.authenticatorData), clientData: hex(r.clientDataJSON), signature: toHex(low.toBytes("compact")) };
}
