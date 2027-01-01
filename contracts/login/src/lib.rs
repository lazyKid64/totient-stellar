//! Totient's login contract. `login` turns a Google ID token into a short
//! session for a browser-held ed25519 key, after checking every rule of the
//! Totient specification on chain. Other contracts call `authorize` to learn
//! which Google account signed an action.
//!
//! No server is trusted with a login. Whoever submits the transaction (usually
//! a relayer that pays the fee) can neither change nor forge one: the token is
//! signed by Google, and its nonce names the session key.
//!
//! The contract has no admin and no upgrade entry point, so its code is final.
#![no_std]

mod error;
mod token;

pub use error::Error;

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, panic_with_error, Address, Bytes, BytesN, Env,
    String,
};
use totient_interface::{
    address_text, network, Identity, KeysClient, Message, Session, DAY_LEDGERS, KEEP_BELOW, KEEP_FOR,
};

/// The longest session a login can open, in seconds (rule 15).
pub const MAX_SESSION: u64 = 3600;
/// How long a wallet link lasts before it must be renewed, in seconds.
pub const LINK_LIFETIME: u64 = 90 * 24 * 60 * 60;
/// Marks the contract field of a wallet-link nonce: contract + LINK + wallet.
const LINK: &[u8] = b"#link:";
/// Longest action `authorize` accepts, in bytes.
const MAX_ACTION_LEN: u32 = 512;
/// Actions with this prefix are signed for this contract itself.
const RESERVED: &[u8] = b"totient:";

/// Sessions and used nonces are temporary entries: the network deletes them,
/// so nothing has to be pruned. They matter for at most an hour, and a day's
/// worth of ledgers covers that even if ledgers close every second.
const TEMPORARY_LEDGERS: u32 = DAY_LEDGERS;

/// Ties a wallet to a Google identity until `expires`.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Link {
    pub identity: Identity,
    pub wallet: Address,
    pub linked: u64,
    pub expires: u64,
}

/// The public record of an identity: never an email or a name.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Profile {
    pub first_seen: u64,
    pub logins: u32,
    pub actions: u32,
}

#[contracttype]
enum Key {
    /// The key registry's address (instance).
    Keys,
    /// The Google OAuth client ID, the only accepted audience (instance).
    ClientId,
    /// Sign-ins so far (instance).
    Logins,
    /// Session key -> Session (temporary).
    Session(BytesN<32>),
    /// Nonce of a used token (temporary).
    Nonce(BytesN<32>),
    /// Identity -> Profile.
    Profile(Identity),
    /// Identity -> Link.
    Link(Identity),
    /// Wallet -> identity.
    LinkOf(Address),
}

#[contractevent]
pub struct Login {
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

#[contractevent]
pub struct WalletLinked {
    #[topic]
    pub identity: Identity,
    #[topic]
    pub wallet: Address,
    pub expires: u64,
}

#[contractevent]
pub struct WalletUnlinked {
    #[topic]
    pub identity: Identity,
    #[topic]
    pub wallet: Address,
}

#[contract]
pub struct TotientLogin;

#[contractimpl]
impl TotientLogin {
    pub fn __constructor(env: Env, keys: Address, client_id: String) {
        env.storage().instance().set(&Key::Keys, &keys);
        env.storage().instance().set(&Key::ClientId, &client_id);
    }

    /// Checks a Google ID token (rules 1-17) and opens a session for the
    /// ed25519 key `session` until `expires` (Unix seconds). Returns the
    /// identity. If any rule fails, nothing is written.
    pub fn login(env: Env, token: Bytes, session: BytesN<32>, expires: u64) -> Identity {
        let here = address_text(&env.current_contract_address());
        let identity = use_token(&env, &token, &here, &session, expires);
        let key = Key::Session(session.clone());
        if env.storage().temporary().has(&key) {
            panic_with_error!(&env, Error::SessionInUse);
        }
        let opened = Session { identity: identity.clone(), expires, next_seq: 0 };
        set_temporary(&env, &key, &opened);

        let mut profile = profile_or_new(&env, &identity);
        profile.logins += 1;
        set_persistent(&env, &Key::Profile(identity.clone()), &profile);

        let instance = env.storage().instance();
        instance.set(&Key::Logins, &(Self::logins(env.clone()) + 1));
        instance.extend_ttl(KEEP_BELOW, KEEP_FOR);
        Login { identity: identity.clone(), session, expires }.publish(&env);
        identity
    }

    /// Checks that the session key signed `action` with sequence number `seq`
    /// (rule 18), uses the number up, and returns the session's identity.
    ///
    /// `caller` is the contract that asks, and must be the one calling. The
    /// signed bytes name the network, this contract, the caller, the action and
    /// the sequence number, so a signature works once and nowhere else.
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

    /// Ends a session at once. The session key signs `totient:logout`, so only
    /// its holder can.
    pub fn logout(env: Env, session: BytesN<32>, seq: u64, sig: BytesN<64>) {
        let action = Bytes::from_slice(&env, b"totient:logout");
        let identity = check_action(&env, &Bytes::new(&env), &session, &action, seq, &sig);
        env.storage().temporary().remove(&Key::Session(session.clone()));
        Logout { identity, session }.publish(&env);
    }

    /// Links `wallet` to a Google identity for 90 days. It takes the wallet's
    /// approval and a fresh Google sign-in whose nonce names the wallet, so a
    /// stolen session key cannot link anything. The link replaces any earlier
    /// link of the identity or the wallet.
    pub fn link_wallet(
        env: Env,
        wallet: Address,
        token: Bytes,
        session: BytesN<32>,
        expires: u64,
    ) -> Identity {
        wallet.require_auth();
        let mut contract = address_text(&env.current_contract_address());
        contract.extend_from_slice(LINK);
        contract.append(&address_text(&wallet));
        let identity = use_token(&env, &token, &contract, &session, expires);

        remove_link(&env, &identity);
        if let Some(old) = linked_identity(&env, &wallet) {
            remove_link(&env, &old);
        }
        let now = env.ledger().timestamp();
        let link = Link {
            identity: identity.clone(),
            wallet: wallet.clone(),
            linked: now,
            expires: now + LINK_LIFETIME,
        };
        set_persistent(&env, &Key::Link(identity.clone()), &link);
        set_persistent(&env, &Key::LinkOf(wallet.clone()), &identity);
        let profile = profile_or_new(&env, &identity);
        set_persistent(&env, &Key::Profile(identity.clone()), &profile);
        WalletLinked { identity: identity.clone(), wallet, expires: link.expires }.publish(&env);
        identity
    }

    /// Removes the wallet's link.
    pub fn unlink(env: Env, wallet: Address) {
        wallet.require_auth();
        match linked_identity(&env, &wallet) {
            Some(identity) => remove_link(&env, &identity),
            None => panic_with_error!(&env, Error::NotLinked),
        }
    }

    /// A session, including one that expired but was not deleted yet.
    pub fn session(env: Env, session: BytesN<32>) -> Option<Session> {
        env.storage().temporary().get(&Key::Session(session))
    }

    /// What is known about an identity, or nothing if it never signed in.
    pub fn profile(env: Env, identity: Identity) -> Option<Profile> {
        env.storage().persistent().get(&Key::Profile(identity))
    }

    /// The link of an identity, expired or not, for display.
    pub fn link_of(env: Env, identity: Identity) -> Option<Link> {
        env.storage().persistent().get(&Key::Link(identity))
    }

    /// The identity linked to `wallet`, if the link is current.
    pub fn identity_of(env: Env, wallet: Address) -> Option<Identity> {
        let link = Self::link_of(env.clone(), linked_identity(&env, &wallet)?)?;
        (env.ledger().timestamp() < link.expires).then_some(link.identity)
    }

    /// The Google OAuth client ID whose tokens this contract accepts.
    pub fn client_id(env: Env) -> String {
        env.storage().instance().get(&Key::ClientId).unwrap()
    }

    /// The key registry this contract trusts.
    pub fn keys(env: Env) -> Address {
        env.storage().instance().get(&Key::Keys).unwrap()
    }

    /// Sign-ins so far.
    pub fn logins(env: Env) -> u32 {
        env.storage().instance().get(&Key::Logins).unwrap_or(0)
    }

    /// Runs every stateless login rule exactly as `login` does, but with the
    /// given modulus, network, contract and time. Returns 0 if the token
    /// passes, or the code of the rule that stops it.
    ///
    /// It trusts the modulus it is given and changes no state. It is for demos
    /// and tests (the Attack Lab), NOT for authentication: use `authorize`.
    #[allow(clippy::too_many_arguments)]
    pub fn explain(
        env: Env,
        token: Bytes,
        modulus: BytesN<256>,
        network: Bytes,
        contract: Bytes,
        session: BytesN<32>,
        expires: u64,
        now: u64,
    ) -> u32 {
        let client_id = Self::client_id(env.clone()).to_bytes();
        let nonce = token::nonce(&env, &network, &contract, &session, expires);
        token::read(&env, &token)
            .and_then(|raw| {
                token::check(&env, raw.as_slice(), |_| modulus.clone(), &client_id, now, &nonce, expires)
            })
            .map_or_else(|code| code, |_| 0)
    }
}

/// Rules 1-17 for a token whose nonce names `contract`. Uses the token up and
/// returns its identity.
fn use_token(env: &Env, token: &Bytes, contract: &Bytes, session: &BytesN<32>, expires: u64) -> Identity {
    let client_id = TotientLogin::client_id(env.clone()).to_bytes();
    let keys = KeysClient::new(env, &TotientLogin::keys(env.clone()));
    let nonce = token::nonce(env, &network(env), contract, session, expires);
    let now = env.ledger().timestamp();
    let lookup = |kid: &[u8]| keys.lookup(&String::from_bytes(env, kid)); // rule 5
    let identity = token::read(env, token)
        .and_then(|raw| token::check(env, raw.as_slice(), lookup, &client_id, now, &nonce, expires))
        .unwrap_or_else(|code| panic_with_error!(env, soroban_sdk::Error::from_contract_error(code)));

    // Rule 16. The entry outlives the token, after which rule 12 refuses it.
    let used = Key::Nonce(nonce);
    if env.storage().temporary().has(&used) {
        panic_with_error!(env, Error::TokenUsed);
    }
    set_temporary(env, &used, &());
    identity
}

/// Rule 18, for the contract named `caller` (empty for this contract itself).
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
    let mut profile = profile_or_new(env, &s.identity);
    profile.actions += 1;
    set_persistent(env, &Key::Profile(s.identity.clone()), &profile);
    s.identity
}

fn profile_or_new(env: &Env, identity: &Identity) -> Profile {
    TotientLogin::profile(env.clone(), identity.clone()).unwrap_or(Profile {
        first_seen: env.ledger().timestamp(),
        logins: 0,
        actions: 0,
    })
}

fn linked_identity(env: &Env, wallet: &Address) -> Option<Identity> {
    env.storage().persistent().get(&Key::LinkOf(wallet.clone()))
}

fn remove_link(env: &Env, identity: &Identity) {
    if let Some(link) = TotientLogin::link_of(env.clone(), identity.clone()) {
        env.storage().persistent().remove(&Key::Link(identity.clone()));
        env.storage().persistent().remove(&Key::LinkOf(link.wallet.clone()));
        WalletUnlinked { identity: link.identity, wallet: link.wallet }.publish(env);
    }
}

fn set_temporary<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    let store = env.storage().temporary();
    store.set(key, value);
    store.extend_ttl(key, TEMPORARY_LEDGERS, TEMPORARY_LEDGERS);
}

fn set_persistent<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    let store = env.storage().persistent();
    store.set(key, value);
    store.extend_ttl(key, KEEP_BELOW, KEEP_FOR);
}
