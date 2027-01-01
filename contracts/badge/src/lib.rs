//! Badges: one per Google account, and never transferable.
//!
//! Any contract can ask `is_holder(wallet)` or `badge_of(identity)` before it
//! counts a vote or pays an airdrop. A badge says that one Google account
//! signed in and asked for it. It does not prove one person: people can own
//! several Google accounts.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address, BytesN,
    Env,
};
use totient_interface::{keep_instance, Identity, LoginClient, Message, KEEP_BELOW, KEEP_FOR};

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// This Google account already has its badge.
    AlreadyMinted = 801,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Badge {
    /// The order of minting, from 1.
    pub number: u32,
    /// Unix seconds.
    pub minted: u64,
}

#[contracttype]
enum Key {
    Login,
    Count,
    Badge(Identity),
}

#[contractevent]
pub struct Minted {
    #[topic]
    pub identity: Identity,
    pub number: u32,
}

#[contract]
pub struct TotientBadge;

// There is no transfer, approve or burn function, so a badge stays with the
// identity that minted it.
#[contractimpl]
impl TotientBadge {
    pub fn __constructor(env: Env, login: Address) {
        env.storage().instance().set(&Key::Login, &login);
    }

    /// Gives the signed-in Google identity its badge. The session key signs
    /// `badge:mint`.
    pub fn mint(env: Env, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> u32 {
        let action = Message::text(&env, "badge:mint").bytes();
        let identity = login(&env).authorize(&env.current_contract_address(), &session, &action, &seq, &sig);
        if Self::badge_of(env.clone(), identity.clone()).is_some() {
            panic_with_error!(&env, Error::AlreadyMinted);
        }
        let number = Self::count(env.clone()) + 1;
        env.storage().instance().set(&Key::Count, &number);
        keep_instance(&env);
        let key = Key::Badge(identity.clone());
        env.storage().persistent().set(&key, &Badge { number, minted: env.ledger().timestamp() });
        env.storage().persistent().extend_ttl(&key, KEEP_BELOW, KEEP_FOR);
        Minted { identity, number }.publish(&env);
        number
    }

    pub fn badge_of(env: Env, identity: Identity) -> Option<Badge> {
        env.storage().persistent().get(&Key::Badge(identity))
    }

    /// Whether the Google account linked to `wallet` has a badge. False when
    /// the wallet is not linked, or its link has ended.
    pub fn is_holder(env: Env, wallet: Address) -> bool {
        login(&env).identity_of(&wallet).is_some_and(|id| Self::badge_of(env.clone(), id).is_some())
    }

    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }
}

fn login(env: &Env) -> LoginClient<'_> {
    LoginClient::new(env, &env.storage().instance().get(&Key::Login).unwrap())
}
