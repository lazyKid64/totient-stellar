use soroban_sdk::{testutils::Address as _, Address, BytesN};
use totient_account::Error as AccountError;
use totient_drop::Error as E;
use totient_tests::*;

const HOUR: u64 = 3600;

/// A world where a wallet made drop 1: two shares of 5 XLM for an hour.
fn world() -> (World, Address) {
    let w = World::new();
    let sender = Address::generate(&w.env);
    w.mint.mint(&sender, &(5_000 * XLM));
    assert_eq!(w.drop.create(&sender, &w.text("Meetup"), &(5 * XLM), &2, &HOUR), 1);
    (w, sender)
}

fn sign(w: &World, b: &Browser, id: u32, seq: u64) -> BytesN<64> {
    w.sign(b, Some(&w.drop.address), &format!("drop:claim:{id}"), seq)
}

#[test]
fn each_google_account_gets_one_share() {
    let (w, sender) = world();
    assert_eq!(w.xlm.balance(&w.drop.address), 10 * XLM);
    // From here on only signatures count, as on the real network.
    w.env.set_auths(&[]);
    let (a, again, b, c) = (Browser::new(1), Browser::new(2), Browser::new(3), Browser::new(4));
    let alice = w.sign_in("alice", &a);
    assert_eq!(w.drop.claim(&1, &w.session(&a), &0, &sign(&w, &a, 1, 0)), alice);
    assert_eq!(w.account.balance(&alice), 5 * XLM);
    assert!(w.drop.has_claimed(&1, &alice));

    // The same Google account in another browser is the same person.
    let mut claims = w.claims("alice", &again);
    claims["iat"] = (NOW - 50).into();
    w.login.login(&w.token(&claims, google()), &w.session(&again), &again.expires);
    let second = w.drop.try_claim(&1, &w.session(&again), &0, &sign(&w, &again, 1, 0));
    w.refuses(E::AlreadyClaimed as u32, second);

    let bob = w.sign_in("bob", &b);
    w.drop.claim(&1, &w.session(&b), &0, &sign(&w, &b, 1, 0));
    assert_eq!(w.account.balance(&bob), 5 * XLM);
    w.sign_in("carol", &c);
    w.refuses(E::Empty as u32, w.drop.try_claim(&1, &w.session(&c), &0, &sign(&w, &c, 1, 0)));

    assert_eq!(w.xlm.balance(&w.drop.address), 0);
    assert_eq!(w.xlm.balance(&w.account.address), w.account.stats().total);
    w.set_time(NOW + HOUR);
    assert_eq!(w.drop.refund(&1), 0);
    assert_eq!(w.xlm.balance(&sender), 4_990 * XLM);
}

#[test]
fn a_claim_is_signed_for_one_drop() {
    let (w, sender) = world();
    w.drop.create(&sender, &w.text("Another"), &XLM, &1, &HOUR);
    let a = Browser::new(1);
    w.sign_in("alice", &a);
    let s = w.session(&a);
    // A signature for drop 2, and one made for another contract.
    assert!(w.drop.try_claim(&1, &s, &0, &sign(&w, &a, 2, 0)).is_err());
    let other = w.sign(&a, Some(&w.account.address), "drop:claim:1", 0);
    assert!(w.drop.try_claim(&1, &s, &0, &other).is_err());
    assert_eq!(w.xlm.balance(&w.drop.address), 11 * XLM);
    w.drop.claim(&1, &s, &0, &sign(&w, &a, 1, 0));
    w.drop.claim(&2, &s, &1, &sign(&w, &a, 2, 1));
    assert_eq!(w.xlm.balance(&w.drop.address), 5 * XLM);
}

#[test]
fn unclaimed_shares_return_only_after_the_end_and_once() {
    let (w, sender) = world();
    let (a, b) = (Browser::new(1), Browser::new(2));
    w.sign_in("alice", &a);
    w.sign_in("bob", &b);
    w.drop.claim(&1, &w.session(&a), &0, &sign(&w, &a, 1, 0));
    w.refuses(E::StillOpen as u32, w.drop.try_refund(&1));
    w.set_time(NOW + HOUR);
    w.refuses(E::Ended as u32, w.drop.try_claim(&1, &w.session(&b), &0, &sign(&w, &b, 1, 0)));
    assert_eq!(w.drop.refund(&1), 5 * XLM);
    assert_eq!(w.xlm.balance(&sender), 4_995 * XLM);
    w.refuses(E::AlreadyReturned as u32, w.drop.try_refund(&1));
    w.refuses(E::NoSuchDrop as u32, w.drop.try_refund(&2));
}

#[test]
fn a_full_account_keeps_its_right_to_claim() {
    let (w, sender) = world();
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    w.account.deposit(&sender, &alice, &(98 * XLM));
    let sig = sign(&w, &a, 1, 0);
    w.refuses(AccountError::BalanceLimit as u32, w.drop.try_claim(&1, &w.session(&a), &0, &sig));
    assert!(!w.drop.has_claimed(&1, &alice));
    assert_eq!(w.drop.drop(&1).unwrap().claimed, 0);
}

#[test]
fn a_drop_has_limits() {
    let (w, sender) = world();
    let make = |title: &str, share: i128, people: u32, life: u64| {
        w.drop.try_create(&sender, &w.text(title), &share, &people, &life)
    };
    w.refuses(E::BadTitle as u32, make("", XLM, 1, HOUR));
    w.refuses(E::BadShare as u32, make("x", XLM / 10 - 1, 1, HOUR));
    w.refuses(E::BadShare as u32, make("x", -XLM, 1, HOUR));
    w.refuses(E::BadShare as u32, make("x", 50 * XLM + 1, 1, HOUR));
    w.refuses(E::BadPeople as u32, make("x", XLM, 0, HOUR));
    w.refuses(E::BadPeople as u32, make("x", XLM / 10, 1_001, HOUR));
    w.refuses(E::TooLarge as u32, make("x", 2 * XLM, 501, HOUR));
    w.refuses(E::BadLife as u32, make("x", XLM, 1, 599));
    w.refuses(E::BadLife as u32, make("x", XLM, 1, 30 * 24 * HOUR + 1));
    assert_eq!(w.drop.count(), 1);
    w.env.set_auths(&[]);
    assert!(make("x", XLM, 1, HOUR).is_err());
}
