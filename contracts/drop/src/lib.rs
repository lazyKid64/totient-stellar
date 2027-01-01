//! Crowd drops: one public link pays a whole crowd, one share per Google
//! account.
//!
//! A wallet locks XLM for a number of equal shares. Anyone who signs in with
//! Google can claim one, with no wallet and no fee: the share lands in their
//! Totient Account. The link holds no secret, so it can go on a poster. What
//! stops a second claim is this contract, which records every identity it paid.
//!
//! The sender cannot take shares back while the drop is open. When it has
//! ended, what is left returns to the wallet that paid for it.
#![no_std]

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenClient,
    vec, Address, BytesN, Env, IntoVal, String, Symbol,
};
use totient_interface::{is_plain_text, keep_instance, Identity, LoginClient, Message, KEEP_BELOW, KEEP_FOR};

const XLM: i128 = 10_000_000;
/// The smallest share is the smallest deposit the account contract takes.
pub const MIN_SHARE: i128 = XLM / 10;
pub const MAX_SHARE: i128 = 50 * XLM;
/// The most XLM one drop can lock, while this is an unaudited beta.
pub const MAX_DROP: i128 = 1_000 * XLM;
pub const MAX_PEOPLE: u32 = 1_000;
const MIN_LIFE: u64 = 10 * 60;
const MAX_LIFE: u64 = 30 * 24 * 60 * 60;
const MAX_TITLE: u32 = 60;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// A title is 1 to 60 bytes of plain text.
    BadTitle = 701,
    /// A share is 0.1 to 50 XLM.
    BadShare = 702,
    /// A drop is for 1 to 1,000 people.
    BadPeople = 703,
    /// A drop locks at most 1,000 XLM.
    TooLarge = 704,
    /// A drop lasts 10 minutes to 30 days.
    BadLife = 705,
    NoSuchDrop = 706,
    Ended = 707,
    /// Every share is claimed.
    Empty = 708,
    /// This Google account already has its share.
    AlreadyClaimed = 709,
    /// The drop is still open, so nothing can go back yet.
    StillOpen = 710,
    /// What was left already went back.
    AlreadyReturned = 711,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Drop {
    pub title: String,
    pub sender: Address,
    /// Stroops each person gets.
    pub share: i128,
    pub people: u32,
    pub claimed: u32,
    /// Unix seconds.
    pub ends: u64,
    pub returned: bool,
}

#[contracttype]
enum Key {
    Login,
    Account,
    Xlm,
    Count,
    Drop(u32),
    /// Drop and identity -> true once paid.
    Claimed(u32, Identity),
}

#[contractevent]
pub struct Created {
    #[topic]
    pub id: u32,
    pub sender: Address,
    pub share: i128,
    pub people: u32,
}

#[contractevent]
pub struct Claimed {
    #[topic]
    pub id: u32,
    #[topic]
    pub identity: Identity,
    pub share: i128,
}

#[contractevent]
pub struct Returned {
    #[topic]
    pub id: u32,
    pub amount: i128,
}

/// The part of the account contract that a drop pays into.
#[contractclient(name = "AccountClient")]
pub trait Account {
    fn deposit(env: Env, from: Address, identity: Identity, amount: i128) -> i128;
}

#[contract]
pub struct TotientDrop;

#[contractimpl]
impl TotientDrop {
    /// `xlm` is the address of the native asset's token contract.
    pub fn __constructor(env: Env, login: Address, account: Address, xlm: Address) {
        let store = env.storage().instance();
        store.set(&Key::Login, &login);
        store.set(&Key::Account, &account);
        store.set(&Key::Xlm, &xlm);
    }

    /// Locks `share * people` stroops from `sender` for `life` seconds and
    /// returns the drop's number, which is all its link needs.
    pub fn create(env: Env, sender: Address, title: String, share: i128, people: u32, life: u64) -> u32 {
        sender.require_auth();
        if !is_plain_text(&title, MAX_TITLE) {
            panic_with_error!(&env, Error::BadTitle);
        }
        if !(MIN_SHARE..=MAX_SHARE).contains(&share) {
            panic_with_error!(&env, Error::BadShare);
        }
        if !(1..=MAX_PEOPLE).contains(&people) {
            panic_with_error!(&env, Error::BadPeople);
        }
        let total = share * i128::from(people);
        if total > MAX_DROP {
            panic_with_error!(&env, Error::TooLarge);
        }
        if !(MIN_LIFE..=MAX_LIFE).contains(&life) {
            panic_with_error!(&env, Error::BadLife);
        }
        let id = Self::count(env.clone()) + 1;
        env.storage().instance().set(&Key::Count, &id);
        keep_instance(&env);
        let ends = env.ledger().timestamp() + life;
        let drop = Drop { title, sender: sender.clone(), share, people, claimed: 0, ends, returned: false };
        save(&env, id, &drop);
        xlm(&env).transfer(&sender, env.current_contract_address(), &total);
        Created { id, sender, share, people }.publish(&env);
        id
    }

    /// Pays one share into the Totient Account of the signed-in Google
    /// identity. The session key signs `drop:claim:<id>`, so a relayer can
    /// submit the claim but cannot redirect it.
    pub fn claim(env: Env, id: u32, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> Identity {
        let mut drop = find(&env, id);
        if env.ledger().timestamp() >= drop.ends {
            panic_with_error!(&env, Error::Ended);
        }
        let here = env.current_contract_address();
        let action = Message::text(&env, "drop:claim").number(u64::from(id)).bytes();
        let login = LoginClient::new(&env, &address(&env, &Key::Login));
        let identity = login.authorize(&here, &session, &action, &seq, &sig);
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
        pay(&env, &identity, drop.share);
        Claimed { id, identity: identity.clone(), share: drop.share }.publish(&env);
        identity
    }

    /// Returns the unclaimed shares of an ended drop to its sender. Anyone can
    /// call it, because the XLM has only one place to go.
    pub fn refund(env: Env, id: u32) -> i128 {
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
            xlm(&env).transfer(&env.current_contract_address(), &drop.sender, &amount);
        }
        Returned { id, amount }.publish(&env);
        amount
    }

    pub fn drop(env: Env, id: u32) -> Option<Drop> {
        env.storage().persistent().get(&Key::Drop(id))
    }

    pub fn has_claimed(env: Env, id: u32, identity: Identity) -> bool {
        env.storage().persistent().has(&Key::Claimed(id, identity))
    }

    /// How many drops were made. They are numbered from 1.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }
}

fn address(env: &Env, key: &Key) -> Address {
    env.storage().instance().get(key).unwrap()
}

fn xlm(env: &Env) -> TokenClient<'_> {
    TokenClient::new(env, &address(env, &Key::Xlm))
}

fn find(env: &Env, id: u32) -> Drop {
    TotientDrop::drop(env.clone(), id).unwrap_or_else(|| panic_with_error!(env, Error::NoSuchDrop))
}

fn save(env: &Env, id: u32, drop: &Drop) {
    let store = env.storage().persistent();
    store.set(&Key::Drop(id), drop);
    store.extend_ttl(&Key::Drop(id), KEEP_BELOW, KEEP_FOR);
}

/// Deposits `amount` into the identity's Totient Account. The account contract
/// takes the XLM itself, so this contract allows exactly that one transfer.
fn pay(env: &Env, identity: &Identity, amount: i128) {
    let here = env.current_contract_address();
    let account = address(env, &Key::Account);
    env.authorize_as_current_contract(vec![
        env,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: address(env, &Key::Xlm),
                fn_name: Symbol::new(env, "transfer"),
                args: (here.clone(), account.clone(), amount).into_val(env),
            },
            sub_invocations: vec![env],
        }),
    ]);
    AccountClient::new(env, &account).deposit(&here, identity, &amount);
}
