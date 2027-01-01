// A stand-in for Google, for tests and tools only: an RSA key made on the spot
// that signs tokens in exactly the format Google uses.
import { createSign, generateKeyPairSync, type KeyObject } from "node:crypto";

export const CLIENT = "1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com";
export const KID = "9e7b714e8bfb4ef03bac2570eb322bfb7d686ee9";

export type Google = { key: KeyObject; modulus: Uint8Array };

export function newGoogle(): Google {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return { key: privateKey, modulus: new Uint8Array(Buffer.from(publicKey.export({ format: "jwk" }).n!, "base64url")) };
}

export type Claims = { sub: string; nonce: string; iat: number; exp: number; hd?: string };

export function payloadText(c: Claims): string {
  const hd = c.hd ? `,"hd":"${c.hd}"` : "";
  return (
    `{"iss":"https://accounts.google.com","azp":"${CLIENT}","aud":"${CLIENT}","sub":"${c.sub}"${hd},"nonce":"${c.nonce}",` +
    `"nbf":${c.iat - 300},"iat":${c.iat},"exp":${c.exp},"jti":"${"5a".repeat(20)}"}`
  );
}

/** Signs any payload text, so tests can also make tokens Google never would. */
export function sign(google: Google, payload: string, header = `{"alg":"RS256","kid":"${KID}","typ":"JWT"}`): string {
  const input = [header, payload].map((s) => Buffer.from(s).toString("base64url")).join(".");
  return `${input}.${createSign("RSA-SHA256").update(input).sign(google.key, "base64url")}`;
}
