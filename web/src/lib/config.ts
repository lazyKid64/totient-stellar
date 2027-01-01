// Public configuration. Nothing here is secret: the OAuth client ID is public
// by design, and the relayer key is read only on the server (relayer.ts).
import privateDeployment from "@/deployments/private.json";
import deployment from "@/deployments/testnet.json";

export const CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com";

/** The network, as pages name it. */
export const NETWORK_NAME = "Stellar testnet";
export const PASSPHRASE = deployment.passphrase;
/** SHA-256 of the passphrase: what signed messages and nonces call the network. */
export const NETWORK_ID = "cee0302d59844d32bdca915c8203dd44b33fbb7edc19051ea37abedf28ecd472";
export const RPC_URL = process.env.RPC_URL ?? "https://soroban-testnet.stellar.org";

/** The deployed contracts (src/deployments). */
export const CONTRACTS = { ...deployment.contracts, ...privateDeployment.contracts };
export type ContractName = keyof typeof CONTRACTS;
/** The two contracts that open sessions: the public and the private sign-in. */
export type LoginContract = "login" | "privateLogin";
/** The public key of the service that gives each Google account its secret
 *  number for private sign-in, as the private login contract has it. */
export const SALT_KEY: [string, string] = [privateDeployment.saltKey.slice(0, 64), privateDeployment.saltKey.slice(64)];
/** The ledger the contracts were deployed in, so no event is older. */
export const FROM_LEDGER: number = deployment.fromLedger;

/** Marks the contract field of a wallet-link nonce (login contract, link_wallet). */
export const LINK_SUFFIX = "#link:";

const EXPLORER = "https://stellar.expert/explorer/testnet";
/** Explorer page of a contract, e.g. contractUrl(CONTRACTS.poll). */
export const contractUrl = (id: string) => `${EXPLORER}/contract/${id}`;
/** Explorer page of a transaction. */
export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;

/** Where to get a Stellar wallet extension. */
export const WALLET_SITE = "https://www.freighter.app";

/** Where the contracts' source is. */
export const SOURCE_URL = "https://github.com/lazyKid64/totient-stellar";

/** Session lifetime requested at sign-in. The contract allows at most 3600 s. */
export const SESSION_SECONDS = 30 * 60;
/** Matches MAX_SESSION in the login contract. */
export const MAX_SESSION_SECONDS = 3600;

export const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"] as const;
/** Server only. Overridable so a test can serve its own keys. */
export const GOOGLE_JWKS_URL = process.env.GOOGLE_JWKS_URL ?? "https://www.googleapis.com/oauth2/v3/certs";
