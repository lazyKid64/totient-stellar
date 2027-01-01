use soroban_sdk::testutils::Ledger;
use totient_lab::{TotientLab, TotientLabClient};
use totient_tests::*;

/// Every crafted token gets exactly the answer it was made for, from the same
/// verifier that `login` uses.
#[test]
fn every_attack_is_stopped_by_its_rule() {
    let w = World::without_keys();
    // The lab's tokens name the test network.
    let id = sha256(&w.env, b"Test SDF Network ; September 2015");
    w.env.ledger().set_network_id(id);
    let lab = TotientLabClient::new(&w.env, &w.env.register(TotientLab, (&w.login.address,)));
    // They name one app too, so the verifier needs that client ID.
    let login = w.env.register(
        totient_login::TotientLogin,
        (
            &w.keys.address,
            w.text("1079768263101-6tbil6qsmt6rdd6ojrcof2hmqaod6k8d.apps.googleusercontent.com"),
        ),
    );
    let real = TotientLabClient::new(&w.env, &w.env.register(TotientLab, (&login,)));
    assert_eq!(lab.evaluate(&0), totient_login::Error::Audience as u32);

    let attacks = real.report().attacks;
    assert_eq!(attacks.len(), 16);
    for a in attacks.iter() {
        assert_eq!(real.try_attack(&a.id), a.expect, "{:?}", a.name);
    }
    let after = real.report();
    assert_eq!((after.runs, after.surprises), (16, 0));
    assert!(after.attacks.iter().all(|a| a.last.runs == 1));
    w.refuses(totient_lab::Error::NoSuchAttack as u32, real.try_try_attack(&16));
}
