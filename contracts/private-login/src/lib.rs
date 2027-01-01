//! Totient's private login contract. It opens the same short sessions as the
//! login contract, but from a zero-knowledge proof instead of a Google token,
//! so neither the token nor the Google account number ever reaches the chain.
//!
//! The proof comes from the circuit in `circuits/private-login`, whose
//! verification key is part of this contract's code. It shows that Google signed
//! a token for Totient whose nonce commits to this session, and that `identity`
//! belongs to the token's account. The rest is checked here: the Google key is
//! active, the session window is right, and the session key is new.
//!
//! Apps use it exactly like the login contract, through `authorize`. An account
//! has a different identity here than there, and nobody but the salt service can
//! connect the two. So an app must trust one of the two contracts, not both:
//! with both, one account could act twice.
//!
//! The contract has no admin and no upgrade entry point, so its code is final.
#![no_std]

mod error;

pub use error::Error;

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, panic_with_error, Address, Bytes, BytesN, Env,
    String,
};
use totient_interface::{
    address_text, keep_instance, network, Identity, KeysClient, Message, Session, DAY_LEDGERS,
};
use ultrahonk_soroban_verifier::{Flavour, UltraHonkVerifier};

/// The circuit's verification key. `tools/zk/build.sh` writes it.
pub const VERIFICATION_KEY: &[u8; 1888] = include_bytes!("vk.bin");
/// The longest session a login can open, in seconds.
pub const MAX_SESSION: u64 = 3600;
/// Longest action `authorize` accepts, in bytes.
const MAX_ACTION_LEN: u32 = 512;
/// Actions with this prefix are signed for this contract itself.
const RESERVED: &[u8] = b"totient:";
/// Sessions and used keys matter for at most an hour. A day's worth of ledgers
/// covers that even if ledgers close every second.
const TEMPORARY_LEDGERS: u32 = DAY_LEDGERS;
/// The modulus in 120-bit limbs, as the circuit takes it.
const LIMBS: u32 = 18;
const LIMB_BYTES: u32 = 15;

#[contracttype]
enum Key {
    /// The key registry's address (instance).
    Keys,
    /// The salt service's public key (instance).
    Salt,
    /// The verification key, checked and ready to use (instance).
    Verifier,
    /// Sign-ins so far (instance).
    Logins,
    /// Session key -> Session (temporary).
    Session(BytesN<32>),
    /// A session key that signed in, even if it signed out again (temporary).
    Used(BytesN<32>),
}

#[contractevent]
pub struct PrivateLogin {
    #[topic]
    pub identity: Identity,
    pub session: BytesN<32>,
    pub expires: u64,
}

#[contractevent]
pub struct Authorized {
    #[topic]
    pub identity: Identity,
    #[topic]
    pub caller: Address,
    pub session: BytesN<32>,
    pub seq: u64,
}

#[contractevent]
pub struct Logout {
    #[topic]
    pub identity: Identity,
    pub session: BytesN<32>,
}

#[contract]
pub struct TotientPrivateLogin;

#[contractimpl]
impl TotientPrivateLogin {
    /// `salt_key` is the salt service's public key, `x` then `y`. Nobody can
    /// change it later, because that would change every identity.
    pub fn __constructor(env: Env, keys: Address, salt_key: BytesN<64>) {
        let vk = Bytes::from_slice(&env, VERIFICATION_KEY);
        let verifier = UltraHonkVerifier::new(&env, Flavour::Zk, &vk).expect("verification key");
        let instance = env.storage().instance();
        instance.set(&Key::Keys, &keys);
        instance.set(&Key::Salt, &salt_key);
        instance.set(&Key::Verifier, &verifier);
    }

    /// Opens a session for the ed25519 key `session` until `expires` (Unix
    /// seconds) for the Google account behind `identity`. `kid` names the Google
    /// key that signed the token.
    ///
    /// Anyone may send this. The proof names the session key, so a copied proof
    /// opens only the session it was made for.
    pub fn login(
        env: Env,
        kid: String,
        identity: Identity,
        session: BytesN<32>,
        expires: u64,
        proof: Bytes,
    ) -> Identity {
        let now = env.ledger().timestamp();
        if expires <= now || expires > now + MAX_SESSION {
            panic_with_error!(&env, Error::SessionWindow);
        }
        // The token's nonce names the session key, so this also makes sure that
        // no token signs in twice, not even after a logout.
        let used = Key::Used(session.clone());
        if env.storage().temporary().has(&used) {
            panic_with_error!(&env, Error::SessionInUse);
        }
        let modulus = KeysClient::new(&env, &Self::keys(env.clone())).lookup(&kid);
        let inputs = Self::public_inputs(env.clone(), modulus, identity.clone(), session.clone(), expires);
        let verifier: UltraHonkVerifier = env.storage().instance().get(&Key::Verifier).unwrap();
        if verifier.verify(&proof, &inputs).is_err() {
            panic_with_error!(&env, Error::BadProof);
        }

        set_temporary(&env, &used, &());
        let opened = Session { identity: identity.clone(), expires, next_seq: 0 };
        set_temporary(&env, &Key::Session(session.clone()), &opened);
        env.storage().instance().set(&Key::Logins, &(Self::logins(env.clone()) + 1));
        keep_instance(&env);
        PrivateLogin { identity: identity.clone(), session, expires }.publish(&env);
        identity
    }

    /// Checks that the session key signed `action` with sequence number `seq`,
    /// uses the number up, and returns the session's identity. The same call and
    /// the same signed bytes as in the login contract.
    pub fn authorize(
        env: Env,
        caller: Address,
        session: BytesN<32>,
        action: Bytes,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        caller.require_auth();
        let prefix = action.slice(..action.len().min(RESERVED.len() as u32));
        if prefix == Bytes::from_slice(&env, RESERVED) {
            panic_with_error!(&env, Error::ReservedAction);
        }
        let identity = check_action(&env, &address_text(&caller), &session, &action, seq, &sig);
        Authorized { identity: identity.clone(), caller, session, seq }.publish(&env);
        identity
    }

    /// Ends a session at once. The session key signs `totient:logout`.
    pub fn logout(env: Env, session: BytesN<32>, seq: u64, sig: BytesN<64>) {
        let action = Bytes::from_slice(&env, b"totient:logout");
        let identity = check_action(&env, &Bytes::new(&env), &session, &action, seq, &sig);
        env.storage().temporary().remove(&Key::Session(session.clone()));
        Logout { identity, session }.publish(&env);
    }

    /// Always nothing. A link would tie a public wallet to a private identity,
    /// so there are none; apps that also accept linked wallets still work.
    pub fn identity_of(_env: Env, _wallet: Address) -> Option<Identity> {
        None
    }

    /// A session, including one that expired but was not deleted yet.
    pub fn session(env: Env, session: BytesN<32>) -> Option<Session> {
        env.storage().temporary().get(&Key::Session(session))
    }

    /// The key registry this contract trusts.
    pub fn keys(env: Env) -> Address {
        env.storage().instance().get(&Key::Keys).unwrap()
    }

    pub fn salt_key(env: Env) -> BytesN<64> {
        env.storage().instance().get(&Key::Salt).unwrap()
    }

    /// The circuit's verification key, to compare with one you built yourself.
    pub fn verification_key(env: Env) -> Bytes {
        Bytes::from_slice(&env, VERIFICATION_KEY)
    }

    /// Sign-ins so far.
    pub fn logins(env: Env) -> u32 {
        env.storage().instance().get(&Key::Logins).unwrap_or(0)
    }

    /// Names this network and this contract. Every nonce commits to it, so a
    /// token or proof made for another contract is useless here. 31 bytes, to
    /// fit the circuit's field.
    pub fn domain(env: Env) -> BytesN<31> {
        let message = Message::new(&env)
            .field_str("totient/v1/private-login")
            .field(&network(&env))
            .field(&address_text(&env.current_contract_address()))
            .bytes();
        let hash: Bytes = env.crypto().sha256(&message).into();
        hash.slice(..31).try_into().unwrap()
    }

    /// What a proof for this sign-in must be about: 25 numbers of 32 bytes, in
    /// the circuit's order.
    pub fn public_inputs(
        env: Env,
        modulus: BytesN<256>,
        identity: Identity,
        session: BytesN<32>,
        expires: u64,
    ) -> Bytes {
        let mut out = Bytes::new(&env);
        push(&mut out, Self::domain(env.clone()).as_ref());
        let session: Bytes = session.into();
        push(&mut out, &session.slice(..16));
        push(&mut out, &session.slice(16..));
        push(&mut out, &Bytes::from_array(&env, &expires.to_be_bytes()));
        // Limbs start at the modulus's last byte. The top one has a single byte.
        let modulus: Bytes = modulus.into();
        for i in 0..LIMBS {
            let end = modulus.len() - LIMB_BYTES * i;
            push(&mut out, &modulus.slice(end.saturating_sub(LIMB_BYTES)..end));
        }
        out.append(Self::salt_key(env).as_ref());
        out.append(identity.as_ref());
        out
    }
}

/// Appends a big-endian number of at most 32 bytes as 32 bytes.
fn push(out: &mut Bytes, number: &Bytes) {
    for _ in number.len()..32 {
        out.push_back(0);
    }
    out.append(number);
}

/// Checks a signed action for the contract named `caller` (empty for this
/// contract itself).
fn check_action(
    env: &Env,
    caller: &Bytes,
    session: &BytesN<32>,
    action: &Bytes,
    seq: u64,
    sig: &BytesN<64>,
) -> Identity {
    let key = Key::Session(session.clone());
    let Some(mut s) = env.storage().temporary().get::<_, Session>(&key) else {
        panic_with_error!(env, Error::UnknownSession)
    };
    if env.ledger().timestamp() >= s.expires {
        panic_with_error!(env, Error::SessionExpired);
    }
    if seq != s.next_seq {
        panic_with_error!(env, Error::WrongSequence);
    }
    if action.is_empty() || action.len() > MAX_ACTION_LEN {
        panic_with_error!(env, Error::ActionLength);
    }
    let message = Message::new(env)
        .field_str("totient/v2/action")
        .field(&network(env))
        .field(&address_text(&env.current_contract_address()))
        .field(caller)
        .field(action)
        .field_u64(seq)
        .bytes();
    env.crypto().ed25519_verify(session, &message, sig); // traps if it does not match
    s.next_seq += 1;
    env.storage().temporary().set(&key, &s);
    s.identity
}

fn set_temporary<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    let store = env.storage().temporary();
    store.set(key, value);
    store.extend_ttl(key, TEMPORARY_LEDGERS, TEMPORARY_LEDGERS);
}
