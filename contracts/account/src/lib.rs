//! Totient Account: an XLM balance held for a Google identity. Anyone can
//! deposit to an identity. Its owner sends, pays and gifts with no wallet,
//! signing with a short-lived browser session key, or withdraws with a linked
//! wallet.
//!
//! Limits, because the team holds the key registry's attester keys and two of
//! them together could forge a sign-in:
//! - 100 XLM per identity, 50 XLM per session, 10,000 XLM in the contract.
//! - While the key registry is paused, every deposit and outflow waits.
//!
//! The contract has no admin and no upgrade entry point.
#![no_std]

mod error;
mod event;
mod gift;

pub use error::Error;
pub use gift::{Gift, GiftState, GiftStatus, Sender};

use soroban_sdk::{
    contract, contractimpl, contracttype, panic_with_error, token::TokenClient, Address, Bytes, BytesN, Env,
};
use totient_interface::{Identity, KeysClient, LoginClient, Message, DAY_LEDGERS, KEEP_BELOW, KEEP_FOR};

/// Amounts are in stroops: 10,000,000 make one XLM.
const XLM: i128 = 10_000_000;
pub const MAX_BALANCE: i128 = 100 * XLM;
pub const MAX_SESSION_SPEND: i128 = 50 * XLM;
pub const MAX_TOTAL: i128 = 10_000 * XLM;
/// Keeps dust from filling storage with entries.
pub const MIN_DEPOSIT: i128 = XLM / 10;
pub const MIN_SEND: i128 = XLM / 100;

#[contracttype]
pub(crate) enum Key {
    Login,
    Keys,
    /// The native asset's token contract.
    Xlm,
    Stats,
    Balance(Identity),
    /// Session key -> stroops spent (temporary: a session lasts an hour).
    Spent(BytesN<32>),
    Gift(BytesN<32>),
    /// Sender -> the open gift links it made.
    GiftsOf(Sender),
}

#[contracttype]
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Stats {
    /// Everything the contract owes: balances and open gifts.
    pub total: i128,
    pub deposits: u32,
    pub sends: u32,
    pub transfers: u32,
    pub open_gifts: u32,
    pub gifts_made: u32,
    pub gifts_claimed: u32,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Limits {
    pub max_balance: i128,
    pub max_session_spend: i128,
    pub max_total: i128,
    pub min_deposit: i128,
    pub min_send: i128,
}

#[contract]
pub struct TotientAccount;

#[contractimpl]
impl TotientAccount {
    /// `xlm` is the address of the native asset's token contract.
    pub fn __constructor(env: Env, login: Address, keys: Address, xlm: Address) {
        let store = env.storage().instance();
        store.set(&Key::Login, &login);
        store.set(&Key::Keys, &keys);
        store.set(&Key::Xlm, &xlm);
    }

    /// Moves `amount` stroops from `from` to an identity's balance. The
    /// contract cannot tell whether the identity ever signed in, so a client
    /// must check first: XLM sent to an identity nobody owns stays locked.
    pub fn deposit(env: Env, from: Address, identity: Identity, amount: i128) -> i128 {
        from.require_auth();
        require_running(&env);
        if amount < MIN_DEPOSIT {
            panic_with_error!(&env, Error::AmountTooSmall);
        }
        receive(&env, &from, amount);
        let balance = credit(&env, &identity, amount);
        update_stats(&env, |s| s.deposits += 1);
        event::Deposited { identity, from, amount, balance }.publish(&env);
        balance
    }

    /// Sends `amount` stroops from the session's account to any address. The
    /// session key signs `account:send:<address>:<amount>`.
    pub fn send(
        env: Env,
        to: Address,
        amount: i128,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        require_running(&env);
        let units = check_outgoing(&env, amount);
        let action = Message::text(&env, "account:send").address(&to).number(units).bytes();
        let identity = authorize(&env, &session, &action, seq, &sig);
        spend(&env, &session, amount);
        debit(&env, &identity, amount);
        update_stats(&env, |s| s.sends += 1);
        pay_out(&env, &to, amount);
        event::Sent { identity: identity.clone(), to, amount }.publish(&env);
        identity
    }

    /// Moves `amount` stroops to another Google identity's balance. Neither
    /// side needs a wallet. The session key signs
    /// `account:pay:<identity>:<amount>`.
    pub fn transfer(
        env: Env,
        to: Identity,
        amount: i128,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        require_running(&env);
        let units = check_outgoing(&env, amount);
        let action = Message::text(&env, "account:pay").hex(&to).number(units).bytes();
        let identity = authorize(&env, &session, &action, seq, &sig);
        if to == identity {
            panic_with_error!(&env, Error::ToSelf);
        }
        spend(&env, &session, amount);
        debit(&env, &identity, amount);
        credit(&env, &to, amount);
        update_stats(&env, |s| s.transfers += 1);
        event::Transferred { from: identity.clone(), to, amount }.publish(&env);
        identity
    }

    /// Sends `amount` stroops from the account of the identity linked to
    /// `wallet`, without the session limit.
    pub fn withdraw(env: Env, wallet: Address, to: Address, amount: i128) -> Identity {
        wallet.require_auth();
        require_running(&env);
        check_outgoing(&env, amount);
        let Some(identity) = login(&env).identity_of(&wallet) else {
            panic_with_error!(&env, Error::NotLinked)
        };
        debit(&env, &identity, amount);
        update_stats(&env, |s| s.sends += 1);
        pay_out(&env, &to, amount);
        event::Withdrawn { identity: identity.clone(), to, wallet, amount }.publish(&env);
        identity
    }

    /// An identity's balance in stroops.
    pub fn balance(env: Env, identity: Identity) -> i128 {
        env.storage().persistent().get(&Key::Balance(identity)).unwrap_or(0)
    }

    /// Stroops a session spent so far.
    pub fn session_spent(env: Env, session: BytesN<32>) -> i128 {
        env.storage().temporary().get(&Key::Spent(session)).unwrap_or(0)
    }

    pub fn stats(env: Env) -> Stats {
        env.storage().instance().get(&Key::Stats).unwrap_or_default()
    }

    pub fn limits() -> Limits {
        Limits {
            max_balance: MAX_BALANCE,
            max_session_spend: MAX_SESSION_SPEND,
            max_total: MAX_TOTAL,
            min_deposit: MIN_DEPOSIT,
            min_send: MIN_SEND,
        }
    }
}

fn login(env: &Env) -> LoginClient<'_> {
    LoginClient::new(env, &env.storage().instance().get(&Key::Login).unwrap())
}

fn authorize(env: &Env, session: &BytesN<32>, action: &Bytes, seq: u64, sig: &BytesN<64>) -> Identity {
    login(env).authorize(&env.current_contract_address(), session, action, &seq, sig)
}

/// The registry's emergency pause stops money too: if a forged Google key is
/// suspected, no path out may stay open.
fn require_running(env: &Env) {
    let keys = KeysClient::new(env, &env.storage().instance().get(&Key::Keys).unwrap());
    if keys.paused() {
        panic_with_error!(env, Error::Paused);
    }
}

/// Checks an outgoing amount and returns it as it appears in signed actions.
fn check_outgoing(env: &Env, amount: i128) -> u64 {
    if amount < MIN_SEND {
        panic_with_error!(env, Error::AmountTooSmall);
    }
    if amount > MAX_BALANCE {
        panic_with_error!(env, Error::NotEnough);
    }
    amount as u64
}

/// Counts `amount` toward what this session may spend.
fn spend(env: &Env, session: &BytesN<32>, amount: i128) {
    let spent = TotientAccount::session_spent(env.clone(), session.clone()) + amount;
    if spent > MAX_SESSION_SPEND {
        panic_with_error!(env, Error::SessionLimit);
    }
    let key = Key::Spent(session.clone());
    env.storage().temporary().set(&key, &spent);
    env.storage().temporary().extend_ttl(&key, DAY_LEDGERS, DAY_LEDGERS);
}

fn credit(env: &Env, identity: &Identity, amount: i128) -> i128 {
    let balance = TotientAccount::balance(env.clone(), identity.clone()) + amount;
    if balance > MAX_BALANCE {
        panic_with_error!(env, Error::BalanceLimit);
    }
    set_persistent(env, &Key::Balance(identity.clone()), &balance);
    balance
}

fn debit(env: &Env, identity: &Identity, amount: i128) {
    let balance = TotientAccount::balance(env.clone(), identity.clone()) - amount;
    if balance < 0 {
        panic_with_error!(env, Error::NotEnough);
    }
    let key = Key::Balance(identity.clone());
    if balance == 0 {
        env.storage().persistent().remove(&key);
    } else {
        set_persistent(env, &key, &balance);
    }
}

/// Takes `amount` stroops from a wallet that approved this call.
fn receive(env: &Env, from: &Address, amount: i128) {
    update_stats(env, |s| s.total += amount);
    if TotientAccount::stats(env.clone()).total > MAX_TOTAL {
        panic_with_error!(env, Error::ContractLimit);
    }
    xlm(env).transfer(from, env.current_contract_address(), &amount);
}

fn pay_out(env: &Env, to: &Address, amount: i128) {
    if *to == env.current_contract_address() {
        panic_with_error!(env, Error::BadRecipient);
    }
    update_stats(env, |s| s.total -= amount);
    xlm(env).transfer(&env.current_contract_address(), to, &amount);
}

fn xlm(env: &Env) -> TokenClient<'_> {
    TokenClient::new(env, &env.storage().instance().get(&Key::Xlm).unwrap())
}

fn update_stats(env: &Env, change: impl FnOnce(&mut Stats)) {
    let mut s = TotientAccount::stats(env.clone());
    change(&mut s);
    env.storage().instance().set(&Key::Stats, &s);
    env.storage().instance().extend_ttl(KEEP_BELOW, KEEP_FOR);
}

fn set_persistent<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, KEEP_BELOW, KEEP_FOR);
}
