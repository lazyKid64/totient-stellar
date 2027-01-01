// Contract templates for the /build page. CI compiles every one of them
// (tools/check_presets.mjs), so what people copy is known to build.

export type Preset = {
  id: string;
  name: string;
  what: string;
  /** An example of the action a user signs, for the action prefix p. */
  action: (p: string) => string;
  /** Names the template takes from soroban_sdk, besides the usual ones. */
  sdk: string[];
  /** Whether it needs Message, to build an action. */
  signed: boolean;
  /** The functions of the contract, for the action prefix p. */
  body: (p: string) => string;
  /** The storage keys besides Login. */
  keys: string;
};

const WHO = `let id = login(&env).authorize(&env.current_contract_address(), &session, &action, &seq, &sig);`;

export const PRESETS: Preset[] = [
  {
    id: "poll",
    name: "One-person poll",
    what: "One vote per Google account, no wallet needed.",
    action: (p) => `${p}vote:1:0`,
    sdk: ["BytesN"],
    signed: true,
    keys: "    /// (poll, identity) -> option\n    Vote(u32, BytesN<32>),",
    body: (p) => `    pub fn vote(env: Env, poll: u32, option: u32, session: BytesN<32>, seq: u64, sig: BytesN<64>) {
        let action = Message::text(&env, "${p}vote").number(poll.into()).number(option.into()).bytes();
        ${WHO}
        let key = Key::Vote(poll, id); // one vote per person in each poll
        assert!(!env.storage().persistent().has(&key), "already voted in this poll");
        env.storage().persistent().set(&key, &option);
    }`,
  },
  {
    id: "claim",
    name: "One claim per person",
    what: "An airdrop, a ticket or a badge that each Google account can take once.",
    action: (p) => `${p}claim`,
    sdk: ["BytesN"],
    signed: true,
    keys: "    /// identity -> claimed\n    Claimed(BytesN<32>),",
    body: (p) => `    pub fn claim(env: Env, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> BytesN<32> {
        let action = Message::text(&env, "${p}claim").bytes();
        ${WHO}
        let key = Key::Claimed(id.clone());
        assert!(!env.storage().persistent().has(&key), "already claimed");
        env.storage().persistent().set(&key, &());
        id
    }`,
  },
  {
    id: "gate",
    name: "Linked-wallet gate",
    what: "Let only wallets linked to a Google account call a function. The wallet pays its own fee.",
    action: () => "",
    sdk: ["BytesN"],
    signed: false,
    keys: "",
    body: () => `    pub fn members_only(env: Env, wallet: Address) -> BytesN<32> {
        wallet.require_auth();
        let id = login(&env).identity_of(&wallet);
        id.expect("link this wallet to a Google account first")
    }`,
  },
  {
    id: "board",
    name: "Signed message board",
    what: "Every post is signed by a Google account. Put the whole message in the action so nobody can change it.",
    action: (p) => `${p}post:hello tavern`,
    sdk: ["Bytes", "BytesN", "String"],
    signed: false,
    keys: "    /// identity -> message\n    Post(BytesN<32>),",
    body: (p) => `    pub fn post(env: Env, message: String, session: BytesN<32>, seq: u64, sig: BytesN<64>) {
        assert!((1..=280).contains(&message.len()), "1 to 280 bytes");
        let mut action = Bytes::from_slice(&env, b"${p}post:");
        action.append(&message.to_bytes());
        ${WHO}
        env.storage().persistent().set(&Key::Post(id), &message);
    }`,
  },
];

/** The whole contract, ready to save as src/lib.rs. */
export function contractFile(preset: Preset, prefix: string): string {
  const sdk = ["contract", "contractimpl", "contracttype", "Address", "Env", ...preset.sdk].sort((a, b) => {
    const upper = (s: string) => /^[A-Z]/.test(s);
    return upper(a) === upper(b) ? (a < b ? -1 : 1) : upper(a) ? 1 : -1;
  });
  return `#![no_std]
use soroban_sdk::{${sdk.join(", ")}};
use totient_interface::${preset.signed ? "{LoginClient, Message}" : "LoginClient"};

#[contracttype]
enum Key {
    Login,${preset.keys && `\n${preset.keys}`}
}

#[contract]
pub struct MyApp;

#[contractimpl]
impl MyApp {
    /// \`login\` is Totient's login contract.
    pub fn __constructor(env: Env, login: Address) {
        env.storage().instance().set(&Key::Login, &login);
    }

${preset.body(prefix)}
}

fn login(env: &Env) -> LoginClient<'_> {
    LoginClient::new(env, &env.storage().instance().get(&Key::Login).unwrap())
}
`;
}

/** The Cargo.toml that goes with every template. */
export const CARGO = `[package]
name = "myapp"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib"]

[dependencies]
soroban-sdk = "30.1.0"
totient-interface = { git = "https://github.com/lazyKid64/totient-stellar" }

[profile.release]
opt-level = "z"
lto = true
panic = "abort"
codegen-units = 1
overflow-checks = true
`;
