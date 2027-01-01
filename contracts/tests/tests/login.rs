use soroban_sdk::{testutils::Address as _, Address, Bytes, BytesN};
use totient_login::Error as E;
use totient_tests::*;

#[test]
fn a_google_account_signs_in_and_keeps_its_identity() {
    let w = World::new();
    let first = w.sign_in("alice", &Browser::new(1));
    let again = w.sign_in("alice", &Browser::new(2));
    let bob = w.sign_in("bob", &Browser::new(3));
    assert_eq!(first, again);
    assert_ne!(first, bob);

    let want = fields(&[b"totient/v1/id", b"https://accounts.google.com", CLIENT_ID.as_bytes(), b"alice"]);
    assert_eq!(first.to_array(), sha256(&w.env, &want));
    let s = w.login.session(&w.session(&Browser::new(1))).unwrap();
    assert_eq!((s.identity, s.next_seq, s.expires), (first.clone(), 0, NOW + 1800));
    assert_eq!(w.login.profile(&first).unwrap().logins, 2);
    assert_eq!(w.login.logins(), 3);
}

#[test]
fn a_token_works_once() {
    let w = World::new();
    let b = Browser::new(1);
    w.sign_in("alice", &b);
    let token = w.honest_token("alice", &b);
    w.refuses(E::TokenUsed as u32, w.login.try_login(&token, &w.session(&b), &b.expires));
}

#[test]
fn a_stolen_token_is_useless_without_its_browser_key() {
    let w = World::new();
    let token = w.honest_token("alice", &Browser::new(1));
    let thief = Browser::new(9);
    w.refuses(E::Nonce as u32, w.login.try_login(&token, &w.session(&thief), &thief.expires));
    let longer = NOW + 1801;
    w.refuses(E::Nonce as u32, w.login.try_login(&token, &w.session(&Browser::new(1)), &longer));
}

#[test]
fn forged_and_altered_claims_are_refused() {
    let w = World::new();
    let b = Browser::new(1);
    let s = w.session(&b);
    let cases = [
        ("aud", "other-app".into(), E::Audience),
        ("azp", "other-app".into(), E::AuthorizedParty),
        ("iss", "https://accounts.google.com.evil.example".into(), E::Issuer),
        ("sub", 5.into(), E::Subject),
        ("exp", NOW.into(), E::Expired),
        ("iat", (NOW + 61).into(), E::IssuedInFuture),
        ("iat", (-1).into(), E::IssuedAt),
        ("iat", (NOW - 300).into(), E::Lifetime),
        ("nbf", (NOW + 61).into(), E::NotBefore),
        ("exp", (NOW + 1799).into(), E::SessionOutlivesToken),
    ];
    for (name, value, error) in cases {
        let mut claims = w.claims("alice", &b);
        claims[name] = value;
        let token = w.token(&claims, google());
        w.refuses(error as u32, w.login.try_login(&token, &s, &b.expires));
    }
    let forged = w.token(&w.claims("alice", &b), &new_rsa_key());
    w.refuses(E::BadSignature as u32, w.login.try_login(&forged, &s, &b.expires));
    assert_eq!(w.login.logins(), 0);
}

#[test]
fn a_session_lasts_at_most_an_hour() {
    let w = World::new();
    for expires in [NOW, NOW + 3601] {
        let b = Browser { expires, ..Browser::new(1) };
        let token = w.honest_token("alice", &b);
        w.refuses(E::SessionWindow as u32, w.login.try_login(&token, &w.session(&b), &expires));
    }
}

#[test]
fn an_action_needs_the_right_key_caller_and_number() {
    let w = World::new();
    let b = Browser::new(1);
    let id = w.sign_in("alice", &b);
    let (app, other) = (Address::generate(&w.env), Address::generate(&w.env));
    let (s, act) = (w.session(&b), Bytes::from_slice(&w.env, b"do:it"));
    let sig = w.sign(&b, Some(&app), "do:it", 0);

    // Another caller, another action, another key.
    assert!(w.login.try_authorize(&other, &s, &act, &0, &sig).is_err());
    assert!(w.login.try_authorize(&app, &s, &Bytes::from_slice(&w.env, b"do:not"), &0, &sig).is_err());
    let thief = w.sign(&Browser::new(9), Some(&app), "do:it", 0);
    assert!(w.login.try_authorize(&app, &s, &act, &0, &thief).is_err());

    assert_eq!(w.login.authorize(&app, &s, &act, &0, &sig), id);
    // Each signature works once, and numbers cannot be skipped.
    w.refuses(E::WrongSequence as u32, w.login.try_authorize(&app, &s, &act, &0, &sig));
    w.refuses(E::WrongSequence as u32, w.login.try_authorize(&app, &s, &act, &2, &sig));
    assert_eq!(w.login.profile(&id).unwrap().actions, 1);
}

#[test]
fn an_action_needs_a_live_session_and_a_plain_name() {
    let w = World::new();
    let b = Browser::new(1);
    w.sign_in("alice", &b);
    let app = Address::generate(&w.env);
    let bytes = |s: &str| Bytes::from_slice(&w.env, s.as_bytes());
    let none = BytesN::from_array(&w.env, &[0; 64]);
    let s = w.session(&b);
    w.refuses(E::ReservedAction as u32, w.login.try_authorize(&app, &s, &bytes("totient:logout"), &0, &none));
    w.refuses(E::ActionLength as u32, w.login.try_authorize(&app, &s, &bytes(""), &0, &none));
    w.refuses(E::ActionLength as u32, w.login.try_authorize(&app, &s, &bytes(&"x".repeat(513)), &0, &none));
    let stranger = w.session(&Browser::new(9));
    w.refuses(E::UnknownSession as u32, w.login.try_authorize(&app, &stranger, &bytes("x"), &0, &none));
    w.set_time(b.expires);
    w.refuses(E::SessionExpired as u32, w.login.try_authorize(&app, &s, &bytes("x"), &0, &none));
}

#[test]
fn only_the_contract_that_asks_can_be_the_caller() {
    let w = World::new();
    let b = Browser::new(1);
    w.sign_in("alice", &b);
    let app = Address::generate(&w.env);
    let sig = w.sign(&b, Some(&app), "x", 0);
    w.env.set_auths(&[]); // nobody approves anything
    let action = Bytes::from_slice(&w.env, b"x");
    assert!(w.login.try_authorize(&app, &w.session(&b), &action, &0, &sig).is_err());
}

#[test]
fn logout_ends_the_session_for_good() {
    let w = World::new();
    let b = Browser::new(1);
    w.sign_in("alice", &b);
    let s = w.session(&b);
    let forged = w.sign(&Browser::new(9), None, "totient:logout", 0);
    assert!(w.login.try_logout(&s, &0, &forged).is_err());
    w.login.logout(&s, &0, &w.sign(&b, None, "totient:logout", 0));
    assert_eq!(w.login.session(&s), None);
    // The token that opened it stays used.
    let token = w.honest_token("alice", &b);
    w.refuses(E::TokenUsed as u32, w.login.try_login(&token, &s, &b.expires));
}

#[test]
fn a_wallet_link_needs_a_sign_in_made_for_that_wallet() {
    let w = World::new();
    let (x, y) = (Address::generate(&w.env), Address::generate(&w.env));
    let b = Browser::new(1);
    // A normal sign-in token does not link a wallet.
    let token = w.honest_token("alice", &b);
    w.refuses(E::Nonce as u32, w.login.try_link_wallet(&x, &token, &w.session(&b), &b.expires));

    let alice = w.link("alice", &b, &x);
    assert_eq!(w.login.identity_of(&x), Some(alice.clone()));
    // A new wallet replaces the old one, and a wallet has one owner.
    w.link("alice", &Browser::new(2), &y);
    assert_eq!(w.login.identity_of(&x), None);
    let bob = w.link("bob", &Browser::new(3), &y);
    assert_eq!(w.login.identity_of(&y), Some(bob));
    assert_eq!(w.login.link_of(&alice), None);

    w.login.unlink(&y);
    assert_eq!(w.login.identity_of(&y), None);
    w.refuses(E::NotLinked as u32, w.login.try_unlink(&y));
}

#[test]
fn a_wallet_link_expires() {
    let w = World::new();
    let x = Address::generate(&w.env);
    w.link("alice", &Browser::new(1), &x);
    w.set_time(NOW + totient_login::LINK_LIFETIME - 1);
    assert!(w.login.identity_of(&x).is_some());
    w.set_time(NOW + totient_login::LINK_LIFETIME);
    assert!(w.login.identity_of(&x).is_none());
}
