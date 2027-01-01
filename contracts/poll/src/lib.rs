//! Polls where each Google account votes once, with no wallet. A vote is signed
//! by the voter's browser session key and checked by the login contract. A
//! wallet linked to a Google account can vote too, as the same voter.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address, Bytes,
    BytesN, Env, String, Vec,
};
use totient_interface::{is_plain_text, Identity, LoginClient, Message, KEEP_BELOW, KEEP_FOR};

const MAX_OPTIONS: u32 = 8;
const MAX_QUESTION_LEN: u32 = 200;
const MAX_OPTION_LEN: u32 = 80;
const MIN_DURATION: u64 = 60;
const MAX_DURATION: u64 = 30 * 24 * 60 * 60;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// A question is 1 to 200 bytes of plain text, an option 1 to 80.
    BadText = 201,
    /// A poll has 2 to 8 options.
    BadOptions = 202,
    /// A poll lasts 1 minute to 30 days.
    BadDuration = 203,
    NoSuchPoll = 204,
    NoSuchOption = 205,
    Closed = 206,
    /// This Google account already voted.
    AlreadyVoted = 207,
    /// The wallet is not linked to a Google account.
    NotLinked = 208,
    /// Nobody was offered the admin role.
    NoHandOver = 209,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Poll {
    pub id: u32,
    pub question: String,
    pub options: Vec<String>,
    pub counts: Vec<u32>,
    /// Unix seconds.
    pub closes: u64,
}

#[contracttype]
enum Key {
    Login,
    Admin,
    PendingAdmin,
    Count,
    Poll(u32),
    /// (poll, identity) -> the option chosen.
    Vote(u32, Identity),
}

#[contractevent]
pub struct PollCreated {
    #[topic]
    pub id: u32,
    pub closes: u64,
}

#[contractevent]
pub struct Voted {
    #[topic]
    pub poll: u32,
    #[topic]
    pub identity: Identity,
    pub option: u32,
    pub by_wallet: bool,
}

#[contract]
pub struct TotientPoll;

#[contractimpl]
impl TotientPoll {
    pub fn __constructor(env: Env, login: Address, admin: Address) {
        env.storage().instance().set(&Key::Login, &login);
        env.storage().instance().set(&Key::Admin, &admin);
    }

    /// Opens a poll for `duration` seconds and returns its number. Admin only.
    pub fn create(env: Env, question: String, options: Vec<String>, duration: u64) -> u32 {
        Self::admin(env.clone()).require_auth();
        if !is_plain_text(&question, MAX_QUESTION_LEN)
            || !options.iter().all(|o| is_plain_text(&o, MAX_OPTION_LEN))
        {
            panic_with_error!(&env, Error::BadText);
        }
        if !(2..=MAX_OPTIONS).contains(&options.len()) {
            panic_with_error!(&env, Error::BadOptions);
        }
        if !(MIN_DURATION..=MAX_DURATION).contains(&duration) {
            panic_with_error!(&env, Error::BadDuration);
        }
        let id = Self::count(env.clone()) + 1;
        let mut counts = Vec::new(&env);
        options.iter().for_each(|_| counts.push_back(0));
        let closes = env.ledger().timestamp() + duration;
        set(&env, &Key::Poll(id), &Poll { id, question, options, counts, closes });
        env.storage().instance().set(&Key::Count, &id);
        PollCreated { id, closes }.publish(&env);
        id
    }

    /// Counts a vote of the Google account behind a session. The session key
    /// signs `vote:<poll>:<option>`.
    pub fn vote(
        env: Env,
        poll: u32,
        option: u32,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        let p = open_poll(&env, poll, option);
        let identity = login(&env).authorize(
            &env.current_contract_address(),
            &session,
            &vote_action(&env, poll, option),
            &seq,
            &sig,
        );
        record(&env, p, option, &identity, false);
        identity
    }

    /// Counts a vote of the Google account linked to `wallet`.
    pub fn vote_with_wallet(env: Env, wallet: Address, poll: u32, option: u32) -> Identity {
        wallet.require_auth();
        let p = open_poll(&env, poll, option);
        let Some(identity) = login(&env).identity_of(&wallet) else {
            panic_with_error!(&env, Error::NotLinked)
        };
        record(&env, p, option, &identity, true);
        identity
    }

    pub fn poll(env: Env, id: u32) -> Result<Poll, Error> {
        env.storage().persistent().get(&Key::Poll(id)).ok_or(Error::NoSuchPoll)
    }

    /// The option an identity chose, if it voted.
    pub fn vote_of(env: Env, poll: u32, identity: Identity) -> Option<u32> {
        env.storage().persistent().get(&Key::Vote(poll, identity))
    }

    /// Polls are numbered from 1 to this.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }

    pub fn admin(env: Env) -> Address {
        env.storage().instance().get(&Key::Admin).unwrap()
    }

    /// Offers the admin role to another address, which must accept it.
    pub fn transfer_admin(env: Env, to: Address) {
        Self::admin(env.clone()).require_auth();
        env.storage().instance().set(&Key::PendingAdmin, &to);
    }

    pub fn accept_admin(env: Env) {
        let store = env.storage().instance();
        let Some(next) = store.get::<_, Address>(&Key::PendingAdmin) else {
            panic_with_error!(&env, Error::NoHandOver)
        };
        next.require_auth();
        store.set(&Key::Admin, &next);
        store.remove(&Key::PendingAdmin);
    }
}

fn vote_action(env: &Env, poll: u32, option: u32) -> Bytes {
    Message::text(env, "vote").number(poll.into()).number(option.into()).bytes()
}

fn login(env: &Env) -> LoginClient<'_> {
    LoginClient::new(env, &env.storage().instance().get(&Key::Login).unwrap())
}

fn open_poll(env: &Env, id: u32, option: u32) -> Poll {
    let p = TotientPoll::poll(env.clone(), id).unwrap_or_else(|e| panic_with_error!(env, e));
    if env.ledger().timestamp() >= p.closes {
        panic_with_error!(env, Error::Closed);
    }
    if option >= p.options.len() {
        panic_with_error!(env, Error::NoSuchOption);
    }
    p
}

fn record(env: &Env, mut p: Poll, option: u32, identity: &Identity, by_wallet: bool) {
    let vote = Key::Vote(p.id, identity.clone());
    if env.storage().persistent().has(&vote) {
        panic_with_error!(env, Error::AlreadyVoted);
    }
    set(env, &vote, &option);
    p.counts.set(option, p.counts.get_unchecked(option) + 1);
    set(env, &Key::Poll(p.id), &p);
    env.storage().instance().extend_ttl(KEEP_BELOW, KEEP_FOR);
    Voted { poll: p.id, identity: identity.clone(), option, by_wallet }.publish(env);
}

fn set<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, KEEP_BELOW, KEEP_FOR);
}
