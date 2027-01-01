//! List payouts: every row its own amount, each row and Google account once.
use soroban_sdk::{
    testutils::Address as _,
    token::{StellarAssetClient, TokenClient},
    vec, Address, BytesN, Vec,
};
use totient_factory::{TotientFactory, TotientFactoryClient};
use totient_login::Error as LoginError;
use totient_payout::{Error as E, Slip, TotientPayout, TotientPayoutClient};
use totient_tests::*;

const HOUR: u64 = 3600;
const AMOUNTS: [i128; 3] = [5 * XLM, 12 * XLM + 5, 3 * XLM];
const TOTAL: i128 = 20 * XLM + 5;

struct List {
    w: World,
    payout: TotientPayoutClient<'static>,
    factory: TotientFactoryClient<'static>,
    usdc: TokenClient<'static>,
    sender: Address,
    links: [Browser; 3],
    leaves: [[u8; 32]; 4],
}

fn pair(w: &World, l: [u8; 32], r: [u8; 32]) -> [u8; 32] {
    sha256(&w.env, &[&[1], &l[..], &r[..]].concat())
}

/// Payout 1: three rows with different amounts, open for an hour.
fn list() -> List {
    list_with(TOTAL)
}

fn list_with(total: i128) -> List {
    let w = World::new();
    let code = BytesN::from_array(&w.env, &[0; 32]);
    let factory = w.env.register(TotientFactory, (&w.login.address, code));
    let id = w.env.register(TotientPayout, (&w.login.address, &factory));
    let token = w.env.register_stellar_asset_contract_v2(Address::generate(&w.env)).address();
    let sender = Address::generate(&w.env);
    StellarAssetClient::new(&w.env, &token).mint(&sender, &(5_000 * XLM));
    let links = [Browser::new(101), Browser::new(102), Browser::new(103)];
    let mut leaves = [[0; 32]; 4];
    for i in 0..3 {
        leaves[i] = sha256(&w.env, &[&[0], &links[i].public()[..], &AMOUNTS[i].to_be_bytes()[..]].concat());
    }
    let l = List {
        payout: TotientPayoutClient::new(&w.env, &id),
        factory: TotientFactoryClient::new(&w.env, &factory),
        usdc: TokenClient::new(&w.env, &token),
        sender,
        links,
        leaves,
        w,
    };
    assert_eq!(l.payout.create(&l.sender, &token, &l.w.text("January pay"), &l.root(), &3, &total, &HOUR), 1);
    l
}

impl List {
    fn root(&self) -> BytesN<32> {
        let [a, b, c, d] = self.leaves;
        BytesN::from_array(&self.w.env, &pair(&self.w, pair(&self.w, a, b), pair(&self.w, c, d)))
    }

    /// Row `i`, signed over to `identity`.
    fn slip(&self, i: usize, identity: &BytesN<32>) -> Slip {
        let w = &self.w;
        let [a, b, c, d] = self.leaves;
        let uncle = if i < 2 { pair(w, c, d) } else { pair(w, a, b) };
        let message = fields(&[
            b"totient/payout/slip",
            w.network().as_bytes(),
            address(&self.payout.address).as_bytes(),
            b"1",
            i.to_string().as_bytes(),
            hex::encode(identity.to_array()).as_bytes(),
        ]);
        let proof: Vec<BytesN<32>> =
            vec![&w.env, BytesN::from_array(&w.env, &self.leaves[i ^ 1]), BytesN::from_array(&w.env, &uncle)];
        Slip {
            index: i as u32,
            key: w.session(&self.links[i]),
            amount: AMOUNTS[i],
            proof,
            sig: w.sign_bytes(&self.links[i], &message),
        }
    }

    /// Whether the claim went through, or its error code (0 for a trap).
    fn claim(&self, b: &Browser, slip: &Slip, seq: u64) -> Result<BytesN<32>, u32> {
        let w = &self.w;
        let sig = w.sign(b, Some(&self.payout.address), &format!("payout:claim:1:{}", slip.index), seq);
        match self.payout.try_claim(&1, slip, &w.session(b), &seq, &sig) {
            Ok(r) => Ok(r.unwrap()),
            Err(Ok(e)) if e.is_type(soroban_sdk::xdr::ScErrorType::Contract) => Err(e.get_code()),
            Err(Err(soroban_sdk::InvokeError::Contract(c))) => Err(c),
            Err(_) => Err(0),
        }
    }
}

#[test]
fn each_row_pays_its_own_amount_to_one_google_account() {
    let l = list();
    let w = &l.w;
    w.env.set_auths(&[]);
    let (a, b) = (Browser::new(1), Browser::new(2));
    let (alice, bob) = (w.sign_in("alice", &a), w.sign_in("bob", &b));

    // A link signed over to Alice is no use to Bob.
    assert_eq!(l.claim(&b, &l.slip(1, &alice), 0), Err(0));
    assert_eq!(l.claim(&a, &l.slip(1, &alice), 0), Ok(alice.clone()));
    // The wallet is paid before it exists, at an address only Alice has.
    let wallet = l.factory.wallet_of(&alice);
    assert_eq!(l.usdc.balance(&wallet), AMOUNTS[1]);
    assert_eq!(l.claim(&b, &l.slip(1, &bob), 0), Err(E::AlreadyPaid as u32));
    assert_eq!(l.claim(&a, &l.slip(0, &alice), 1), Err(E::AlreadyClaimed as u32));
    assert_eq!(l.claim(&b, &l.slip(0, &bob), 0), Ok(bob.clone()));

    assert_eq!(l.payout.row_of(&1, &alice), Some(1));
    let bobs = l.factory.wallet_of(&bob);
    assert_eq!(l.payout.wallets(&1, &0), vec![&w.env, Some(bobs), Some(wallet.clone()), None]);
    assert_eq!(l.payout.wallets(&1, &1), vec![&w.env, Some(wallet), None]);
    assert_eq!(l.payout.wallets(&1, &9), vec![&w.env]);
    let p = l.payout.payout(&1).unwrap();
    assert_eq!((p.claimed, p.paid), (2, AMOUNTS[0] + AMOUNTS[1]));
}

#[test]
fn only_rows_of_the_list_are_paid() {
    let l = list();
    let w = &l.w;
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    let good = l.slip(0, &alice);
    let bad = [
        Slip { amount: good.amount + 1, ..good.clone() },
        Slip { amount: -good.amount, ..good.clone() },
        Slip { amount: 0, ..good.clone() },
        Slip { key: w.session(&Browser::new(55)), ..good.clone() },
        Slip { index: 1, ..good.clone() },
        Slip { index: 3, ..good.clone() }, // a padding leaf
        Slip { proof: good.proof.slice(..1), ..good.clone() },
        Slip { proof: vec![&w.env], ..good.clone() },
    ];
    for slip in &bad {
        assert_eq!(l.claim(&a, slip, 0), Err(E::NotListed as u32));
    }
    // A signature for one row does not claim another.
    let sig = w.sign(&a, Some(&l.payout.address), "payout:claim:1:1", 0);
    assert!(l.payout.try_claim(&1, &good, &w.session(&a), &0, &sig).is_err());
    assert_eq!(l.claim(&a, &good, 5), Err(LoginError::WrongSequence as u32));
    assert_eq!(l.usdc.balance(&l.payout.address), TOTAL);
    assert_eq!(l.claim(&a, &good, 0), Ok(alice));
}

#[test]
fn a_payout_never_spends_another_payouts_money() {
    // The list adds up to more than this sender locked.
    let l = list_with(6 * XLM);
    let w = &l.w;
    let root = BytesN::from_array(&w.env, &[7; 32]);
    l.payout.create(&l.sender, &l.usdc.address, &w.text("Other"), &root, &1, &(100 * XLM), &HOUR);
    let (a, b) = (Browser::new(1), Browser::new(2));
    let (alice, bob) = (w.sign_in("alice", &a), w.sign_in("bob", &b));
    assert_eq!(l.claim(&a, &l.slip(0, &alice), 0), Ok(alice));
    assert_eq!(l.claim(&b, &l.slip(1, &bob), 0), Err(E::Overdrawn as u32));
    assert_eq!(l.usdc.balance(&l.payout.address), 101 * XLM);
}

#[test]
fn a_list_can_have_one_row() {
    let l = list();
    let w = &l.w;
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    let root = BytesN::from_array(&w.env, &l.leaves[0]);
    let id = l.payout.create(&l.sender, &l.usdc.address, &w.text("One"), &root, &1, &AMOUNTS[0], &HOUR);
    let message = fields(&[
        b"totient/payout/slip",
        w.network().as_bytes(),
        address(&l.payout.address).as_bytes(),
        id.to_string().as_bytes(),
        b"0",
        hex::encode(alice.to_array()).as_bytes(),
    ]);
    let slip = Slip { proof: vec![&w.env], sig: w.sign_bytes(&l.links[0], &message), ..l.slip(0, &alice) };
    let sig = w.sign(&a, Some(&l.payout.address), &format!("payout:claim:{id}:0"), 0);
    l.payout.claim(&id, &slip, &w.session(&a), &0, &sig);
    assert_eq!(l.usdc.balance(&l.factory.wallet_of(&alice)), AMOUNTS[0]);
}

#[test]
fn the_rest_returns_only_after_the_end_and_once() {
    let l = list();
    let w = &l.w;
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    l.claim(&a, &l.slip(0, &alice), 0).unwrap();
    w.refuses(E::StillOpen as u32, l.payout.try_refund(&1));
    w.set_time(NOW + HOUR);
    assert_eq!(l.claim(&a, &l.slip(1, &alice), 1), Err(E::Ended as u32));
    assert_eq!(l.payout.refund(&1), TOTAL - AMOUNTS[0]);
    assert_eq!(l.usdc.balance(&l.sender), 5_000 * XLM - AMOUNTS[0]);
    w.refuses(E::AlreadyReturned as u32, l.payout.try_refund(&1));
    w.refuses(E::NoSuchPayout as u32, l.payout.try_refund(&2));
}

#[test]
fn a_payout_has_limits() {
    let l = list();
    let w = &l.w;
    let make = |title: &str, people: u32, total: i128, life: u64| {
        l.payout.try_create(&l.sender, &l.usdc.address, &w.text(title), &l.root(), &people, &total, &life)
    };
    w.refuses(E::BadTitle as u32, make("", 1, XLM, HOUR));
    w.refuses(E::BadPeople as u32, make("x", 0, XLM, HOUR));
    w.refuses(E::BadPeople as u32, make("x", 1_001, 100 * XLM, HOUR));
    w.refuses(E::BadAmount as u32, make("x", 2, XLM / 50 - 1, HOUR));
    w.refuses(E::BadAmount as u32, make("x", 1, -XLM, HOUR));
    w.refuses(E::BadAmount as u32, make("x", 1, 1_000 * XLM + 1, HOUR));
    w.refuses(E::BadLife as u32, make("x", 1, XLM, 599));
    w.refuses(E::BadLife as u32, make("x", 1, XLM, 30 * 24 * HOUR + 1));
    assert_eq!(l.payout.count(), 1);
    w.env.set_auths(&[]);
    assert!(make("x", 1, XLM, HOUR).is_err());
}
