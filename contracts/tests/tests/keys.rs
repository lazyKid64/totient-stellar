use soroban_sdk::{testutils::Address as _, vec, Address};
use totient_keys::{Error as E, GOVERNANCE_DELAY, LIFETIME};
use totient_tests::*;

const START: u64 = NOW - DELAY;

fn attester(w: &World, i: u32) -> Address {
    w.attesters.get(i).unwrap()
}

#[test]
fn a_key_needs_two_attesters_and_the_delay() {
    let w = World::without_keys();
    let (kid, n) = (w.text(KID), modulus(&w.env, google()));
    w.refuses(E::NotAttester as u32, w.keys.try_propose_key(&w.admin, &kid, &n));
    w.keys.propose_key(&attester(&w, 0), &kid, &n);
    w.refuses(E::AlreadyVoted as u32, w.keys.try_propose_key(&attester(&w, 0), &kid, &n));
    w.refuses(E::UnknownKey as u32, w.keys.try_lookup(&kid));
    w.keys.propose_key(&attester(&w, 1), &kid, &n);
    w.refuses(E::InDelay as u32, w.keys.try_lookup(&kid));
    w.refuses(E::InDelay as u32, w.keys.try_propose_key(&attester(&w, 2), &kid, &n));
    w.set_time(NOW);
    assert_eq!(w.keys.lookup(&kid), n);
    w.set_time(NOW + LIFETIME);
    w.refuses(E::Expired as u32, w.keys.try_lookup(&kid));
}

#[test]
fn a_wrong_modulus_cannot_block_or_replace_the_right_one() {
    let w = World::without_keys();
    let (kid, good, bad) = (w.text(KID), modulus(&w.env, google()), modulus(&w.env, &new_rsa_key()));
    w.keys.propose_key(&attester(&w, 2), &kid, &bad);
    w.keys.propose_key(&attester(&w, 0), &kid, &good);
    w.keys.propose_key(&attester(&w, 1), &kid, &good);
    w.set_time(NOW);
    assert_eq!(w.keys.lookup(&kid), good);
    w.refuses(E::KeyIdInUse as u32, w.keys.try_propose_key(&attester(&w, 0), &kid, &bad));
}

#[test]
fn a_served_key_renews_without_a_new_delay() {
    let w = World::new();
    let (kid, n) = (w.text(KID), modulus(&w.env, google()));
    w.set_time(NOW + LIFETIME - 10);
    w.keys.propose_key(&attester(&w, 1), &kid, &n);
    w.keys.propose_key(&attester(&w, 2), &kid, &n);
    w.set_time(NOW + LIFETIME + 10);
    assert_eq!(w.keys.status(&kid), 0);
    assert_eq!(w.keys.info().keys.get(0).unwrap().renewals, 1);
}

#[test]
fn one_attester_can_veto_once() {
    let w = World::without_keys();
    let (kid, n, why) = (w.text(KID), modulus(&w.env, google()), w.text("not Google's"));
    let approve = || (0..2).for_each(|i| w.keys.propose_key(&attester(&w, i), &kid, &n));
    approve();
    w.keys.veto(&attester(&w, 2), &kid, &why);
    w.refuses(E::Vetoed as u32, w.keys.try_lookup(&kid));
    approve();
    w.refuses(E::AlreadyVoted as u32, w.keys.try_veto(&attester(&w, 2), &kid, &why));
    w.set_time(NOW);
    w.refuses(E::AlreadyActive as u32, w.keys.try_veto(&attester(&w, 1), &kid, &why));
    assert_eq!(w.keys.status(&kid), 0);
}

#[test]
fn a_revoked_key_never_comes_back() {
    let w = World::new();
    let (kid, n) = (w.text(KID), modulus(&w.env, google()));
    w.keys.revoke(&attester(&w, 0), &kid);
    w.refuses(E::AlreadyVoted as u32, w.keys.try_revoke(&attester(&w, 0), &kid));
    assert_eq!(w.keys.status(&kid), 0);
    w.keys.revoke(&attester(&w, 1), &kid);
    w.refuses(E::Revoked as u32, w.keys.try_lookup(&kid));
    w.refuses(E::Revoked as u32, w.keys.try_propose_key(&attester(&w, 2), &kid, &n));

    let b = Browser::new(1);
    let token = w.honest_token("alice", &b);
    assert!(w.login.try_login(&token, &w.session(&b), &b.expires).is_err());
}

#[test]
fn one_pauses_and_two_unpause() {
    let w = World::new();
    let kid = w.text(KID);
    let stranger = Address::generate(&w.env);
    w.refuses(E::NotAttester as u32, w.keys.try_pause(&stranger, &w.text("x")));
    w.keys.pause(&attester(&w, 2), &w.text("checking"));
    w.refuses(E::Paused as u32, w.keys.try_lookup(&kid));
    w.keys.unpause(&attester(&w, 2));
    w.refuses(E::AlreadyVoted as u32, w.keys.try_unpause(&attester(&w, 2)));
    assert!(w.keys.paused());
    w.keys.unpause(&attester(&w, 0));
    assert_eq!(w.keys.status(&kid), 0);
}

#[test]
fn new_attesters_wait_and_old_votes_stop_counting() {
    let w = World::without_keys();
    let (kid, n) = (w.text(KID), modulus(&w.env, google()));
    w.keys.propose_key(&attester(&w, 0), &kid, &n);
    let fresh = Address::generate(&w.env);
    w.keys.propose_attesters(&vec![&w.env, attester(&w, 1), fresh.clone()], &2);
    w.set_time(START + GOVERNANCE_DELAY - 1);
    w.refuses(E::TooEarly as u32, w.keys.try_apply_attesters());
    w.set_time(START + GOVERNANCE_DELAY);
    w.keys.apply_attesters();

    w.refuses(E::NotAttester as u32, w.keys.try_propose_key(&attester(&w, 0), &kid, &n));
    w.keys.propose_key(&attester(&w, 1), &kid, &n);
    w.refuses(E::UnknownKey as u32, w.keys.try_lookup(&kid)); // the removed vote is gone
    w.keys.propose_key(&fresh, &kid, &n);
    w.refuses(E::InDelay as u32, w.keys.try_lookup(&kid));
}

#[test]
fn attesters_can_cancel_what_a_stolen_admin_key_schedules() {
    let w = World::without_keys();
    let thief = Address::generate(&w.env);
    w.keys.transfer_admin(&thief);
    w.keys.cancel_change(&attester(&w, 0));
    // Scheduling again would reset that vote, so it has to wait.
    w.refuses(E::AlreadyScheduled as u32, w.keys.try_transfer_admin(&thief));
    w.refuses(E::AlreadyScheduled as u32, w.keys.try_propose_attesters(&vec![&w.env, thief.clone()], &1));
    w.keys.cancel_change(&attester(&w, 1));
    w.set_time(START + GOVERNANCE_DELAY);
    w.refuses(E::NothingScheduled as u32, w.keys.try_accept_admin());
}

#[test]
fn the_admin_hands_over() {
    let w = World::without_keys();
    let next = Address::generate(&w.env);
    w.keys.transfer_admin(&next);
    w.refuses(E::TooEarly as u32, w.keys.try_accept_admin());
    w.set_time(START + GOVERNANCE_DELAY);
    w.keys.accept_admin();
    assert_eq!(w.keys.info().trust.admin, next);
}

#[test]
fn bad_input_is_refused() {
    let w = World::without_keys();
    let (a, n) = (attester(&w, 0), modulus(&w.env, google()));
    for kid in ["", "a b", "a/b", "<b>", &"x".repeat(129)] {
        w.refuses(E::BadKeyId as u32, w.keys.try_propose_key(&a, &w.text(kid), &n));
    }
    let even = soroban_sdk::BytesN::from_array(&w.env, &[0xfe; 256]);
    w.refuses(E::BadModulus as u32, w.keys.try_propose_key(&a, &w.text(KID), &even));
    for (set, threshold) in [
        (vec![&w.env], 0),
        (vec![&w.env, a.clone()], 2),
        (vec![&w.env, a.clone()], 0),
        (vec![&w.env, a.clone(), a.clone()], 1),
    ] {
        w.refuses(E::BadAttesters as u32, w.keys.try_propose_attesters(&set, &threshold));
    }
}
