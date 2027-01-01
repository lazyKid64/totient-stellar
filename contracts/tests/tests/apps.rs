//! The poll, the guestbook and the company votes.
use soroban_sdk::{testutils::Address as _, vec, Address, BytesN, Vec};
use totient_login::Error as LoginError;
use totient_org::{Error as OrgError, Invite, Request};
use totient_poll::Error as PollError;
use totient_tests::*;

fn open_poll(w: &World) -> u32 {
    w.poll.create(&w.text("Best fruit?"), &vec![&w.env, w.text("Fig"), w.text("Plum")], &3600)
}

#[test]
fn a_google_account_votes_once() {
    let w = World::new();
    let id = open_poll(&w);
    let (a, a2, b) = (Browser::new(1), Browser::new(2), Browser::new(3));
    let alice = w.sign_in("alice", &a);
    w.sign_in("alice", &a2);
    w.sign_in("bob", &b);
    let vote = |who: &Browser, option: u32, seq: u64| {
        let sig = w.sign(who, Some(&w.poll.address), &format!("vote:{id}:{option}"), seq);
        w.poll.try_vote(&id, &option, &w.session(who), &seq, &sig)
    };
    assert_eq!(vote(&a, 1, 0), Ok(Ok(alice.clone())));
    // A second browser is still the same account.
    w.refuses(PollError::AlreadyVoted as u32, vote(&a2, 0, 0));
    vote(&b, 1, 0).unwrap().unwrap();
    assert_eq!(w.poll.poll(&id).counts, vec![&w.env, 0, 2]);
    assert_eq!(w.poll.vote_of(&id, &alice), Some(1));
}

#[test]
fn a_linked_wallet_is_the_same_voter() {
    let w = World::new();
    let id = open_poll(&w);
    let wallet = Address::generate(&w.env);
    w.refuses(PollError::NotLinked as u32, w.poll.try_vote_with_wallet(&wallet, &id, &0));
    w.link("alice", &Browser::new(1), &wallet);
    w.poll.vote_with_wallet(&wallet, &id, &0);
    let b = Browser::new(2);
    w.sign_in("alice", &b);
    let sig = w.sign(&b, Some(&w.poll.address), &format!("vote:{id}:1"), 0);
    w.refuses(PollError::AlreadyVoted as u32, w.poll.try_vote(&id, &1, &w.session(&b), &0, &sig));
}

#[test]
fn a_vote_cannot_be_changed_in_flight() {
    let w = World::new();
    let id = open_poll(&w);
    let b = Browser::new(1);
    w.sign_in("alice", &b);
    let sig = w.sign(&b, Some(&w.poll.address), &format!("vote:{id}:0"), 0);
    assert!(w.poll.try_vote(&id, &1, &w.session(&b), &0, &sig).is_err());
    assert_eq!(w.poll.poll(&id).counts, vec![&w.env, 0, 0]);
}

#[test]
fn polls_close_and_check_their_input() {
    let w = World::new();
    let id = open_poll(&w);
    let none = BytesN::from_array(&w.env, &[0; 64]);
    let s = w.session(&Browser::new(1));
    w.refuses(PollError::NoSuchPoll as u32, w.poll.try_vote(&9, &0, &s, &0, &none));
    w.refuses(PollError::NoSuchOption as u32, w.poll.try_vote(&id, &2, &s, &0, &none));
    w.set_time(NOW + 3600);
    w.refuses(PollError::Closed as u32, w.poll.try_vote(&id, &0, &s, &0, &none));

    let two = vec![&w.env, w.text("a"), w.text("b")];
    w.refuses(PollError::BadText as u32, w.poll.try_create(&w.text("a\u{202e}b"), &two, &3600));
    w.refuses(
        PollError::BadOptions as u32,
        w.poll.try_create(&w.text("q"), &vec![&w.env, w.text("a")], &3600),
    );
    w.refuses(PollError::BadDuration as u32, w.poll.try_create(&w.text("q"), &two, &59));
}

#[test]
fn the_poll_admin_hands_over() {
    let w = World::new();
    let next = Address::generate(&w.env);
    w.refuses(PollError::NoHandOver as u32, w.poll.try_accept_admin());
    w.poll.transfer_admin(&next);
    assert_eq!(w.poll.admin(), w.admin);
    w.poll.accept_admin();
    assert_eq!(w.poll.admin(), next);
}

#[test]
fn the_guestbook_keeps_one_entry_per_account() {
    let w = World::new();
    let b = Browser::new(1);
    let alice = w.sign_in("alice", &b);
    let sign = |m: &str, seq: u64| {
        let sig = w.sign(&b, Some(&w.guestbook.address), &format!("guestbook:{m}"), seq);
        w.guestbook.try_sign(&w.text(m), &w.session(&b), &seq, &sig)
    };
    sign("hello", 0).unwrap().unwrap();
    sign("héllo ✓", 1).unwrap().unwrap();
    let wallet = Address::generate(&w.env);
    w.link("bob", &Browser::new(2), &wallet);
    w.guestbook.sign_with_wallet(&wallet, &w.text("from a wallet"));
    assert_eq!(w.guestbook.count(), 2);
    assert_eq!(w.guestbook.entry(&alice).unwrap().message, w.text("héllo ✓"));
    let list = w.guestbook.list(&0);
    assert_eq!(list.get(0).unwrap().message, w.text("from a wallet"));
    assert_eq!(list.len(), 2);
    assert_eq!(w.guestbook.list(&1).len(), 1);
    assert_eq!(w.guestbook.list(&2).len(), 0);
    for bad in ["", " padded", "two\nlines", "zero\u{200b}width", &"x".repeat(141)] {
        w.refuses(totient_guestbook::Error::BadMessage as u32, sign(bad, 2));
    }
}

#[test]
fn a_signature_for_one_app_does_not_work_in_another() {
    let w = World::new();
    let b = Browser::new(1);
    w.sign_in("alice", &b);
    let sig = w.sign(&b, Some(&w.poll.address), "guestbook:hi", 0);
    assert!(w.guestbook.try_sign(&w.text("hi"), &w.session(&b), &0, &sig).is_err());
}

/// A company vote with three invites, whose tree has four leaves.
struct Company {
    invites: [Browser; 3],
    leaves: [[u8; 32]; 4],
}

impl Company {
    fn new(w: &World) -> Self {
        let invites = [Browser::new(101), Browser::new(102), Browser::new(103)];
        let mut leaves = [[0; 32]; 4];
        for (leaf, i) in leaves.iter_mut().zip(&invites) {
            *leaf = sha256(&w.env, &[&[0], &i.public()[..]].concat());
        }
        Company { invites, leaves }
    }

    fn pair(w: &World, l: [u8; 32], r: [u8; 32]) -> [u8; 32] {
        sha256(&w.env, &[&[1], &l[..], &r[..]].concat())
    }

    fn request(&self, w: &World) -> Request {
        let [a, b, c, d] = self.leaves;
        let root = Self::pair(w, Self::pair(w, a, b), Self::pair(w, c, d));
        Request {
            org: w.text("Acme"),
            question: w.text("Move office?"),
            options: vec![&w.env, w.text("Yes"), w.text("No")],
            root: BytesN::from_array(&w.env, &root),
            invites: 3,
            duration: 3600,
        }
    }

    fn open(&self, w: &World, b: &Browser) -> u32 {
        let r = self.request(w);
        let f = fields(&[
            b"Acme",
            b"Move office?",
            b"2",
            b"Yes",
            b"No",
            hex::encode(r.root.to_array()).as_bytes(),
            b"3",
            b"3600",
        ]);
        let action = format!("org:create:{}", hex::encode(sha256(&w.env, &f)));
        let sig = w.sign(b, Some(&w.org.address), &action, 0);
        w.org.create(&r, &w.session(b), &0, &sig)
    }

    /// Invite `i`, signed over to `identity`.
    fn invite(&self, w: &World, ballot: u32, i: usize, identity: &BytesN<32>) -> Invite {
        let [a, b, c, d] = self.leaves;
        let uncle = if i < 2 { Self::pair(w, c, d) } else { Self::pair(w, a, b) };
        let message = fields(&[
            b"totient/org/invite",
            w.network().as_bytes(),
            address(&w.org.address).as_bytes(),
            ballot.to_string().as_bytes(),
            i.to_string().as_bytes(),
            hex::encode(identity.to_array()).as_bytes(),
        ]);
        let proof: Vec<BytesN<32>> =
            vec![&w.env, BytesN::from_array(&w.env, &self.leaves[i ^ 1]), BytesN::from_array(&w.env, &uncle)];
        Invite {
            index: i as u32,
            key: w.session(&self.invites[i]),
            proof,
            sig: w.sign_bytes(&self.invites[i], &message),
        }
    }
}

#[test]
fn company_votes_take_one_invite_and_one_account_each() {
    let w = World::new();
    let c = Company::new(&w);
    let (a, b) = (Browser::new(1), Browser::new(2));
    let (alice, bob) = (w.sign_in("alice", &a), w.sign_in("bob", &b));
    let id = c.open(&w, &a);
    assert_eq!(w.org.ballot(&id).creator, alice);

    let vote = |who: &Browser, option: u32, invite: &Invite, seq: u64| {
        let sig = w.sign(who, Some(&w.org.address), &format!("org:vote:{id}:{option}:{}", invite.index), seq);
        w.org.try_vote(&id, &option, invite, &w.session(who), &seq, &sig)
    };
    // An invite signed over to Alice is no use to Bob.
    let for_alice = c.invite(&w, id, 2, &alice);
    assert!(vote(&b, 0, &for_alice, 0).is_err());
    vote(&a, 0, &for_alice, 1).unwrap().unwrap();
    w.refuses(OrgError::InviteUsed as u32, vote(&b, 0, &c.invite(&w, id, 2, &bob), 0));
    w.refuses(OrgError::AlreadyVoted as u32, vote(&a, 1, &c.invite(&w, id, 0, &alice), 2));
    vote(&b, 1, &c.invite(&w, id, 1, &bob), 0).unwrap().unwrap();
    assert_eq!(w.org.ballot(&id).counts, vec![&w.env, 1, 1]);
    assert!(w.org.invite_used(&id, &2) && !w.org.invite_used(&id, &0));
}

#[test]
fn company_votes_refuse_outsiders() {
    let w = World::new();
    let c = Company::new(&w);
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    let id = c.open(&w, &a);
    let none = BytesN::from_array(&w.env, &[0; 64]);
    let good = c.invite(&w, id, 0, &alice);
    let bad = [
        Invite { key: w.session(&Browser::new(55)), ..good.clone() },
        Invite { index: 1, ..good.clone() },
        Invite { index: 3, ..good.clone() }, // a padding leaf
        Invite { proof: good.proof.slice(..1), ..good.clone() },
        Invite { proof: vec![&w.env], ..good.clone() },
    ];
    for invite in &bad {
        let r = w.org.try_vote(&id, &0, invite, &w.session(&a), &1, &none);
        w.refuses(OrgError::NotInvited as u32, r);
    }
    w.set_time(NOW + 1700);
    w.refuses(
        LoginError::WrongSequence as u32,
        w.login.try_authorize(
            &w.org.address,
            &w.session(&a),
            &soroban_sdk::Bytes::from_slice(&w.env, b"x"),
            &0,
            &none,
        ),
    );
    w.set_time(NOW + 3600);
    w.refuses(OrgError::Closed as u32, w.org.try_vote(&id, &0, &good, &w.session(&a), &1, &none));
}
