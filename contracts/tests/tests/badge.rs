use soroban_sdk::{testutils::Address as _, Address};
use totient_badge::{Badge, Error};
use totient_tests::*;

#[test]
fn one_badge_per_google_account() {
    let w = World::new();
    let (a, again, b) = (Browser::new(1), Browser::new(2), Browser::new(3));
    let alice = w.sign_in("alice", &a);
    let mint = |b: &Browser, seq: u64| {
        let sig = w.sign(b, Some(&w.badge.address), "badge:mint", seq);
        w.badge.try_mint(&w.session(b), &seq, &sig)
    };
    assert_eq!(mint(&a, 0), Ok(Ok(1)));
    w.refuses(Error::AlreadyMinted as u32, mint(&a, 1));
    let mut claims = w.claims("alice", &again);
    claims["iat"] = (NOW - 50).into();
    w.login.login(&w.token(&claims, google()), &w.session(&again), &again.expires);
    w.refuses(Error::AlreadyMinted as u32, mint(&again, 0));

    let bob = w.sign_in("bob", &b);
    assert_eq!(w.badge.badge_of(&bob), None);
    // A signature made for another contract mints nothing.
    let other = w.sign(&b, Some(&w.drop.address), "badge:mint", 0);
    assert!(w.badge.try_mint(&w.session(&b), &0, &other).is_err());
    assert_eq!(mint(&b, 0), Ok(Ok(2)));
    assert_eq!(w.badge.badge_of(&alice), Some(Badge { number: 1, minted: NOW }));
    assert_eq!(w.badge.count(), 2);
}

#[test]
fn a_linked_wallet_shows_the_badge() {
    let w = World::new();
    let (a, l) = (Browser::new(1), Browser::new(2));
    let wallet = Address::generate(&w.env);
    w.sign_in("alice", &a);
    assert!(!w.badge.is_holder(&wallet));
    w.link("alice", &l, &wallet);
    assert!(!w.badge.is_holder(&wallet));
    w.badge.mint(&w.session(&a), &0, &w.sign(&a, Some(&w.badge.address), "badge:mint", 0));
    assert!(w.badge.is_holder(&wallet));
    assert!(!w.badge.is_holder(&Address::generate(&w.env)));
}
