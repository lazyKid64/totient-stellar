use soroban_sdk::{testutils::Address as _, Address, BytesN};
use totient_account::{Error as E, GiftState, Sender};
use totient_tests::*;

const HOUR: u64 = 3600;

/// A world where Alice is signed in with 60 XLM and a wallet holds 10,000.
struct Money {
    w: World,
    alice: BytesN<32>,
    a: Browser,
    wallet: Address,
}

fn money() -> Money {
    let w = World::new();
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    let wallet = Address::generate(&w.env);
    w.mint.mint(&wallet, &(20_000 * XLM));
    w.account.deposit(&wallet, &alice, &(60 * XLM));
    Money { w, alice, a, wallet }
}

impl Money {
    fn sign(&self, b: &Browser, action: &str, seq: u64) -> BytesN<64> {
        self.w.sign(b, Some(&self.w.account.address), action, seq)
    }

    /// What the contract holds must always equal what it owes.
    fn check_books(&self) {
        let w = &self.w;
        assert_eq!(w.xlm.balance(&w.account.address), w.account.stats().total);
    }
}

#[test]
fn deposits_are_counted_and_capped() {
    let m = money();
    let w = &m.w;
    assert_eq!(w.account.balance(&m.alice), 60 * XLM);
    w.refuses(E::AmountTooSmall as u32, w.account.try_deposit(&m.wallet, &m.alice, &(XLM / 10 - 1)));
    w.refuses(E::AmountTooSmall as u32, w.account.try_deposit(&m.wallet, &m.alice, &-XLM));
    w.refuses(E::BalanceLimit as u32, w.account.try_deposit(&m.wallet, &m.alice, &(40 * XLM + 1)));
    m.check_books();
    for i in 0..99u8 {
        let id = BytesN::from_array(&w.env, &[i; 32]);
        w.account.deposit(&m.wallet, &id, &(100 * XLM));
    }
    let more = BytesN::from_array(&w.env, &[200; 32]);
    w.refuses(E::ContractLimit as u32, w.account.try_deposit(&m.wallet, &more, &(41 * XLM)));
    m.check_books();
}

#[test]
fn a_session_sends_up_to_its_limit() {
    let m = money();
    let w = &m.w;
    let to = Address::generate(&w.env);
    let send = |amount: i128, seq: u64| {
        let sig = m.sign(&m.a, &format!("account:send:{}:{amount}", address(&to)), seq);
        w.account.try_send(&to, &amount, &w.session(&m.a), &seq, &sig)
    };
    send(30 * XLM, 0).unwrap().unwrap();
    assert_eq!(w.xlm.balance(&to), 30 * XLM);
    w.refuses(E::SessionLimit as u32, send(20 * XLM + 1, 1));
    send(20 * XLM, 1).unwrap().unwrap();
    assert_eq!(w.account.balance(&m.alice), 10 * XLM);
    w.refuses(E::AmountTooSmall as u32, send(0, 2));
    w.refuses(E::AmountTooSmall as u32, send(-XLM, 2));
    m.check_books();
}

#[test]
fn a_payment_cannot_be_redirected_or_raised() {
    let m = money();
    let w = &m.w;
    let (to, thief) = (Address::generate(&w.env), Address::generate(&w.env));
    let sig = m.sign(&m.a, &format!("account:send:{}:{XLM}", address(&to)), 0);
    let s = w.session(&m.a);
    assert!(w.account.try_send(&thief, &XLM, &s, &0, &sig).is_err());
    assert!(w.account.try_send(&to, &(2 * XLM), &s, &0, &sig).is_err());
    assert_eq!(w.account.balance(&m.alice), 60 * XLM);
}

#[test]
fn accounts_pay_each_other() {
    let m = money();
    let w = &m.w;
    let bob = w.sign_in("bob", &Browser::new(2));
    let pay = |to: &BytesN<32>, amount: i128, seq: u64| {
        let sig = m.sign(&m.a, &format!("account:pay:{}:{amount}", hex::encode(to.to_array())), seq);
        w.account.try_transfer(to, &amount, &w.session(&m.a), &seq, &sig)
    };
    pay(&bob, 15 * XLM, 0).unwrap().unwrap();
    assert_eq!((w.account.balance(&m.alice), w.account.balance(&bob)), (45 * XLM, 15 * XLM));
    w.refuses(E::ToSelf as u32, pay(&m.alice, XLM, 1));
    w.account.deposit(&m.wallet, &bob, &(80 * XLM));
    w.refuses(E::BalanceLimit as u32, pay(&bob, 6 * XLM, 1));
    m.check_books();
}

#[test]
fn a_linked_wallet_withdraws_everything() {
    let m = money();
    let w = &m.w;
    let to = Address::generate(&w.env);
    w.refuses(E::NotLinked as u32, w.account.try_withdraw(&m.wallet, &to, &XLM));
    w.link("alice", &Browser::new(2), &m.wallet);
    w.refuses(E::NotEnough as u32, w.account.try_withdraw(&m.wallet, &to, &(60 * XLM + 1)));
    w.refuses(E::BadRecipient as u32, w.account.try_withdraw(&m.wallet, &w.account.address, &XLM));
    w.account.withdraw(&m.wallet, &to, &(60 * XLM));
    assert_eq!((w.xlm.balance(&to), w.account.balance(&m.alice)), (60 * XLM, 0));
    m.check_books();
}

#[test]
fn a_pause_stops_all_money() {
    let m = money();
    let w = &m.w;
    w.link("alice", &Browser::new(2), &m.wallet);
    w.keys.pause(&w.admin, &w.text("checking"));
    w.refuses(E::Paused as u32, w.account.try_deposit(&m.wallet, &m.alice, &XLM));
    w.refuses(E::Paused as u32, w.account.try_withdraw(&m.wallet, &m.wallet, &XLM));
    let none = BytesN::from_array(&w.env, &[0; 64]);
    w.refuses(E::Paused as u32, w.account.try_send(&m.wallet, &XLM, &w.session(&m.a), &0, &none));
}

/// The link key's signature that hands the gift to `identity`.
fn hand_to(m: &Money, link: &Browser, identity: &BytesN<32>) -> BytesN<64> {
    let w = &m.w;
    let message = fields(&[
        b"totient/account/claim",
        w.network().as_bytes(),
        address(&w.account.address).as_bytes(),
        hex::encode(link.public()).as_bytes(),
        hex::encode(identity.to_array()).as_bytes(),
    ]);
    w.sign_bytes(link, &message)
}

#[test]
fn a_gift_is_claimed_once_and_cannot_be_hijacked() {
    let m = money();
    let w = &m.w;
    let link = Browser::new(50);
    let key = w.session(&link);
    w.account.gift_from_wallet(&m.wallet, &key, &(5 * XLM), &HOUR);

    let (b, t) = (Browser::new(2), Browser::new(3));
    let (bob, _thief) = (w.sign_in("bob", &b), w.sign_in("thief", &t));
    let claim = |who: &Browser, sig: &BytesN<64>| {
        let session_sig = m.sign(who, &format!("account:claim:{}", hex::encode(link.public())), 0);
        w.account.try_claim_gift(&key, sig, &w.session(who), &0, &session_sig)
    };
    let for_bob = hand_to(&m, &link, &bob);
    assert!(claim(&t, &for_bob).is_err()); // seen in flight, still Bob's
    claim(&b, &for_bob).unwrap().unwrap();
    assert_eq!(w.account.balance(&bob), 5 * XLM);
    assert_eq!(w.account.gift(&key).unwrap().state, GiftState::Claimed);
    w.refuses(E::NoGift as u32, claim(&b, &for_bob));
    w.refuses(E::LinkUsed as u32, w.account.try_gift_from_wallet(&m.wallet, &key, &XLM, &HOUR));
    m.check_books();
}

#[test]
fn a_gift_goes_back_to_whoever_made_it() {
    let m = money();
    let w = &m.w;
    let s = w.session(&m.a);
    let (one, two) = (Browser::new(51), Browser::new(52));
    let (k1, k2) = (w.session(&one), w.session(&two));
    let amount = 7 * XLM;
    let hex1 = hex::encode(one.public());
    let sig = m.sign(&m.a, &format!("account:gift:{hex1}:{amount}:{HOUR}"), 0);
    w.account.gift_from_account(&k1, &amount, &HOUR, &s, &0, &sig);
    assert_eq!(w.account.balance(&m.alice), 53 * XLM);
    assert_eq!(w.account.session_spent(&s), amount);
    assert_eq!(w.account.gifts_of(&Sender::Account(m.alice.clone())).len(), 1);
    w.refuses(E::NotSender as u32, w.account.try_return_to_wallet(&k1));

    let b = Browser::new(2);
    w.sign_in("bob", &b);
    let back = |who: &Browser, seq: u64| {
        let sig = m.sign(who, &format!("account:ungift:{hex1}"), seq);
        w.account.try_return_to_account(&k1, &w.session(who), &seq, &sig)
    };
    w.refuses(E::NotSender as u32, back(&b, 0));
    back(&m.a, 1).unwrap().unwrap();
    assert_eq!(w.account.balance(&m.alice), 60 * XLM);
    assert_eq!(w.account.gifts_of(&Sender::Account(m.alice.clone())).len(), 0);

    let before = w.xlm.balance(&m.wallet);
    w.account.gift_from_wallet(&m.wallet, &k2, &amount, &HOUR);
    w.set_time(NOW + HOUR); // an expired gift can still go back
    w.account.return_to_wallet(&k2);
    assert_eq!(w.xlm.balance(&m.wallet), before);
    assert_eq!(w.account.stats().open_gifts, 0);
    m.check_books();
}

#[test]
fn gifts_expire_and_have_limits() {
    let m = money();
    let w = &m.w;
    let link = Browser::new(60);
    let key = w.session(&link);
    let gift = |k: &BytesN<32>, amount: i128, life: u64| {
        w.account.try_gift_from_wallet(&m.wallet, k, &amount, &life)
    };
    w.refuses(E::BadGiftAmount as u32, gift(&key, XLM / 10 - 1, HOUR));
    w.refuses(E::BadGiftAmount as u32, gift(&key, 100 * XLM + 1, HOUR));
    w.refuses(E::BadGiftLife as u32, gift(&key, XLM, HOUR - 1));
    for i in 60..70 {
        gift(&w.session(&Browser::new(i)), XLM, HOUR).unwrap().unwrap();
    }
    w.refuses(E::TooManyGifts as u32, gift(&w.session(&Browser::new(70)), XLM, HOUR));

    w.set_time(NOW + HOUR);
    let none = BytesN::from_array(&w.env, &[0; 64]);
    let late = w.account.try_claim_gift(&key, &none, &w.session(&m.a), &0, &none);
    w.refuses(E::GiftExpired as u32, late);
}
