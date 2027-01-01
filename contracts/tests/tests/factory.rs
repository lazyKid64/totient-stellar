//! Wallet addresses, and drops in any token.
use soroban_sdk::{
    testutils::Address as _,
    token::{StellarAssetClient, TokenClient},
    Address, BytesN,
};
use totient_factory::{Error as E, TotientFactory, TotientFactoryClient};
use totient_tests::*;

const HOUR: u64 = 3600;

struct Usdc {
    w: World,
    factory: TotientFactoryClient<'static>,
    usdc: TokenClient<'static>,
    sender: Address,
}

/// A wallet made drop 1: two shares of 5 USDC for an hour.
fn usdc() -> Usdc {
    let w = World::new();
    let code = BytesN::from_array(&w.env, &[0; 32]);
    let id = w.env.register(TotientFactory, (&w.login.address, code));
    let factory = TotientFactoryClient::new(&w.env, &id);
    let token = w.env.register_stellar_asset_contract_v2(Address::generate(&w.env)).address();
    let sender = Address::generate(&w.env);
    StellarAssetClient::new(&w.env, &token).mint(&sender, &(5_000 * XLM));
    assert_eq!(factory.create_drop(&sender, &token, &w.text("Meetup"), &(5 * XLM), &2, &HOUR), 1);
    let usdc = TokenClient::new(&w.env, &token);
    Usdc { w, factory, usdc, sender }
}

impl Usdc {
    fn sign(&self, b: &Browser, seq: u64) -> BytesN<64> {
        self.w.sign(b, Some(&self.factory.address), "tokendrop:claim:1", seq)
    }
}

#[test]
fn each_google_account_gets_one_share_in_its_wallet() {
    let u = usdc();
    let w = &u.w;
    w.env.set_auths(&[]);
    let (a, b, c) = (Browser::new(1), Browser::new(2), Browser::new(3));
    let alice = w.sign_in("alice", &a);
    assert_eq!(u.factory.claim_drop(&1, &w.session(&a), &0, &u.sign(&a, 0)), alice);
    // The wallet is paid before it exists, at an address only alice has.
    assert_eq!(u.usdc.balance(&u.factory.wallet_of(&alice)), 5 * XLM);
    w.refuses(E::AlreadyClaimed as u32, u.factory.try_claim_drop(&1, &w.session(&a), &1, &u.sign(&a, 1)));
    let bob = w.sign_in("bob", &b);
    assert_ne!(u.factory.wallet_of(&alice), u.factory.wallet_of(&bob));
    // A signature made for an XLM drop does not claim this one.
    let other = w.sign(&b, Some(&w.drop.address), "drop:claim:1", 0);
    assert!(u.factory.try_claim_drop(&1, &w.session(&b), &0, &other).is_err());
    u.factory.claim_drop(&1, &w.session(&b), &0, &u.sign(&b, 0));
    w.sign_in("carol", &c);
    w.refuses(E::Empty as u32, u.factory.try_claim_drop(&1, &w.session(&c), &0, &u.sign(&c, 0)));
    assert_eq!(u.usdc.balance(&u.factory.address), 0);
}

#[test]
fn unclaimed_shares_return_only_after_the_end_and_once() {
    let u = usdc();
    let w = &u.w;
    let a = Browser::new(1);
    w.sign_in("alice", &a);
    w.refuses(E::StillOpen as u32, u.factory.try_refund_drop(&1));
    w.set_time(NOW + HOUR);
    w.refuses(E::Ended as u32, u.factory.try_claim_drop(&1, &w.session(&a), &0, &u.sign(&a, 0)));
    assert_eq!(u.factory.refund_drop(&1), 10 * XLM);
    assert_eq!(u.usdc.balance(&u.sender), 5_000 * XLM);
    w.refuses(E::AlreadyReturned as u32, u.factory.try_refund_drop(&1));
    w.refuses(E::NoSuchDrop as u32, u.factory.try_refund_drop(&2));
}

#[test]
fn a_drop_has_limits() {
    let u = usdc();
    let w = &u.w;
    let make = |title: &str, share: i128, people: u32, life: u64| {
        u.factory.try_create_drop(&u.sender, &u.usdc.address, &w.text(title), &share, &people, &life)
    };
    w.refuses(E::BadTitle as u32, make("", XLM, 1, HOUR));
    w.refuses(E::BadAmount as u32, make("x", XLM / 100 - 1, 1, HOUR));
    w.refuses(E::BadAmount as u32, make("x", -XLM, 1, HOUR));
    w.refuses(E::BadAmount as u32, make("x", 2 * XLM, 501, HOUR));
    w.refuses(E::BadPeople as u32, make("x", XLM, 0, HOUR));
    w.refuses(E::BadPeople as u32, make("x", XLM, 1_001, HOUR));
    w.refuses(E::BadLife as u32, make("x", XLM, 1, 599));
    w.refuses(E::BadLife as u32, make("x", XLM, 1, 30 * 24 * HOUR + 1));
    assert_eq!(u.factory.drops(), 1);
}
