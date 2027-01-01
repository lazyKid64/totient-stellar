import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security-headers";

const isDev = process.env.NODE_ENV === "development";

// The app talks only to its own /api routes and sends the browser to Google
// for sign-in by navigation, so everything else is refused. connect-src
// 'self' and img-src stop injected script from sending anything to another
// host, and the session key is a non-extractable WebCrypto key, so it cannot
// be read out at all. Script files are hash-checked (experimental.sri).
// Inline scripts stay allowed: Next streams page data in inline scripts, and
// nonces would force every page to render per request, which cacheComponents
// (partial prerendering) does not support.
const cspWith = (connect: string, proving = false) =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${proving ? " 'wasm-unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${connect}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
const CSP = cspWith("");
// /check fetches Google's public key list from the browser, so a judge does
// not have to trust our server for it. Only that page may reach Google.
const CHECK_CSP = cspWith(" https://www.googleapis.com");
// /private runs the zero-knowledge prover: WebAssembly (which the library
// carries as a data: URL) on several threads. Threads need shared memory, which
// browsers give only to pages that embed nothing from other sites (COEP). The
// prover's workers take their policy from their own script's response.
const PROVING = [
  { key: "Content-Security-Policy", value: cspWith(" data:", true) },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

// /cashout talks to the anchor itself, so our server never sees its token.
const CASH_OUT_CSP = cspWith(" https://testanchor.stellar.org");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The end-to-end test builds into its own folder (scripts/web-e2e.sh).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: { sri: { algorithm: "sha256" } },
  async headers() {
    return [
      {
        source: "/:path((?!(?:check|cashout)$).*)",
        headers: [{ key: "Content-Security-Policy", value: CSP }, ...SECURITY_HEADERS],
      },
      {
        source: "/cashout",
        headers: [{ key: "Content-Security-Policy", value: CASH_OUT_CSP }, ...SECURITY_HEADERS],
      },
      {
        source: "/check",
        headers: [{ key: "Content-Security-Policy", value: CHECK_CSP }, ...SECURITY_HEADERS],
      },
      { source: "/private", headers: PROVING },
      { source: "/_next/static/:path*", headers: PROVING },
      { source: "/zk/srs.bin", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
