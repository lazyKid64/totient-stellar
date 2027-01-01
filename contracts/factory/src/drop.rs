//! Token drops: one public link, one share per Google account, in any token.
use crate::{Key, TotientFactory, TotientFactoryArgs, TotientFactoryClient};
use soroban_sdk::{
    contracterror, contractevent, contractimpl, contracttype, panic_with_error, token::TokenClient, Address,
    BytesN, Env, String,
};
use totient_interface::{is_plain_text, keep_instance, Identity, LoginClient, Message, KEEP_BELOW, KEEP_FOR};

// USDC and XLM both have 7 decimals on Stellar.
const ONE: i128 = 10_000_000;
pub const MIN_SHARE: i128 = ONE / 100;
/// The most one drop can lock, while this is an unaudited beta.
pub const MAX_DROP: i128 = 1_000 * ONE;
pub const MAX_PEOPLE: u32 = 1_000;
const MIN_LIFE: u64 = 10 * 60;
const MAX_LIFE: u64 = 30 * 24 * 60 * 60;
const MAX_TITLE: u32 = 60;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// A title is 1 to 60 bytes of plain text.
    BadTitle = 1001,
    /// A share is at least 0.01, and all shares together at most 1,000.
    BadAmount = 1002,
    /// A drop is for 1 to 1,000 people.
    BadPeople = 1003,
    /// A drop lasts 10 minutes to 30 days.
    BadLife = 1004,
    NoSuchDrop = 1005,
    Ended = 1006,
    /// Every share is claimed.
    Empty = 1007,
    /// This Google account already has its share.
    AlreadyClaimed = 1008,
    /// The drop is still open, so nothing can go back yet.
    StillOpen = 1009,
    /// What was left already went back.
    AlreadyReturned = 1010,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TokenDrop {
    pub title: String,
    pub sender: Address,
    pub token: Address,
    /// What each person gets, in the token's smallest unit.
    pub share: i128,
    pub people: u32,
    pub claimed: u32,
    /// Unix seconds.
    pub ends: u64,
    pub returned: bool,
}

#[contractevent]
pub struct Created {
    #[topic]
    pub id: u32,
    pub sender: Address,
    pub token: Address,
    pub share: i128,
    pub people: u32,
}

#[contractevent]
pub struct Claimed {
    #[topic]
    pub id: u32,
    #[topic]
    pub identity: Identity,
    pub wallet: Address,
    pub share: i128,
}

#[contractevent]
pub struct Returned {
    #[topic]
    pub id: u32,
    pub amount: i128,
}

#[contractimpl]
impl TotientFactory {
    /// Locks `share * people` of `token` for `life` seconds and returns the
    /// drop's number. The sender picks the token, so an app should show only
    /// drops in tokens it knows.
    pub fn create_drop(
        env: Env,
        sender: Address,
        token: Address,
        title: String,
        share: i128,
        people: u32,
        life: u64,
    ) -> u32 {
        sender.require_auth();
        if !is_plain_text(&title, MAX_TITLE) {
            panic_with_error!(&env, Error::BadTitle);
        }
        if !(1..=MAX_PEOPLE).contains(&people) {
            panic_with_error!(&env, Error::BadPeople);
        }
        if !(MIN_SHARE..=MAX_DROP / i128::from(people)).contains(&share) {
            panic_with_error!(&env, Error::BadAmount);
        }
        if !(MIN_LIFE..=MAX_LIFE).contains(&life) {
            panic_with_error!(&env, Error::BadLife);
        }
        let id = Self::drops(env.clone()) + 1;
        env.storage().instance().set(&Key::Count, &id);
        keep_instance(&env);
        let ends = env.ledger().timestamp() + life;
        let (sender_, token_) = (sender.clone(), token.clone());
        let drop = TokenDrop {
            title,
            sender: sender_,
            token: token_,
            share,
            people,
            claimed: 0,
            ends,
            returned: false,
        };
        save(&env, id, &drop);
        let total = share * i128::from(people);
        TokenClient::new(&env, &token).transfer(&sender, env.current_contract_address(), &total);
        Created { id, sender, token, share, people }.publish(&env);
        id
    }

    /// Pays one share to the wallet of the signed-in Google identity. The
    /// session key signs `tokendrop:claim:<id>`.
    pub fn claim_drop(env: Env, id: u32, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> Identity {
        let mut drop = find(&env, id);
        if env.ledger().timestamp() >= drop.ends {
            panic_with_error!(&env, Error::Ended);
        }
        let here = env.current_contract_address();
        let login: Address = env.storage().instance().get(&Key::Login).unwrap();
        let action = Message::text(&env, "tokendrop:claim").number(u64::from(id)).bytes();
        let identity = LoginClient::new(&env, &login).authorize(&here, &session, &action, &seq, &sig);
        if Self::has_claimed(env.clone(), id, identity.clone()) {
            panic_with_error!(&env, Error::AlreadyClaimed);
        }
        if drop.claimed >= drop.people {
            panic_with_error!(&env, Error::Empty);
        }
        drop.claimed += 1;
        save(&env, id, &drop);
        let paid = Key::Claimed(id, identity.clone());
        env.storage().persistent().set(&paid, &true);
        env.storage().persistent().extend_ttl(&paid, KEEP_BELOW, KEEP_FOR);
        keep_instance(&env);
        let wallet = Self::wallet_of(env.clone(), identity.clone());
        TokenClient::new(&env, &drop.token).transfer(&here, &wallet, &drop.share);
        Claimed { id, identity: identity.clone(), wallet, share: drop.share }.publish(&env);
        identity
    }

    /// Returns the unclaimed shares of an ended drop to its sender. Anyone can
    /// call it, because the tokens have only one place to go.
    pub fn refund_drop(env: Env, id: u32) -> i128 {
        let mut drop = find(&env, id);
        if env.ledger().timestamp() < drop.ends {
            panic_with_error!(&env, Error::StillOpen);
        }
        if drop.returned {
            panic_with_error!(&env, Error::AlreadyReturned);
        }
        drop.returned = true;
        save(&env, id, &drop);
        let amount = drop.share * i128::from(drop.people - drop.claimed);
        if amount > 0 {
            TokenClient::new(&env, &drop.token).transfer(
                &env.current_contract_address(),
                &drop.sender,
                &amount,
            );
        }
        Returned { id, amount }.publish(&env);
        amount
    }

    pub fn drop(env: Env, id: u32) -> Option<TokenDrop> {
        env.storage().persistent().get(&Key::Drop(id))
    }

    pub fn has_claimed(env: Env, id: u32, identity: Identity) -> bool {
        env.storage().persistent().has(&Key::Claimed(id, identity))
    }

    /// How many drops were made. They are numbered from 1.
    pub fn drops(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }
}

fn find(env: &Env, id: u32) -> TokenDrop {
    TotientFactory::drop(env.clone(), id).unwrap_or_else(|| panic_with_error!(env, Error::NoSuchDrop))
}

fn save(env: &Env, id: u32, drop: &TokenDrop) {
    let store = env.storage().persistent();
    store.set(&Key::Drop(id), drop);
    store.extend_ttl(&Key::Drop(id), KEEP_BELOW, KEEP_FOR);
}
