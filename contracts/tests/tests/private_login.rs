//! The private login contract against real proofs, made by tools/zk/fixture.mjs
//! for a fixed contract address and a stand-in for Google's key.
use serde_json::Value;
use soroban_sdk::{testutils::Address as _, Address, Bytes, BytesN, Env};
use totient_poll::TotientPollClient;
use totient_private_login::{Error as E, TotientPrivateLogin, TotientPrivateLoginClient};
use totient_tests::*;

struct Private {
    w: World,
    login: TotientPrivateLoginClient<'static>,
    data: Value,
}

/// One sign-in of the fixture.
struct SignIn {
    browser: Browser,
    identity: BytesN<32>,
    session: BytesN<32>,
    expires: u64,
    proof: Bytes,
}

fn bytes(env: &Env, v: &Value) -> Bytes {
    Bytes::from_slice(env, &hex::decode(v.as_str().unwrap()).unwrap())
}

impl Private {
    fn new() -> Self {
        let w = World::new();
        let data: Value = serde_json::from_str(include_str!("../../testdata/private_login.json")).unwrap();
        let modulus: BytesN<256> = bytes(&w.env, &data["modulus"]).try_into().unwrap();
        w.set_time(NOW - DELAY);
        for i in 0..2 {
            w.keys.propose_key(
                &w.attesters.get(i).unwrap(),
                &w.text(data["kid"].as_str().unwrap()),
                &modulus,
            );
        }
        w.set_time(NOW);
        let login = Self::deploy(&w, &data, data["contract"].as_str().unwrap(), None);
        Private { w, login, data }
    }

    fn deploy(w: &World, data: &Value, at: &str, salt: Option<Bytes>) -> TotientPrivateLoginClient<'static> {
        let at = Address::from_str(&w.env, at);
        let salt: BytesN<64> = salt.unwrap_or_else(|| bytes(&w.env, &data["salt_key"])).try_into().unwrap();
        w.env.register_at(&at, TotientPrivateLogin, (&w.keys.address, salt));
        TotientPrivateLoginClient::new(&w.env, &at)
    }

    fn sign_in(&self, who: &str) -> SignIn {
        let d = &self.data[who];
        let browser = Browser::new(d["seed"].as_u64().unwrap() as u8);
        SignIn {
            session: self.w.session(&browser),
            browser,
            identity: bytes(&self.w.env, &d["identity"]).try_into().unwrap(),
            expires: d["expires"].as_u64().unwrap(),
            proof: bytes(&self.w.env, &d["proof"]),
        }
    }

    fn kid(&self) -> soroban_sdk::String {
        self.w.text(self.data["kid"].as_str().unwrap())
    }

    fn open(&self, s: &SignIn) -> BytesN<32> {
        self.login.login(&self.kid(), &s.identity, &s.session, &s.expires, &s.proof)
    }

    fn refuse(&self, error: E, s: &SignIn) {
        let r = self.login.try_login(&self.kid(), &s.identity, &s.session, &s.expires, &s.proof);
        self.w.refuses(error as u32, r);
    }

    fn sign(&self, b: &Browser, caller: &str, action: &str, seq: u64) -> BytesN<64> {
        let message = fields(&[
            b"totient/v2/action",
            self.w.network().as_bytes(),
            address(&self.login.address).as_bytes(),
            caller.as_bytes(),
            action.as_bytes(),
            &seq.to_be_bytes(),
        ]);
        self.w.sign_bytes(b, &message)
    }
}

fn flip(b: &BytesN<32>, i: usize) -> BytesN<32> {
    let mut a = b.to_array();
    a[i] ^= 1;
    BytesN::from_array(b.env(), &a)
}

#[test]
fn a_proof_opens_a_session_and_an_account_keeps_its_identity() {
    let p = Private::new();
    let (alice, again, bob) = (p.sign_in("alice"), p.sign_in("alice_again"), p.sign_in("bob"));
    assert_eq!(p.open(&alice), p.open(&again));
    assert_ne!(p.open(&bob), alice.identity);
    let s = p.login.session(&alice.session).unwrap();
    assert_eq!((s.identity, s.next_seq, s.expires), (alice.identity, 0, NOW + 1800));
    assert_eq!(p.login.logins(), 3);
    assert_eq!(p.login.identity_of(&Address::generate(&p.w.env)), None);
}

/// The contract and bb must agree on what a proof is about, in every byte.
#[test]
fn the_contract_builds_the_provers_public_inputs() {
    let p = Private::new();
    let modulus: BytesN<256> = bytes(&p.w.env, &p.data["modulus"]).try_into().unwrap();
    for who in ["alice", "alice_again", "bob"] {
        let s = p.sign_in(who);
        let inputs = p.login.public_inputs(&modulus, &s.identity, &s.session, &s.expires);
        assert_eq!(inputs, bytes(&p.w.env, &p.data[who]["public_inputs"]));
    }
}

#[test]
fn a_proof_is_only_good_for_its_own_sign_in() {
    let p = Private::new();
    let bob = p.sign_in("bob");
    // Another identity, session key or expiry than the proof is about.
    for i in [0, 15, 16, 31] {
        p.refuse(E::BadProof, &SignIn { session: flip(&bob.session, i), ..p.sign_in("bob") });
    }
    p.refuse(E::BadProof, &SignIn { identity: p.sign_in("alice").identity, ..p.sign_in("bob") });
    p.refuse(E::BadProof, &SignIn { identity: flip(&bob.identity, 31), ..p.sign_in("bob") });
    for expires in [NOW + 1799, NOW + 1801] {
        p.refuse(E::BadProof, &SignIn { expires, ..p.sign_in("bob") });
    }
    // The same identity plus the field's modulus is the same number to the
    // circuit, and must not become a second identity.
    let r = hex::decode("30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001").unwrap();
    let (mut sum, mut carry) = (bob.identity.to_array(), 0u16);
    for i in (0..32).rev() {
        carry += sum[i] as u16 + r[i] as u16;
        sum[i] = carry as u8;
        carry >>= 8;
    }
    p.refuse(E::BadProof, &SignIn { identity: BytesN::from_array(&p.w.env, &sum), ..p.sign_in("bob") });
    assert_eq!(p.login.logins(), 0);
}

#[test]
fn a_damaged_proof_is_refused() {
    let p = Private::new();
    let proof = p.sign_in("alice").proof;
    let len = proof.len();
    let mut bad =
        std::vec![Bytes::new(&p.w.env), proof.slice(..len - 32), Bytes::from_slice(&p.w.env, &[0; 9152])];
    // One changed bit in every 20th number of the proof.
    for at in (31..len).step_by(32 * 20) {
        let mut b = proof.clone();
        b.set(at, proof.get(at).unwrap() ^ 1);
        bad.push(b);
    }
    for proof in bad {
        p.refuse(E::BadProof, &SignIn { proof, ..p.sign_in("alice") });
    }
}

#[test]
fn a_proof_for_another_contract_or_salt_key_is_refused() {
    let p = Private::new();
    let s = p.sign_in("alice");
    let other = address(&Address::generate(&p.w.env));
    let elsewhere = Private::deploy(&p.w, &p.data, &other, None);
    let r = elsewhere.try_login(&p.kid(), &s.identity, &s.session, &s.expires, &s.proof);
    p.w.refuses(E::BadProof as u32, r);

    let salt = Bytes::from_slice(&p.w.env, &[1; 64]);
    Private::deploy(&p.w, &p.data, p.data["contract"].as_str().unwrap(), Some(salt));
    p.refuse(E::BadProof, &s);
}

#[test]
fn the_google_key_must_be_the_right_one_and_active() {
    let p = Private::new();
    let s = p.sign_in("alice");
    let login = |kid: &str| p.login.try_login(&p.w.text(kid), &s.identity, &s.session, &s.expires, &s.proof);
    assert!(login("no-such-key").is_err());
    p.w.refuses(E::BadProof as u32, login(KID)); // active, but not the key that signed
    for i in 0..2 {
        p.w.keys.revoke(&p.w.attesters.get(i).unwrap(), &p.kid());
    }
    assert!(login(p.data["kid"].as_str().unwrap()).is_err());
    assert_eq!(p.login.logins(), 0);
}

#[test]
fn a_pause_stops_private_logins_too() {
    let p = Private::new();
    p.w.keys.pause(&p.w.admin, &p.w.text("test"));
    let s = p.sign_in("alice");
    assert!(p.login.try_login(&p.kid(), &s.identity, &s.session, &s.expires, &s.proof).is_err());
}

#[test]
fn a_session_must_end_within_the_hour() {
    let p = Private::new();
    for now in [NOW + 1800, NOW + 9999, NOW - 1801] {
        p.w.set_time(now);
        p.refuse(E::SessionWindow, &p.sign_in("alice"));
    }
}

#[test]
fn a_token_signs_in_once_even_after_a_logout() {
    let p = Private::new();
    let s = p.sign_in("alice");
    p.open(&s);
    p.refuse(E::SessionInUse, &s);
    assert!(p.login.try_logout(&s.session, &0, &p.sign(&Browser::new(9), "", "totient:logout", 0)).is_err());
    p.login.logout(&s.session, &0, &p.sign(&s.browser, "", "totient:logout", 0));
    assert_eq!(p.login.session(&s.session), None);
    p.refuse(E::SessionInUse, &s);
}

#[test]
fn an_action_needs_the_right_key_caller_and_number() {
    let p = Private::new();
    let s = p.sign_in("alice");
    p.open(&s);
    let (app, other) = (Address::generate(&p.w.env), Address::generate(&p.w.env));
    let act = |a: &str| Bytes::from_slice(&p.w.env, a.as_bytes());
    let sig = p.sign(&s.browser, &address(&app), "do:it", 0);
    let thief = p.sign(&Browser::new(9), &address(&app), "do:it", 0);
    let none = BytesN::from_array(&p.w.env, &[0; 64]);
    let call = |app: &Address, a: &str, seq: u64, sig: &BytesN<64>| {
        p.login.try_authorize(app, &s.session, &act(a), &seq, sig)
    };
    assert!(call(&other, "do:it", 0, &sig).is_err());
    assert!(call(&app, "do:not", 0, &sig).is_err());
    assert!(call(&app, "do:it", 0, &thief).is_err());
    p.w.refuses(E::ReservedAction as u32, call(&app, "totient:logout", 0, &none));
    p.w.refuses(E::ActionLength as u32, call(&app, "", 0, &none));
    p.w.refuses(E::ActionLength as u32, call(&app, &"x".repeat(513), 0, &none));
    // A signature for the public login contract does not work here.
    assert!(call(&app, "do:it", 0, &p.w.sign(&s.browser, Some(&app), "do:it", 0)).is_err());

    assert_eq!(p.login.authorize(&app, &s.session, &act("do:it"), &0, &sig), s.identity);
    p.w.refuses(E::WrongSequence as u32, call(&app, "do:it", 0, &sig));
    p.w.refuses(E::WrongSequence as u32, call(&app, "do:it", 2, &sig));
    p.w.set_time(s.expires);
    p.w.refuses(E::SessionExpired as u32, call(&app, "do:it", 1, &sig));
    let stranger = p.w.session(&Browser::new(9));
    p.w.refuses(E::UnknownSession as u32, p.login.try_authorize(&app, &stranger, &act("x"), &0, &none));
}

#[test]
fn only_the_contract_that_asks_can_be_the_caller() {
    let p = Private::new();
    let s = p.sign_in("alice");
    p.open(&s);
    let app = Address::generate(&p.w.env);
    let sig = p.sign(&s.browser, &address(&app), "x", 0);
    p.w.env.set_auths(&[]); // nobody approves anything
    let action = Bytes::from_slice(&p.w.env, b"x");
    assert!(p.login.try_authorize(&app, &s.session, &action, &0, &sig).is_err());
}

/// The poll contract is the one that uses the public login, unchanged.
#[test]
fn an_app_works_with_private_sign_in_as_it_is() {
    let p = Private::new();
    let env = &p.w.env;
    let poll = env.register(totient_poll::TotientPoll, (&p.login.address, &p.w.admin));
    let poll = TotientPollClient::new(env, &poll);
    let options = soroban_sdk::vec![env, p.w.text("yes"), p.w.text("no")];
    poll.create(&p.w.text("Private?"), &options, &3600);

    let (alice, again) = (p.sign_in("alice"), p.sign_in("alice_again"));
    p.open(&alice);
    p.open(&again);
    let sig = |s: &SignIn| p.sign(&s.browser, &address(&poll.address), "vote:1:0", 0);
    assert_eq!(poll.vote(&1, &0, &alice.session, &0, &sig(&alice)), alice.identity);
    // The same Google account from another browser.
    let twice = poll.try_vote(&1, &0, &again.session, &0, &sig(&again));
    p.w.refuses(totient_poll::Error::AlreadyVoted as u32, twice);
    let wallet = poll.try_vote_with_wallet(&Address::generate(env), &1, &0);
    p.w.refuses(totient_poll::Error::NotLinked as u32, wallet);
}
