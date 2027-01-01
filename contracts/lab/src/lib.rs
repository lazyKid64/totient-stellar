//! Totient's Attack Lab. Each attack is a crafted token aimed at one rule.
//! `try_attack` runs it through the login contract's own verifier, the same
//! code `login` uses, and records the answer with its ledger number.
//!
//! The tokens are signed by a lab key that is not in the key registry, so they
//! can never open a session. Attack 0 is an honest token: a control that must
//! pass. Attacks are checked at the moment they were crafted for, so the time
//! rules test the tokens' own timestamps.
#![no_std]

mod attacks;

use attacks::{ATTACKS, LAB_MODULUS, LAB_NOW, LAB_SESSION, LOGIN};
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address, Bytes,
    BytesN, Env, String, Vec,
};
use totient_interface::{network, KEEP_BELOW, KEEP_FOR};

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    NoSuchAttack = 601,
}

/// The login contract's verifier, which nothing else should use.
#[soroban_sdk::contractclient(name = "VerifierClient")]
pub trait Verifier {
    #[allow(clippy::too_many_arguments)]
    fn explain(
        env: Env,
        token: Bytes,
        modulus: BytesN<256>,
        network: Bytes,
        contract: Bytes,
        session: BytesN<32>,
        expires: u64,
        now: u64,
    ) -> u32;
}

/// The last recorded run of an attack. `runs` is 0 if it never ran.
#[contracttype]
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Run {
    /// 0 if the token passed, or the code of the rule that stopped it.
    pub code: u32,
    pub ledger: u32,
    pub runs: u32,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Attack {
    pub id: u32,
    pub name: String,
    pub what: String,
    /// The code the attack must get.
    pub expect: u32,
    pub last: Run,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Report {
    pub runs: u32,
    /// Attacks that got anything but the expected answer. Must stay 0.
    pub surprises: u32,
    pub attacks: Vec<Attack>,
}

#[contracttype]
enum Key {
    Login,
    Runs,
    Surprises,
    Last(u32),
}

#[contractevent]
pub struct AttackRun {
    #[topic]
    pub id: u32,
    pub code: u32,
    pub expected: u32,
}

#[contract]
pub struct TotientLab;

#[contractimpl]
impl TotientLab {
    pub fn __constructor(env: Env, login: Address) {
        env.storage().instance().set(&Key::Login, &login);
    }

    /// Runs an attack against the live verifier and records the answer.
    pub fn try_attack(env: Env, id: u32) -> u32 {
        let code = Self::evaluate(env.clone(), id);
        let expected = ATTACKS[id as usize].expect;
        let store = env.storage().instance();
        let runs = last(&env, id).runs + 1;
        store.set(&Key::Last(id), &Run { code, ledger: env.ledger().sequence(), runs });
        store.set(&Key::Runs, &(counter(&env, &Key::Runs) + 1));
        if code != expected {
            store.set(&Key::Surprises, &(counter(&env, &Key::Surprises) + 1));
        }
        store.extend_ttl(KEEP_BELOW, KEEP_FOR);
        AttackRun { id, code, expected }.publish(&env);
        code
    }

    /// What an attack would get, without recording it.
    pub fn evaluate(env: Env, id: u32) -> u32 {
        let Some(a) = ATTACKS.get(id as usize) else { panic_with_error!(&env, Error::NoSuchAttack) };
        let login: Address = env.storage().instance().get(&Key::Login).unwrap();
        VerifierClient::new(&env, &login).explain(
            &Bytes::from_slice(&env, a.token.as_bytes()),
            &BytesN::from_array(&env, &LAB_MODULUS),
            &network(&env),
            &Bytes::from_slice(&env, LOGIN.as_bytes()),
            &BytesN::from_array(&env, &LAB_SESSION),
            &a.expires,
            &LAB_NOW,
        )
    }

    /// Every attack and its last recorded run.
    pub fn report(env: Env) -> Report {
        let mut attacks = Vec::new(&env);
        for (id, a) in (0..).zip(ATTACKS) {
            attacks.push_back(Attack {
                id,
                name: String::from_str(&env, a.name),
                what: String::from_str(&env, a.what),
                expect: a.expect,
                last: last(&env, id),
            });
        }
        Report { runs: counter(&env, &Key::Runs), surprises: counter(&env, &Key::Surprises), attacks }
    }
}

fn last(env: &Env, id: u32) -> Run {
    env.storage().instance().get(&Key::Last(id)).unwrap_or_default()
}

fn counter(env: &Env, key: &Key) -> u32 {
    env.storage().instance().get(key).unwrap_or(0)
}
