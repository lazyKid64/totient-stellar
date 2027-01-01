//! Gift links: send XLM to anyone by link, before they have a wallet.
//!
//! The sender's browser makes a one-off ed25519 key pair, the link key, and
//! puts its secret half in the link's #fragment, which browsers never send to a
//! server. The gift is locked under the public half.
//!
//! To claim, the recipient signs in with Google and makes two signatures: the
//! session key authorizes `account:claim:<link key>`, and the link key signs a
//! message that names the recipient's identity. So a relayer, or anyone
//! watching the network, cannot redirect the gift, which is the attack that
//! makes a bare password link unsafe.
//!
//! The sender can take an unclaimed gift back at any time.
use crate::{
    authorize, credit, debit, event, pay_out, receive, require_running, set_persistent, spend, update_stats,
    Error, Key, TotientAccount, TotientAccountArgs, TotientAccountClient, MAX_BALANCE, MIN_DEPOSIT,
};
use soroban_sdk::{contractimpl, contracttype, panic_with_error, Address, Bytes, BytesN, Env, Vec};
use totient_interface::{address_text, hex, network, Identity, Message};

const MIN_LIFE: u64 = 60 * 60;
const MAX_LIFE: u64 = 30 * 24 * 60 * 60;
const MAX_OPEN: u32 = 10;

/// Who paid for a gift.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Sender {
    Wallet(Address),
    Account(Identity),
}

#[contracttype]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GiftState {
    Open = 0,
    Claimed = 1,
    Returned = 2,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Gift {
    pub amount: i128,
    pub sender: Sender,
    pub expires: u64,
    pub state: GiftState,
}

/// A gift as `gifts_of` lists it.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GiftStatus {
    pub link: BytesN<32>,
    pub gift: Gift,
}

#[contractimpl]
impl TotientAccount {
    /// Locks `amount` stroops from `from` under a link key for `life` seconds.
    pub fn gift_from_wallet(env: Env, from: Address, link: BytesN<32>, amount: i128, life: u64) {
        from.require_auth();
        require_running(&env);
        check_gift(&env, amount, life);
        receive(&env, &from, amount);
        open(&env, link, Sender::Wallet(from), amount, life);
    }

    /// Locks `amount` stroops from the session's account under a link key. The
    /// session key signs `account:gift:<link key>:<amount>:<life>`.
    pub fn gift_from_account(
        env: Env,
        link: BytesN<32>,
        amount: i128,
        life: u64,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        require_running(&env);
        check_gift(&env, amount, life);
        let action = Message::text(&env, "account:gift")
            .hex(&link)
            .number(amount as u64) // at most MAX_BALANCE
            .number(life)
            .bytes();
        let identity = authorize(&env, &session, &action, seq, &sig);
        spend(&env, &session, amount);
        debit(&env, &identity, amount);
        open(&env, link, Sender::Account(identity.clone()), amount, life);
        identity
    }

    /// Moves an open gift into the account of the signed-in Google identity.
    /// Anyone can submit it: both signatures bind the call.
    pub fn claim_gift(
        env: Env,
        link: BytesN<32>,
        link_sig: BytesN<64>,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        require_running(&env);
        let gift = open_gift(&env, &link);
        if env.ledger().timestamp() >= gift.expires {
            panic_with_error!(&env, Error::GiftExpired);
        }
        let action = Message::text(&env, "account:claim").hex(&link).bytes();
        let identity = authorize(&env, &session, &action, seq, &sig);
        // Traps if the link key did not sign for this identity.
        env.crypto().ed25519_verify(&link, &claim_message(&env, &link, &identity), &link_sig);
        credit(&env, &identity, gift.amount);
        let amount = gift.amount;
        close(&env, &link, gift, GiftState::Claimed);
        update_stats(&env, |s| s.gifts_claimed += 1);
        event::GiftClaimed { identity: identity.clone(), link, amount }.publish(&env);
        identity
    }

    /// Returns an unclaimed gift to the wallet that made it.
    pub fn return_to_wallet(env: Env, link: BytesN<32>) -> i128 {
        require_running(&env);
        let gift = open_gift(&env, &link);
        let Sender::Wallet(wallet) = gift.sender.clone() else { panic_with_error!(&env, Error::NotSender) };
        wallet.require_auth();
        let amount = gift.amount;
        event::GiftReturned { sender: gift.sender.clone(), link: link.clone(), amount }.publish(&env);
        close(&env, &link, gift, GiftState::Returned);
        pay_out(&env, &wallet, amount);
        amount
    }

    /// Returns an unclaimed gift to the account that made it. Any session of
    /// that identity can sign `account:ungift:<link key>`.
    pub fn return_to_account(
        env: Env,
        link: BytesN<32>,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> i128 {
        require_running(&env);
        let gift = open_gift(&env, &link);
        let action = Message::text(&env, "account:ungift").hex(&link).bytes();
        let identity = authorize(&env, &session, &action, seq, &sig);
        if gift.sender != Sender::Account(identity.clone()) {
            panic_with_error!(&env, Error::NotSender);
        }
        let amount = gift.amount;
        credit(&env, &identity, amount);
        event::GiftReturned { sender: gift.sender.clone(), link: link.clone(), amount }.publish(&env);
        close(&env, &link, gift, GiftState::Returned);
        amount
    }

    pub fn gift(env: Env, link: BytesN<32>) -> Option<Gift> {
        env.storage().persistent().get(&Key::Gift(link))
    }

    /// The open gifts of a sender, so a lost link can still be taken back.
    pub fn gifts_of(env: Env, sender: Sender) -> Vec<GiftStatus> {
        let mut out = Vec::new(&env);
        for link in links_of(&env, &sender).iter() {
            if let Some(gift) = Self::gift(env.clone(), link.clone()) {
                out.push_back(GiftStatus { link, gift });
            }
        }
        out
    }
}

fn claim_message(env: &Env, link: &BytesN<32>, identity: &Identity) -> Bytes {
    Message::new(env)
        .field_str("totient/account/claim")
        .field(&network(env))
        .field(&address_text(&env.current_contract_address()))
        .field(&hex(link))
        .field(&hex(identity))
        .bytes()
}

fn check_gift(env: &Env, amount: i128, life: u64) {
    if !(MIN_DEPOSIT..=MAX_BALANCE).contains(&amount) {
        panic_with_error!(env, Error::BadGiftAmount);
    }
    if !(MIN_LIFE..=MAX_LIFE).contains(&life) {
        panic_with_error!(env, Error::BadGiftLife);
    }
}

fn links_of(env: &Env, sender: &Sender) -> Vec<BytesN<32>> {
    let key = Key::GiftsOf(sender.clone());
    env.storage().persistent().get(&key).unwrap_or(Vec::new(env))
}

fn open(env: &Env, link: BytesN<32>, sender: Sender, amount: i128, life: u64) {
    // A claimed or returned gift keeps its entry, so its key is never reused.
    if TotientAccount::gift(env.clone(), link.clone()).is_some() {
        panic_with_error!(env, Error::LinkUsed);
    }
    let mut links = links_of(env, &sender);
    if links.len() >= MAX_OPEN {
        panic_with_error!(env, Error::TooManyGifts);
    }
    links.push_back(link.clone());
    set_persistent(env, &Key::GiftsOf(sender.clone()), &links);
    let expires = env.ledger().timestamp() + life;
    let gift = Gift { amount, sender: sender.clone(), expires, state: GiftState::Open };
    set_persistent(env, &Key::Gift(link.clone()), &gift);
    update_stats(env, |s| {
        s.open_gifts += 1;
        s.gifts_made += 1;
    });
    event::GiftMade { sender, link, amount, expires }.publish(env);
}

fn open_gift(env: &Env, link: &BytesN<32>) -> Gift {
    match TotientAccount::gift(env.clone(), link.clone()) {
        Some(g) if g.state == GiftState::Open => g,
        _ => panic_with_error!(env, Error::NoGift),
    }
}

fn close(env: &Env, link: &BytesN<32>, gift: Gift, state: GiftState) {
    let mut links = links_of(env, &gift.sender);
    if let Some(i) = links.first_index_of(link) {
        links.remove(i);
    }
    let list = Key::GiftsOf(gift.sender.clone());
    if links.is_empty() {
        env.storage().persistent().remove(&list);
    } else {
        set_persistent(env, &list, &links);
    }
    set_persistent(env, &Key::Gift(link.clone()), &Gift { state, ..gift });
    update_stats(env, |s| s.open_gifts -= 1);
}
