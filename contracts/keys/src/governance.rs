//! Changes to who decides (rule 20). Each waits 48 hours in public, and the
//! attesters can cancel it, so a stolen admin key cannot quietly replace them.
use crate::{
    add_vote, count_current, event, require_attester, set_instance, trust, Error, Key, TotientKeys,
    TotientKeysArgs, TotientKeysClient, Trust, GOVERNANCE_DELAY, MAX_ATTESTERS,
};
use soroban_sdk::{contractimpl, contracttype, panic_with_error, Address, Env, Vec};

#[contracttype]
#[derive(Clone)]
pub struct PendingAttesters {
    pub attesters: Vec<Address>,
    pub threshold: u32,
    pub eta: u64,
}

#[contracttype]
#[derive(Clone)]
pub struct PendingAdmin {
    pub admin: Address,
    pub eta: u64,
}

#[contractimpl]
impl TotientKeys {
    /// Schedules a new set of attesters and threshold. Admin only. Only one
    /// change can wait at a time, so the admin cannot reset the attesters'
    /// votes to cancel by scheduling another.
    pub fn propose_attesters(env: Env, attesters: Vec<Address>, threshold: u32) {
        let eta = schedule(&env);
        check_set(&env, &attesters, threshold);
        event::AttestersScheduled { attesters: attesters.clone(), threshold, eta }.publish(&env);
        let pending = PendingAttesters { attesters, threshold, eta };
        set_instance(&env, &Key::PendingAttesters, &pending);
    }

    /// Puts a scheduled set in force once its delay passed. Anyone can call it.
    /// Votes always count against the set in force, so removed attesters lose
    /// their weight at once.
    pub fn apply_attesters(env: Env) {
        let Some(p) = env.storage().instance().get::<_, PendingAttesters>(&Key::PendingAttesters) else {
            panic_with_error!(&env, Error::NothingScheduled)
        };
        require_due(&env, p.eta);
        event::AttestersChanged { attesters: p.attesters.clone(), threshold: p.threshold }.publish(&env);
        let next = Trust { attesters: p.attesters, threshold: p.threshold, ..trust(&env) };
        set_instance(&env, &Key::Trust, &next);
        clear_scheduled(&env);
    }

    /// Schedules a hand-over of the admin role. Admin only. The new admin must
    /// then call `accept_admin`.
    pub fn transfer_admin(env: Env, to: Address) {
        let eta = schedule(&env);
        event::AdminScheduled { to: to.clone(), eta }.publish(&env);
        set_instance(&env, &Key::PendingAdmin, &PendingAdmin { admin: to, eta });
    }

    /// Completes a hand-over. Takes the new admin's approval.
    pub fn accept_admin(env: Env) {
        let Some(p) = env.storage().instance().get::<_, PendingAdmin>(&Key::PendingAdmin) else {
            panic_with_error!(&env, Error::NothingScheduled)
        };
        p.admin.require_auth();
        require_due(&env, p.eta);
        let old = trust(&env);
        event::AdminChanged { from: old.admin.clone(), to: p.admin.clone() }.publish(&env);
        set_instance(&env, &Key::Trust, &Trust { admin: p.admin, ..old });
        clear_scheduled(&env);
    }

    /// Drops the scheduled change. The admin can do it alone; otherwise it
    /// takes the threshold of attesters, so one of them cannot block its own
    /// removal.
    pub fn cancel_change(env: Env, caller: Address) {
        if !is_scheduled(&env) {
            panic_with_error!(&env, Error::NothingScheduled);
        }
        let store = env.storage().instance();
        let (votes, cancelled) = if caller == trust(&env).admin {
            caller.require_auth();
            (0, true)
        } else {
            let trust = require_attester(&env, &caller);
            let mut votes = store.get(&Key::CancelVotes).unwrap_or(Vec::new(&env));
            add_vote(&env, &mut votes, &caller);
            set_instance(&env, &Key::CancelVotes, &votes);
            let count = count_current(&trust, &votes);
            (count, count >= trust.threshold)
        };
        if cancelled {
            clear_scheduled(&env);
        }
        event::CancelVote { by: caller, votes, cancelled }.publish(&env);
    }
}

pub fn check_set(env: &Env, attesters: &Vec<Address>, threshold: u32) {
    let n = attesters.len();
    let distinct = attesters.iter().enumerate().all(|(i, a)| attesters.first_index_of(a) == Some(i as u32));
    if !(1..=MAX_ATTESTERS).contains(&n) || !(1..=n).contains(&threshold) || !distinct {
        panic_with_error!(env, Error::BadAttesters);
    }
}

/// Checks that the admin may schedule a change now, and returns when it is due.
fn schedule(env: &Env) -> u64 {
    trust(env).admin.require_auth();
    if is_scheduled(env) {
        panic_with_error!(env, Error::AlreadyScheduled);
    }
    env.ledger().timestamp() + GOVERNANCE_DELAY
}

fn is_scheduled(env: &Env) -> bool {
    let store = env.storage().instance();
    store.has(&Key::PendingAttesters) || store.has(&Key::PendingAdmin)
}

fn clear_scheduled(env: &Env) {
    for key in [Key::PendingAttesters, Key::PendingAdmin, Key::CancelVotes] {
        env.storage().instance().remove(&key);
    }
}

fn require_due(env: &Env, eta: u64) {
    if env.ledger().timestamp() < eta {
        panic_with_error!(env, Error::TooEarly);
    }
}
