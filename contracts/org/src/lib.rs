//! Private votes for a company, club or team. The organiser opens a vote and
//! hands out one invite link per person. A person votes by signing in with any
//! Google account and using their link once.
//!
//! Only the Merkle root of the invite keys is stored, so a vote for 1,000
//! people costs the same as a vote for 10. A link's key signs the identity that
//! uses it, so nobody who sees a vote in flight can take the invite.
//!
//! Votes are public: anyone can see which identity chose what, and an organiser
//! who remembers who got which link can tell how that person voted. The
//! organiser's name is text they typed. The contract does not prove it.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address, Bytes,
    BytesN, Env, String, Vec,
};
use totient_interface::{
    address_text, decimal, hex, is_plain_text, network, Identity, LoginClient, Message, KEEP_BELOW, KEEP_FOR,
};

const MIN_INVITES: u32 = 2;
const MAX_INVITES: u32 = 1024;
const MIN_DURATION: u64 = 60;
const MAX_DURATION: u64 = 30 * 24 * 60 * 60;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// A name is 1 to 60 bytes of plain text, a question 1 to 200, an option 1 to 80.
    BadText = 401,
    /// A vote has 2 to 8 options.
    BadOptions = 402,
    /// A vote has 2 to 1024 invites.
    BadInvites = 403,
    /// A vote lasts 1 minute to 30 days.
    BadDuration = 404,
    NoSuchBallot = 405,
    NoSuchOption = 406,
    Closed = 407,
    /// The key is not that invite of this vote.
    NotInvited = 408,
    /// The invite was already used.
    InviteUsed = 409,
    /// This Google account already voted.
    AlreadyVoted = 410,
}

/// What an organiser asks for, and signs.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Request {
    pub org: String,
    pub question: String,
    pub options: Vec<String>,
    /// Merkle root of the invite keys.
    pub root: BytesN<32>,
    pub invites: u32,
    /// Seconds.
    pub duration: u64,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Ballot {
    pub id: u32,
    pub org: String,
    pub question: String,
    pub options: Vec<String>,
    pub counts: Vec<u32>,
    pub invites: u32,
    pub root: BytesN<32>,
    pub creator: Identity,
    /// Unix seconds.
    pub closes: u64,
}

/// An invite: its number, its key, its Merkle siblings (leaf first) and its
/// signature over the identity that uses it.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Invite {
    pub index: u32,
    pub key: BytesN<32>,
    pub proof: Vec<BytesN<32>>,
    pub sig: BytesN<64>,
}

#[contracttype]
enum Key {
    Login,
    Count,
    Ballot(u32),
    /// (ballot, invite number): used.
    Invite(u32, u32),
    /// (ballot, identity) -> the option chosen.
    Vote(u32, Identity),
}

#[contractevent]
pub struct BallotCreated {
    #[topic]
    pub id: u32,
    #[topic]
    pub creator: Identity,
    pub invites: u32,
}

#[contractevent]
pub struct BallotCast {
    #[topic]
    pub id: u32,
    #[topic]
    pub identity: Identity,
    pub option: u32,
}

#[contract]
pub struct TotientOrg;

#[contractimpl]
impl TotientOrg {
    pub fn __constructor(env: Env, login: Address) {
        env.storage().instance().set(&Key::Login, &login);
    }

    /// Opens a vote and returns its number. The organiser's session key signs
    /// a hash of every field of the request.
    pub fn create(env: Env, request: Request, session: BytesN<32>, seq: u64, sig: BytesN<64>) -> u32 {
        check_request(&env, &request);
        let action = create_action(&env, &request);
        let here = env.current_contract_address();
        let creator = login(&env).authorize(&here, &session, &action, &seq, &sig);

        let id = Self::count(env.clone()) + 1;
        let mut counts = Vec::new(&env);
        request.options.iter().for_each(|_| counts.push_back(0));
        let ballot = Ballot {
            id,
            org: request.org,
            question: request.question,
            options: request.options,
            counts,
            invites: request.invites,
            root: request.root,
            creator: creator.clone(),
            closes: env.ledger().timestamp() + request.duration,
        };
        set(&env, &Key::Ballot(id), &ballot);
        env.storage().instance().set(&Key::Count, &id);
        env.storage().instance().extend_ttl(KEEP_BELOW, KEEP_FOR);
        BallotCreated { id, creator, invites: ballot.invites }.publish(&env);
        id
    }

    /// Counts a vote of the Google account behind a session. Each invite and
    /// each account votes once. The session key signs
    /// `org:vote:<ballot>:<option>:<invite number>`.
    pub fn vote(
        env: Env,
        ballot: u32,
        option: u32,
        invite: Invite,
        session: BytesN<32>,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity {
        let mut b = Self::ballot(env.clone(), ballot).unwrap_or_else(|e| panic_with_error!(&env, e));
        if env.ledger().timestamp() >= b.closes {
            panic_with_error!(&env, Error::Closed);
        }
        if option >= b.options.len() {
            panic_with_error!(&env, Error::NoSuchOption);
        }
        if !is_invited(&env, &b, &invite) {
            panic_with_error!(&env, Error::NotInvited);
        }
        if Self::invite_used(env.clone(), ballot, invite.index) {
            panic_with_error!(&env, Error::InviteUsed);
        }

        let action = Message::text(&env, "org:vote")
            .number(ballot.into())
            .number(option.into())
            .number(invite.index.into())
            .bytes();
        let here = env.current_contract_address();
        let identity = login(&env).authorize(&here, &session, &action, &seq, &sig);
        let message = invite_message(&env, ballot, invite.index, &identity);
        env.crypto().ed25519_verify(&invite.key, &message, &invite.sig); // traps if it does not match
        if Self::vote_of(env.clone(), ballot, identity.clone()).is_some() {
            panic_with_error!(&env, Error::AlreadyVoted);
        }

        b.counts.set(option, b.counts.get_unchecked(option) + 1);
        set(&env, &Key::Ballot(ballot), &b);
        set(&env, &Key::Invite(ballot, invite.index), &());
        set(&env, &Key::Vote(ballot, identity.clone()), &option);
        env.storage().instance().extend_ttl(KEEP_BELOW, KEEP_FOR);
        BallotCast { id: ballot, identity: identity.clone(), option }.publish(&env);
        identity
    }

    pub fn ballot(env: Env, id: u32) -> Result<Ballot, Error> {
        env.storage().persistent().get(&Key::Ballot(id)).ok_or(Error::NoSuchBallot)
    }

    /// The option an identity chose, if it voted.
    pub fn vote_of(env: Env, ballot: u32, identity: Identity) -> Option<u32> {
        env.storage().persistent().get(&Key::Vote(ballot, identity))
    }

    pub fn invite_used(env: Env, ballot: u32, index: u32) -> bool {
        env.storage().persistent().has(&Key::Invite(ballot, index))
    }

    /// Votes are numbered from 1 to this.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }
}

fn login(env: &Env) -> LoginClient<'_> {
    LoginClient::new(env, &env.storage().instance().get(&Key::Login).unwrap())
}

fn check_request(env: &Env, r: &Request) {
    if !is_plain_text(&r.org, 60)
        || !is_plain_text(&r.question, 200)
        || !r.options.iter().all(|o| is_plain_text(&o, 80))
    {
        panic_with_error!(env, Error::BadText);
    }
    if !(2..=8).contains(&r.options.len()) {
        panic_with_error!(env, Error::BadOptions);
    }
    if !(MIN_INVITES..=MAX_INVITES).contains(&r.invites) {
        panic_with_error!(env, Error::BadInvites);
    }
    if !(MIN_DURATION..=MAX_DURATION).contains(&r.duration) {
        panic_with_error!(env, Error::BadDuration);
    }
}

/// `org:create:<hash>`, where the hash covers every field of the request.
fn create_action(env: &Env, r: &Request) -> Bytes {
    let mut m = Message::new(env).field(&r.org.to_bytes()).field(&r.question.to_bytes());
    m = m.field(&decimal(env, r.options.len().into()));
    for o in r.options.iter() {
        m = m.field(&o.to_bytes());
    }
    let fields = m
        .field(&hex(&r.root))
        .field(&decimal(env, r.invites.into()))
        .field(&decimal(env, r.duration))
        .bytes();
    Message::text(env, "org:create").hex(&env.crypto().sha256(&fields).to_bytes()).bytes()
}

/// What an invite's key signs: this invite is used in this vote, on this
/// network and contract, by this identity.
fn invite_message(env: &Env, ballot: u32, index: u32, identity: &Identity) -> Bytes {
    Message::new(env)
        .field_str("totient/org/invite")
        .field(&network(env))
        .field(&address_text(&env.current_contract_address()))
        .field(&decimal(env, ballot.into()))
        .field(&decimal(env, index.into()))
        .field(&hex(identity))
        .bytes()
}

/// Whether the key is invite number `index` under the root. The tree has the
/// next power of two of leaves; the missing ones are zero. A leaf is
/// SHA-256(0x00 || key), a node SHA-256(0x01 || left || right).
fn is_invited(env: &Env, b: &Ballot, invite: &Invite) -> bool {
    let depth = b.invites.next_power_of_two().trailing_zeros();
    if invite.index >= b.invites || invite.proof.len() != depth {
        return false;
    }
    let mut leaf = Bytes::from_array(env, &[0]);
    leaf.append(invite.key.as_ref());
    let mut node = env.crypto().sha256(&leaf).to_bytes();
    for (level, sibling) in invite.proof.iter().enumerate() {
        let (left, right) = if invite.index >> level & 1 == 0 { (node, sibling) } else { (sibling, node) };
        let mut pair = Bytes::from_array(env, &[1]);
        pair.append(left.as_ref());
        pair.append(right.as_ref());
        node = env.crypto().sha256(&pair).to_bytes();
    }
    node == b.root
}

fn set<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, KEEP_BELOW, KEEP_FOR);
}
