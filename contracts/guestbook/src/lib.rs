//! The smallest useful Totient integration: one guestbook entry per Google
//! account. It shows both ways a contract can trust a Totient identity.
//!
//! 1. `sign`: no wallet. The visitor's session key signs the action, a relayer
//!    pays the fee, and `authorize` returns the identity.
//! 2. `sign_with_wallet`: the visitor calls from a linked wallet, and
//!    `identity_of` maps the wallet to the identity.
//!
//! Both write the same entry, so nobody can sign twice by switching paths.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address, BytesN,
    Env, String, Vec,
};
use totient_interface::{is_plain_text, Identity, LoginClient, Message, KEEP_BELOW, KEEP_FOR};

const MAX_MESSAGE_LEN: u32 = 140;
/// Entries `list` returns at most.
const PAGE: u32 = 25;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// A message is 1 to 140 bytes of plain text.
    BadMessage = 301,
    /// The wallet is not linked to a Google account.
    NotLinked = 302,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Entry {
    pub identity: Identity,
    pub message: String,
    /// The order of first signing, from 1.
    pub number: u32,
}

#[contracttype]
enum Key {
    Login,
    Count,
    /// Identity -> Entry.
    Entry(Identity),
    /// Number -> identity.
    Signer(u32),
}

#[contractevent]
pub struct Signed {
    #[topic]
    pub identity: Identity,
    pub message: String,
    pub by_wallet: bool,
}

#[contract]
pub struct TotientGuestbook;

#[contractimpl]
impl TotientGuestbook {
    pub fn __constructor(env: Env, login: Address) {
        env.storage().instance().set(&Key::Login, &login);
    }

    /// Writes the entry of the Google account behind a session, replacing its
    /// earlier one. The session key signs `guestbook:<message>`.
    pub fn sign(env: Env, message: String, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> Identity {
        check_message(&env, &message);
        let mut action = Message::text(&env, "guestbook:").bytes();
        action.append(&message.to_bytes());
        let here = env.current_contract_address();
        let identity = login(&env).authorize(&here, &session, &action, &seq, &sig);
        write(&env, &identity, message, false);
        identity
    }

    /// Writes the entry of the Google account linked to `wallet`.
    pub fn sign_with_wallet(env: Env, wallet: Address, message: String) -> Identity {
        wallet.require_auth();
        check_message(&env, &message);
        let Some(identity) = login(&env).identity_of(&wallet) else {
            panic_with_error!(&env, Error::NotLinked)
        };
        write(&env, &identity, message, true);
        identity
    }

    pub fn entry(env: Env, identity: Identity) -> Option<Entry> {
        env.storage().persistent().get(&Key::Entry(identity))
    }

    /// How many Google accounts signed.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }

    /// Up to 25 entries, newest first, after skipping `skip` of them.
    pub fn list(env: Env, skip: u32) -> Vec<Entry> {
        let mut out = Vec::new(&env);
        let last = Self::count(env.clone()).saturating_sub(skip);
        for number in (last.saturating_sub(PAGE) + 1..=last).rev() {
            let signer = env.storage().persistent().get(&Key::Signer(number));
            if let Some(e) = signer.and_then(|id| Self::entry(env.clone(), id)) {
                out.push_back(e);
            }
        }
        out
    }
}

fn login(env: &Env) -> LoginClient<'_> {
    LoginClient::new(env, &env.storage().instance().get(&Key::Login).unwrap())
}

fn check_message(env: &Env, message: &String) {
    if !is_plain_text(message, MAX_MESSAGE_LEN) {
        panic_with_error!(env, Error::BadMessage);
    }
}

fn write(env: &Env, identity: &Identity, message: String, by_wallet: bool) {
    let instance = env.storage().instance();
    let number = match TotientGuestbook::entry(env.clone(), identity.clone()) {
        Some(e) => e.number,
        None => {
            let n = TotientGuestbook::count(env.clone()) + 1;
            instance.set(&Key::Count, &n);
            n
        }
    };
    instance.extend_ttl(KEEP_BELOW, KEEP_FOR);
    let entry = Entry { identity: identity.clone(), message: message.clone(), number };
    let store = env.storage().persistent();
    store.set(&Key::Entry(identity.clone()), &entry);
    store.set(&Key::Signer(number), identity);
    store.extend_ttl(&Key::Entry(identity.clone()), KEEP_BELOW, KEEP_FOR);
    store.extend_ttl(&Key::Signer(number), KEEP_BELOW, KEEP_FOR);
    Signed { identity: identity.clone(), message, by_wallet }.publish(env);
}
