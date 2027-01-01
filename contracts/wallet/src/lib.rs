//! A smart wallet that belongs to a Google identity.
//!
//! It is a Stellar contract account, so it can hold any token and act in any
//! Soroban app that asks `require_auth`. To approve a transaction, the
//! identity's session key signs `wallet:<payload>`, where the payload is the
//! network's own hash of everything being approved and can be used once.
//!
//! The owner can add a passkey. From then on every approval also needs Face ID,
//! a fingerprint or a security key, so a stolen Google login is not enough. If
//! the passkey is lost, the Google login alone can ask for its removal, which
//! takes three days and can be cancelled with the passkey.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractevent, contractimpl, contracttype,
    crypto::Hash,
    panic_with_error, symbol_short, Address, Bytes, BytesN, Env, Symbol, Vec,
};
use totient_interface::{keep_instance, Identity, LoginClient, Message};

/// The public wait before a lost passkey is removed.
pub const RECOVERY_WAIT: u64 = 3 * 24 * 60 * 60;
/// In WebAuthn's authenticator data: the person was present, and verified by
/// a fingerprint, face or PIN.
const USER_PRESENT: u8 = 0x01;
const USER_VERIFIED: u8 = 0x04;
const FLAGS_AT: u32 = 32;
const RECOVER: Symbol = symbol_short!("recover");

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// The session belongs to another Google account.
    NotOwner = 901,
    /// This wallet also needs its passkey.
    PasskeyNeeded = 902,
    /// The passkey approved something else, or did not verify the person.
    BadPasskey = 903,
    /// No passkey is set.
    NoPasskey = 904,
    /// No removal was asked for.
    NoRecovery = 905,
    /// The three days are not over.
    TooEarly = 906,
}

/// A WebAuthn assertion, as the browser returns it.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Assertion {
    pub authenticator_data: Bytes,
    pub client_data: Bytes,
    /// r and s, 32 bytes each, with s in the lower half.
    pub signature: BytesN<64>,
}

/// What approves a transaction: the Google session, and the passkey if set.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Approval {
    pub session: BytesN<32>,
    pub seq: u64,
    pub sig: BytesN<64>,
    /// Zero or one assertion.
    pub passkey: Vec<Assertion>,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Info {
    pub identity: Identity,
    pub passkey: Option<BytesN<65>>,
    /// The credential's id, which a browser needs to ask for it.
    pub credential: Option<Bytes>,
    /// When a requested removal of the passkey can be finished.
    pub recovery: Option<u64>,
}

#[contracttype]
enum Key {
    Login,
    Info,
}

#[contractevent]
pub struct PasskeySet {
    pub key: BytesN<65>,
}

#[contractevent]
pub struct RecoveryStarted {
    pub ready: u64,
}

#[contractevent]
pub struct PasskeyRemoved {}

#[contract]
pub struct TotientWallet;

#[contractimpl]
impl TotientWallet {
    pub fn __constructor(env: Env, login: Address, identity: Identity) {
        env.storage().instance().set(&Key::Login, &login);
        save(&env, &Info { identity, passkey: None, credential: None, recovery: None });
    }

    pub fn info(env: Env) -> Info {
        env.storage().instance().get(&Key::Info).unwrap()
    }

    /// Requires a passkey from now on, or replaces the current one. The wallet
    /// approves it, so replacing a passkey takes the old one.
    pub fn set_passkey(env: Env, key: BytesN<65>, credential: Bytes) {
        env.current_contract_address().require_auth();
        let info = Self::info(env.clone());
        save(
            &env,
            &Info { passkey: Some(key.clone()), credential: Some(credential), recovery: None, ..info },
        );
        PasskeySet { key }.publish(&env);
    }

    /// Stops requiring the passkey at once. That takes the passkey itself.
    pub fn remove_passkey(env: Env) {
        env.current_contract_address().require_auth();
        drop_passkey(&env);
    }

    /// Asks to remove a lost passkey. The Google login alone approves it, and
    /// anyone can see the request during the wait.
    pub fn recover(env: Env) -> u64 {
        env.current_contract_address().require_auth();
        let info = Self::info(env.clone());
        if info.passkey.is_none() {
            panic_with_error!(&env, Error::NoPasskey);
        }
        let ready = env.ledger().timestamp() + RECOVERY_WAIT;
        save(&env, &Info { recovery: Some(ready), ..info });
        RecoveryStarted { ready }.publish(&env);
        ready
    }

    /// Stops a removal that the owner did not ask for. It takes the passkey.
    pub fn cancel_recovery(env: Env) {
        env.current_contract_address().require_auth();
        save(&env, &Info { recovery: None, ..Self::info(env.clone()) });
    }

    /// Removes the passkey once the wait is over. Anyone can call it.
    pub fn finish_recovery(env: Env) {
        match Self::info(env.clone()).recovery {
            None => panic_with_error!(&env, Error::NoRecovery),
            Some(ready) if env.ledger().timestamp() < ready => panic_with_error!(&env, Error::TooEarly),
            Some(_) => drop_passkey(&env),
        }
    }
}

#[contractimpl]
impl CustomAccountInterface for TotientWallet {
    type Signature = Approval;
    type Error = Error;

    fn __check_auth(env: Env, payload: Hash<32>, by: Approval, contexts: Vec<Context>) -> Result<(), Error> {
        let info = Self::info(env.clone());
        let payload = payload.to_bytes();
        let here = env.current_contract_address();
        let login: Address = env.storage().instance().get(&Key::Login).unwrap();
        let action = Message::text(&env, "wallet").hex(&payload).bytes();
        let signer = LoginClient::new(&env, &login).authorize(&here, &by.session, &action, &by.seq, &by.sig);
        if signer != info.identity {
            return Err(Error::NotOwner);
        }
        let Some(key) = info.passkey else { return Ok(()) };
        match by.passkey.first() {
            Some(a) => check_passkey(&env, &key, &payload, &a),
            None if only_recovers(&here, &contexts) => Ok(()),
            None => Err(Error::PasskeyNeeded),
        }
    }
}

/// Whether the approval covers one call of this wallet's `recover`, and
/// nothing else.
fn only_recovers(here: &Address, contexts: &Vec<Context>) -> bool {
    match (contexts.len(), contexts.first()) {
        (1, Some(Context::Contract(c))) => c.contract == *here && c.fn_name == RECOVER,
        _ => false,
    }
}

/// Checks that `key` approved `payload` with the person verified. This is
/// WebAuthn's limited verification: the client data must start with exactly
/// the type and the challenge, as every browser writes it.
fn check_passkey(env: &Env, key: &BytesN<65>, payload: &BytesN<32>, a: &Assertion) -> Result<(), Error> {
    let mut start = Bytes::from_slice(env, br#"{"type":"webauthn.get","challenge":""#);
    start.append(&base64url(env, payload));
    start.extend_from_slice(br#"","#);
    let starts = a.client_data.len() > start.len() && a.client_data.slice(..start.len()) == start;
    let flags = a.authenticator_data.get(FLAGS_AT).unwrap_or(0);
    if !starts || flags & USER_PRESENT == 0 || flags & USER_VERIFIED == 0 {
        return Err(Error::BadPasskey);
    }
    let mut signed = a.authenticator_data.clone();
    signed.append(&env.crypto().sha256(&a.client_data).into());
    env.crypto().secp256r1_verify(key, &env.crypto().sha256(&signed), &a.signature); // traps if wrong
    Ok(())
}

/// 32 bytes as 43 characters of unpadded base64url.
fn base64url(env: &Env, b: &BytesN<32>) -> Bytes {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let b = b.to_array();
    let mut out = [0; 43];
    for (i, c) in out.iter_mut().enumerate() {
        let (byte, shift) = (i * 6 / 8, i * 6 % 8);
        let pair = u16::from(b[byte]) << 8 | u16::from(*b.get(byte + 1).unwrap_or(&0));
        *c = ALPHABET[(pair >> (10 - shift) & 63) as usize];
    }
    Bytes::from_array(env, &out)
}

fn save(env: &Env, info: &Info) {
    env.storage().instance().set(&Key::Info, info);
    keep_instance(env);
}

fn drop_passkey(env: &Env) {
    let info = TotientWallet::info(env.clone());
    save(env, &Info { passkey: None, credential: None, recovery: None, ..info });
    PasskeyRemoved {}.publish(env);
}
