// The text formats that the app, its API and the contracts share.

/** 32 bytes as lowercase hex: an identity, a session key, a link key, a hash. */
export const HEX32 = /^[0-9a-f]{64}$/;
/** An Ed25519 signature as lowercase hex. */
export const SIGNATURE = /^[0-9a-f]{128}$/;
/** A Stellar account's address. Its checksum is checked where it is used. */
export const STELLAR_ADDRESS = /^G[A-Z2-7]{55}$/;
/** An account, a contract, or an account with a number in it (M...). */
export const ANY_ADDRESS = /^(?:[GC][A-Z2-7]{55}|M[A-Z2-7]{68})$/;
/** A Google ID token: three base64url parts with a 2048-bit RSA signature. */
export const GOOGLE_TOKEN = /^[A-Za-z0-9_-]{10,1024}\.[A-Za-z0-9_-]{10,2048}\.[A-Za-z0-9_-]{300,400}$/;
