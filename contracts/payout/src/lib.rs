//! List payouts: a crowd drop where each person gets their own amount.
//!
//! The sender starts from a list, in the same CSV format as the Stellar
//! Disbursement Platform, and hands out one private link per row. A person
//! signs in with any Google account and uses their link once. Their amount goes
//! to that account's smart wallet, which can be paid before it exists.
//!
//! Only the Merkle root of the rows is stored: no email, phone number or name
//! reaches the chain. A row's amount becomes public when it is claimed. A
//! link's key signs the identity that uses it, so nobody who sees a claim in
//! flight can take it.
#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenClient, Address, Bytes, BytesN, Env, String, Vec,
};
use totient_interface::{
    address_text, decimal, hex, is_plain_text, keep_instance, network, Identity, LoginClient, Message,
    KEEP_BELOW, KEEP_FOR,
};

// USDC and XLM both have 7 decimals on Stellar.
const ONE: i128 = 10_000_000;
pub const MIN_AMOUNT: i128 = ONE / 100;
/// The most one payout can lock, while this is an unaudited beta.
pub const MAX_TOTAL: i128 = 1_000 * ONE;
pub const MAX_PEOPLE: u32 = 1_000;
/// How many rows `wallets` answers at once.
pub const PAGE: u32 = 50;
const MIN_LIFE: u64 = 10 * 60;
const MAX_LIFE: u64 = 30 * 24 * 60 * 60;
const MAX_TITLE: u32 = 60;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// A title is 1 to 60 bytes of plain text.
    BadTitle = 1201,
    /// Each person gets at least 0.01, and all of them together at most 1,000.
    BadAmount = 1202,
    /// A payout is for 1 to 1,000 people.
    BadPeople = 1203,
    /// A payout lasts 10 minutes to 30 days.
    BadLife = 1204,
    NoSuchPayout = 1205,
    Ended = 1206,
    /// The key, row and amount are not on this payout's list.
    NotListed = 1207,
    /// This row was already paid.
    AlreadyPaid = 1208,
    /// This Google account already used another row.
    AlreadyClaimed = 1209,
    /// The list adds up to more than the sender locked.
    Overdrawn = 1210,
    /// The payout is still open, so nothing can go back yet.
    StillOpen = 1211,
    /// What was left already went back.
    AlreadyReturned = 1212,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Payout {
    pub title: String,
    pub sender: Address,
    pub token: Address,
    /// Merkle root of the rows.
    pub root: BytesN<32>,
    pub people: u32,
    pub claimed: u32,
    /// What the sender locked, in the token's smallest unit.
    pub total: i128,
    pub paid: i128,
    /// Unix seconds.
    pub ends: u64,
    pub returned: bool,
}

/// A row of the list: its number, its link's key, its amount, its Merkle
/// siblings (leaf first) and the key's signature over the identity that uses it.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Slip {
    pub index: u32,
    pub key: BytesN<32>,
    pub amount: i128,
    pub proof: Vec<BytesN<32>>,
    pub sig: BytesN<64>,
}

#[contracttype]
enum Key {
    Login,
    Factory,
    Count,
    Payout(u32),
    /// (payout, row) -> the wallet that was paid.
    Row(u32, u32),
    /// (payout, identity) -> the row it used.
    Claimed(u32, Identity),
}

#[contractevent]
pub struct Created {
    #[topic]
    pub id: u32,
    pub sender: Address,
    pub token: Address,
    pub people: u32,
    pub total: i128,
}

#[contractevent]
pub struct Claimed {
    #[topic]
    pub id: u32,
    #[topic]
    pub identity: Identity,
    pub index: u32,
    pub wallet: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Returned {
    #[topic]
    pub id: u32,
    pub amount: i128,
}

/// The part of the factory that says where an identity's wallet is.
#[contractclient(name = "FactoryClient")]
pub trait Factory {
    fn wallet_of(env: Env, identity: Identity) -> Address;
}

#[contract]
pub struct TotientPayout;

#[contractimpl]
impl TotientPayout {
    pub fn __constructor(env: Env, login: Address, factory: Address) {
        env.storage().instance().set(&Key::Login, &login);
        env.storage().instance().set(&Key::Factory, &factory);
    }

    /// Locks `total` of `token` for `life` seconds and returns the payout's
    /// number. The sender picks the token, so an app should show only payouts in
    /// tokens it knows.
    #[allow(clippy::too_many_arguments)]
    pub fn create(
        env: Env,
        sender: Address,
        token: Address,
        title: String,
        root: BytesN<32>,
        people: u32,
        total: i128,
        life: u64,
    ) -> u32 {
        sender.require_auth();
        if !is_plain_text(&title, MAX_TITLE) {
            panic_with_error!(&env, Error::BadTitle);
        }
        if !(1..=MAX_PEOPLE).contains(&people) {
            panic_with_error!(&env, Error::BadPeople);
        }
        if !(MIN_AMOUNT * i128::from(people)..=MAX_TOTAL).contains(&total) {
            panic_with_error!(&env, Error::BadAmount);
        }
        if !(MIN_LIFE..=MAX_LIFE).contains(&life) {
            panic_with_error!(&env, Error::BadLife);
        }
        let id = Self::count(env.clone()) + 1;
        env.storage().instance().set(&Key::Count, &id);
        keep_instance(&env);
        let payout = Payout {
            title,
            sender: sender.clone(),
            token: token.clone(),
            root,
            people,
            claimed: 0,
            total,
            paid: 0,
            ends: env.ledger().timestamp() + life,
            returned: false,
        };
        set(&env, &Key::Payout(id), &payout);
        TokenClient::new(&env, &token).transfer(&sender, env.current_contract_address(), &total);
        Created { id, sender, token, people, total }.publish(&env);
        id
    }

    /// Pays a row to the wallet of the signed-in Google identity. Each row and
    /// each account is paid once. The session key signs
    /// `payout:claim:<payout>:<row>`.
    pub fn claim(env: Env, id: u32, slip: Slip, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> Identity {
        let mut payout = find(&env, id);
        if env.ledger().timestamp() >= payout.ends {
            panic_with_error!(&env, Error::Ended);
        }
        if slip.amount < MIN_AMOUNT || !is_listed(&env, &payout, &slip) {
            panic_with_error!(&env, Error::NotListed);
        }
        let row = Key::Row(id, slip.index);
        if env.storage().persistent().has(&row) {
            panic_with_error!(&env, Error::AlreadyPaid);
        }

        let here = env.current_contract_address();
        let action = Message::text(&env, "payout:claim").number(id.into()).number(slip.index.into()).bytes();
        let login = LoginClient::new(&env, &address(&env, &Key::Login));
        let identity = login.authorize(&here, &session, &action, &seq, &sig);
        let message = slip_message(&env, id, slip.index, &identity);
        env.crypto().ed25519_verify(&slip.key, &message, &slip.sig); // traps if it does not match
        if Self::row_of(env.clone(), id, identity.clone()).is_some() {
            panic_with_error!(&env, Error::AlreadyClaimed);
        }
        // The root says nothing about the sum, and other payouts' money is in
        // this contract too, so a payout can never pay more than it locked.
        if payout.paid + slip.amount > payout.total {
            panic_with_error!(&env, Error::Overdrawn);
        }

        payout.paid += slip.amount;
        payout.claimed += 1;
        set(&env, &Key::Payout(id), &payout);
        let wallet = FactoryClient::new(&env, &address(&env, &Key::Factory)).wallet_of(&identity);
        set(&env, &row, &wallet);
        set(&env, &Key::Claimed(id, identity.clone()), &slip.index);
        keep_instance(&env);
        TokenClient::new(&env, &payout.token).transfer(&here, &wallet, &slip.amount);
        Claimed { id, identity: identity.clone(), index: slip.index, wallet, amount: slip.amount }
            .publish(&env);
        identity
    }

    /// Returns what nobody claimed from an ended payout to its sender. Anyone
    /// can call it, because the tokens have only one place to go.
    pub fn refund(env: Env, id: u32) -> i128 {
        let mut payout = find(&env, id);
        if env.ledger().timestamp() < payout.ends {
            panic_with_error!(&env, Error::StillOpen);
        }
        if payout.returned {
            panic_with_error!(&env, Error::AlreadyReturned);
        }
        payout.returned = true;
        set(&env, &Key::Payout(id), &payout);
        let amount = payout.total - payout.paid;
        if amount > 0 {
            TokenClient::new(&env, &payout.token).transfer(
                &env.current_contract_address(),
                &payout.sender,
                &amount,
            );
        }
        Returned { id, amount }.publish(&env);
        amount
    }

    pub fn payout(env: Env, id: u32) -> Option<Payout> {
        env.storage().persistent().get(&Key::Payout(id))
    }

    /// The row an identity used, if any.
    pub fn row_of(env: Env, id: u32, identity: Identity) -> Option<u32> {
        env.storage().persistent().get(&Key::Claimed(id, identity))
    }

    /// The wallets that rows `from` to `from + 49` were paid to, as far as the
    /// list goes. A sender needs them to pay the same people again.
    pub fn wallets(env: Env, id: u32, from: u32) -> Vec<Option<Address>> {
        let end = find(&env, id).people.min(from.saturating_add(PAGE));
        let mut out = Vec::new(&env);
        (from..end).for_each(|i| out.push_back(env.storage().persistent().get(&Key::Row(id, i))));
        out
    }

    /// Payouts are numbered from 1 to this.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }
}

fn address(env: &Env, key: &Key) -> Address {
    env.storage().instance().get(key).unwrap()
}

fn find(env: &Env, id: u32) -> Payout {
    TotientPayout::payout(env.clone(), id).unwrap_or_else(|| panic_with_error!(env, Error::NoSuchPayout))
}

/// What a link's key signs: this row of this payout is for this identity, on
/// this network and contract.
fn slip_message(env: &Env, id: u32, index: u32, identity: &Identity) -> Bytes {
    Message::new(env)
        .field_str("totient/payout/slip")
        .field(&network(env))
        .field(&address_text(&env.current_contract_address()))
        .field(&decimal(env, id.into()))
        .field(&decimal(env, index.into()))
        .field(&hex(identity))
        .bytes()
}

/// Whether the slip is row `index` under the root. The tree has the next power
/// of two of leaves; the missing ones are zero. A leaf is
/// SHA-256(0x00 || key || amount as 16 bytes, big-endian), and a node
/// SHA-256(0x01 || left || right).
fn is_listed(env: &Env, p: &Payout, slip: &Slip) -> bool {
    let depth = p.people.next_power_of_two().trailing_zeros();
    if slip.index >= p.people || slip.proof.len() != depth {
        return false;
    }
    let mut leaf = Bytes::from_array(env, &[0]);
    leaf.append(slip.key.as_ref());
    leaf.extend_from_array(&slip.amount.to_be_bytes());
    let mut node = env.crypto().sha256(&leaf).to_bytes();
    for (level, sibling) in slip.proof.iter().enumerate() {
        let (left, right) = if slip.index >> level & 1 == 0 { (node, sibling) } else { (sibling, node) };
        let mut pair = Bytes::from_array(env, &[1]);
        pair.append(left.as_ref());
        pair.append(right.as_ref());
        node = env.crypto().sha256(&pair).to_bytes();
    }
    node == p.root
}

fn set<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, KEEP_BELOW, KEEP_FOR);
}
