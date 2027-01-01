//! Totient's registry of Google's RS256 signing keys (rules 5, 19 and 20). A
//! contract cannot fetch Google's key set, so attesters post each key. A key is
//! usable only when:
//!
//! - a threshold of the CURRENT attesters posted the same modulus for its id,
//! - a public delay has passed since then, in which any attester can veto it,
//! - the (id, modulus) pair was never revoked, which is permanent,
//! - it is less than 30 days past activation (the threshold can renew a key
//!   that already served, without a new delay), and
//! - nobody has paused the registry.
//!
//! Changes to the attesters or the admin wait 48 hours in public, and a new
//! admin must accept. Every change publishes an event.
#![no_std]

mod error;
mod event;
mod governance;

pub use error::Error;

use soroban_sdk::{
    contract, contractimpl, contracttype, panic_with_error, Address, BytesN, Env, String, Vec,
};
use totient_interface::{is_plain_text, KEEP_BELOW, KEEP_FOR};

/// How long a key stays usable after activation, in seconds.
pub const LIFETIME: u64 = 30 * 24 * 60 * 60;
/// How long a governance change waits, in seconds.
pub const GOVERNANCE_DELAY: u64 = 48 * 60 * 60;
pub const MAX_ATTESTERS: u32 = 9;
const MAX_KID_LEN: u32 = 128;
const MAX_REASON_LEN: u32 = 200;
/// Key ids remembered for `info`. Google publishes two or three at a time.
const MAX_LISTED: u32 = 20;

/// Who decides, and how.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Trust {
    pub admin: Address,
    pub attesters: Vec<Address>,
    pub threshold: u32,
    /// Seconds between a key's approval and its use. Fixed at deployment.
    pub delay: u64,
}

/// A Google signing key that reached the threshold.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GoogleKey {
    pub kid: String,
    pub modulus: BytesN<256>,
    pub approvals: Vec<Address>,
    pub active_from: u64,
    pub expires: u64,
    pub renewals: u32,
    pub vetoed: bool,
    pub revoke_votes: Vec<Address>,
    pub revoked: bool,
}

/// One row of `info`.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct KeyInfo {
    pub kid: String,
    /// 0 if usable, or the code of the error `lookup` gives.
    pub status: u32,
    pub approvals: u32,
    pub renewals: u32,
    pub active_from: u64,
    pub expires: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Info {
    pub trust: Trust,
    pub paused: bool,
    pub lifetime: u64,
    pub governance_delay: u64,
    pub now: u64,
    pub keys: Vec<KeyInfo>,
}

#[contracttype]
enum Key {
    Trust,
    /// Ids of the keys that reached the threshold, newest last.
    Listed,
    /// Present while the registry is paused: the votes to lift the pause.
    Paused,
    PendingAttesters,
    PendingAdmin,
    CancelVotes,
    /// Key id -> GoogleKey.
    Google(String),
    /// (id, modulus hash) -> who approved it, before the threshold. Several can
    /// be open for one id, so a wrong modulus cannot block the right one.
    Proposal(String, BytesN<32>),
    /// (id, modulus hash), forever.
    Revoked(String, BytesN<32>),
    /// (id, modulus hash) -> who already vetoed it.
    Vetoers(String, BytesN<32>),
}

#[contract]
pub struct TotientKeys;

#[contractimpl]
impl TotientKeys {
    /// `delay` is the public delay in seconds before an approved key works.
    pub fn __constructor(env: Env, admin: Address, attesters: Vec<Address>, threshold: u32, delay: u64) {
        governance::check_set(&env, &attesters, threshold);
        set_instance(&env, &Key::Trust, &Trust { admin, attesters, threshold, delay });
    }

    /// The modulus of a usable key (rule 5).
    pub fn lookup(env: Env, kid: String) -> Result<BytesN<256>, Error> {
        if Self::paused(env.clone()) {
            return Err(Error::Paused);
        }
        let k = google_key(&env, &kid).ok_or(Error::UnknownKey)?;
        let now = env.ledger().timestamp();
        if k.revoked {
            Err(Error::Revoked)
        } else if k.vetoed {
            Err(Error::Vetoed)
        } else if now < k.active_from {
            Err(Error::InDelay)
        } else if now >= k.expires {
            Err(Error::Expired)
        } else {
            Ok(k.modulus)
        }
    }

    /// 0 for a usable key, or the code of the error `lookup` gives.
    pub fn status(env: Env, kid: String) -> u32 {
        Self::lookup(env, kid).map_or_else(|e| e as u32, |_| 0)
    }

    pub fn paused(env: Env) -> bool {
        env.storage().instance().has(&Key::Paused)
    }

    /// The trust settings and every listed key.
    pub fn info(env: Env) -> Info {
        let mut keys = Vec::new(&env);
        for k in listed(&env).iter().filter_map(|kid| google_key(&env, &kid)) {
            keys.push_back(KeyInfo {
                status: Self::status(env.clone(), k.kid.clone()),
                approvals: k.approvals.len(),
                renewals: k.renewals,
                active_from: k.active_from,
                expires: k.expires,
                kid: k.kid,
            });
        }
        Info {
            trust: trust(&env),
            paused: Self::paused(env.clone()),
            lifetime: LIFETIME,
            governance_delay: GOVERNANCE_DELAY,
            now: env.ledger().timestamp(),
            keys,
        }
    }

    /// Posts or approves Google's key `kid`, from
    /// <https://www.googleapis.com/oauth2/v3/certs>. When the threshold of
    /// current attesters posted the same modulus, the key enters its public
    /// delay, or has its 30 days renewed if it already served.
    pub fn propose_key(env: Env, attester: Address, kid: String, modulus: BytesN<256>) {
        let trust = require_attester(&env, &attester);
        check_kid(&env, &kid);
        if rs256::check_modulus(&modulus.to_array()).is_err() {
            panic_with_error!(&env, Error::BadModulus);
        }
        let hash = env.crypto().sha256(modulus.as_ref()).to_bytes();
        if env.storage().persistent().has(&Key::Revoked(kid.clone(), hash.clone())) {
            panic_with_error!(&env, Error::Revoked);
        }
        let now = env.ledger().timestamp();
        let current = google_key(&env, &kid).filter(|k| !k.revoked && !k.vetoed);
        if matches!(&current, Some(k) if k.modulus == modulus && now < k.active_from) {
            panic_with_error!(&env, Error::InDelay);
        }

        let id = Key::Proposal(kid.clone(), hash.clone());
        let mut approvals: Vec<Address> = env.storage().persistent().get(&id).unwrap_or(Vec::new(&env));
        add_vote(&env, &mut approvals, &attester);
        let count = count_current(&trust, &approvals);
        event::KeyApproved {
            kid: kid.clone(),
            attester,
            modulus_hash: hash.clone(),
            approvals: count,
            threshold: trust.threshold,
        }
        .publish(&env);
        if count < trust.threshold {
            return set_persistent(&env, &id, &approvals);
        }
        env.storage().persistent().remove(&id);

        let key = match current {
            Some(k) if k.modulus == modulus => GoogleKey {
                expires: now + LIFETIME,
                renewals: k.renewals + 1,
                approvals,
                revoke_votes: Vec::new(&env),
                ..k
            },
            // A different modulus under a live id is not a rotation: revoke first.
            Some(k) if now < k.expires => panic_with_error!(&env, Error::KeyIdInUse),
            _ => GoogleKey {
                kid: kid.clone(),
                modulus,
                approvals,
                active_from: now + trust.delay,
                expires: now + trust.delay + LIFETIME,
                renewals: 0,
                vetoed: false,
                revoke_votes: Vec::new(&env),
                revoked: false,
            },
        };
        list(&env, &kid);
        event::KeyAccepted {
            kid: kid.clone(),
            modulus_hash: hash,
            active_from: key.active_from,
            expires: key.expires,
        }
        .publish(&env);
        set_persistent(&env, &Key::Google(kid), &key);
    }

    /// Blocks a key during its public delay. One attester is enough, once per
    /// (id, modulus): if the threshold proposes it again, the same attester
    /// cannot veto it again.
    pub fn veto(env: Env, attester: Address, kid: String, reason: String) {
        require_attester(&env, &attester);
        check_reason(&env, &reason);
        let mut k = live_key(&env, &kid);
        if env.ledger().timestamp() >= k.active_from {
            panic_with_error!(&env, Error::AlreadyActive);
        }
        let id = Key::Vetoers(kid.clone(), env.crypto().sha256(k.modulus.as_ref()).to_bytes());
        let mut vetoers: Vec<Address> = env.storage().persistent().get(&id).unwrap_or(Vec::new(&env));
        add_vote(&env, &mut vetoers, &attester);
        set_persistent(&env, &id, &vetoers);
        k.vetoed = true;
        set_persistent(&env, &Key::Google(kid.clone()), &k);
        event::KeyVetoed { kid, attester, reason }.publish(&env);
    }

    /// Votes to disable a key for good. At the threshold, the same id and
    /// modulus can never be approved again.
    pub fn revoke(env: Env, attester: Address, kid: String) {
        let trust = require_attester(&env, &attester);
        let mut k = live_key(&env, &kid);
        add_vote(&env, &mut k.revoke_votes, &attester);
        let votes = count_current(&trust, &k.revoke_votes);
        if votes >= trust.threshold {
            k.revoked = true;
            let hash = env.crypto().sha256(k.modulus.as_ref()).to_bytes();
            set_persistent(&env, &Key::Revoked(kid.clone(), hash), &());
        }
        set_persistent(&env, &Key::Google(kid.clone()), &k);
        event::KeyRevokeVote { kid, attester, votes, revoked: k.revoked }.publish(&env);
    }

    /// The emergency brake: any one attester, or the admin, stops every lookup
    /// at once, so no new sign-in succeeds.
    pub fn pause(env: Env, caller: Address, reason: String) {
        caller.require_auth();
        let trust = trust(&env);
        if caller != trust.admin && !trust.attesters.contains(&caller) {
            panic_with_error!(&env, Error::NotAttester);
        }
        check_reason(&env, &reason);
        if Self::paused(env.clone()) {
            panic_with_error!(&env, Error::Paused);
        }
        set_instance(&env, &Key::Paused, &Vec::<Address>::new(&env));
        event::Paused { by: caller, reason }.publish(&env);
    }

    /// Votes to lift the pause, which takes the threshold.
    pub fn unpause(env: Env, attester: Address) {
        let trust = require_attester(&env, &attester);
        let Some(mut votes) = env.storage().instance().get::<_, Vec<Address>>(&Key::Paused) else {
            panic_with_error!(&env, Error::NotPaused)
        };
        add_vote(&env, &mut votes, &attester);
        let count = count_current(&trust, &votes);
        let lifted = count >= trust.threshold;
        if lifted {
            env.storage().instance().remove(&Key::Paused);
        } else {
            set_instance(&env, &Key::Paused, &votes);
        }
        event::UnpauseVote { attester, votes: count, lifted }.publish(&env);
    }
}

fn trust(env: &Env) -> Trust {
    env.storage().instance().get(&Key::Trust).unwrap()
}

/// Requires the caller's approval and that it is an attester right now.
fn require_attester(env: &Env, a: &Address) -> Trust {
    a.require_auth();
    let trust = trust(env);
    if !trust.attesters.contains(a) {
        panic_with_error!(env, Error::NotAttester);
    }
    trust
}

fn add_vote(env: &Env, votes: &mut Vec<Address>, a: &Address) {
    if votes.contains(a) {
        panic_with_error!(env, Error::AlreadyVoted);
    }
    votes.push_back(a.clone());
}

/// Votes of attesters who were removed since do not count.
fn count_current(trust: &Trust, votes: &Vec<Address>) -> u32 {
    votes.iter().filter(|a| trust.attesters.contains(a)).count() as u32
}

fn google_key(env: &Env, kid: &String) -> Option<GoogleKey> {
    env.storage().persistent().get(&Key::Google(kid.clone()))
}

/// A key that can still be vetoed or revoked.
fn live_key(env: &Env, kid: &String) -> GoogleKey {
    match google_key(env, kid) {
        Some(k) if !k.revoked && !k.vetoed => k,
        _ => panic_with_error!(env, Error::UnknownKey),
    }
}

fn listed(env: &Env) -> Vec<String> {
    env.storage().instance().get(&Key::Listed).unwrap_or(Vec::new(env))
}

fn list(env: &Env, kid: &String) {
    let mut ids = listed(env);
    if !ids.contains(kid) {
        if ids.len() >= MAX_LISTED {
            ids.pop_front();
        }
        ids.push_back(kid.clone());
        set_instance(env, &Key::Listed, &ids);
    }
}

/// Allows the characters Google's ids use, so an id is safe to show anywhere.
fn check_kid(env: &Env, kid: &String) {
    let mut buf = [0; MAX_KID_LEN as usize];
    let len = kid.len() as usize;
    let ok = (1..=buf.len()).contains(&len) && {
        kid.copy_into_slice(&mut buf[..len]);
        buf[..len].iter().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(c))
    };
    if !ok {
        panic_with_error!(env, Error::BadKeyId);
    }
}

fn check_reason(env: &Env, reason: &String) {
    if !is_plain_text(reason, MAX_REASON_LEN) {
        panic_with_error!(env, Error::BadReason);
    }
}

fn set_instance<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().instance().set(key, value);
    env.storage().instance().extend_ttl(KEEP_BELOW, KEEP_FOR);
}

fn set_persistent<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, KEEP_BELOW, KEEP_FOR);
}
