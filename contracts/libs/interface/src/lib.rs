//! What another contract needs to use Totient: the clients of the login
//! contract and the key registry, and the encodings users sign.
//!
//! ```ignore
//! let id = LoginClient::new(&env, &login).authorize(
//!     &env.current_contract_address(),
//!     &session, &action, &seq, &sig,
//! );
//! ```
#![no_std]
use soroban_sdk::{contractclient, contracttype, Address, Bytes, BytesN, Env, String};

/// Ledgers in a day at 5 seconds each. Storage lifetimes use it, so they are
/// shorter in hours if ledgers close faster; each has room for that.
pub const DAY_LEDGERS: u32 = 17_280;

/// A Google account as Totient knows it: a hash, never an email or a name.
pub type Identity = BytesN<32>;

/// An open login: a browser key bound to a Google identity.
#[contracttype]
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Session {
    pub identity: Identity,
    /// Unix seconds.
    pub expires: u64,
    /// The sequence number the next signature must use.
    pub next_seq: u64,
}

/// The login contract, as other contracts call it.
#[contractclient(name = "LoginClient")]
pub trait Login {
    /// Checks that the session key signed `action` for `caller` with sequence
    /// number `seq`, uses the number up, and returns who signed.
    fn authorize(
        env: Env,
        caller: Address,
        session: BytesN<32>,
        action: Bytes,
        seq: u64,
        sig: BytesN<64>,
    ) -> Identity;

    /// The Google identity linked to `wallet`, if the link is current.
    fn identity_of(env: Env, wallet: Address) -> Option<Identity>;
}

/// The key registry, as the login and account contracts call it.
#[contractclient(name = "KeysClient")]
pub trait Keys {
    /// The modulus of an active Google key. Fails if it cannot be used.
    fn lookup(env: Env, kid: String) -> BytesN<256>;
    fn paused(env: Env) -> bool;
}

/// A written entry is kept for 30 days, and renewed when under 7 are left.
/// Nothing is lost after that: the network archives an entry and brings it back
/// when a transaction uses it, which costs that transaction a little more.
pub const KEEP_BELOW: u32 = 7 * DAY_LEDGERS;
pub const KEEP_FOR: u32 = 30 * DAY_LEDGERS;

/// Keeps the calling contract's own entry alive, but not its code. Rent for
/// 20 KB of code is thousands of times the cost of a call, so a user should
/// never pay it: `tools/deploy.sh` does, and anyone may extend it again.
pub fn keep_instance(env: &Env) {
    env.deployer().extend_ttl_for_contract_instance(env.current_contract_address(), KEEP_BELOW, KEEP_FOR);
}

/// Builds the byte strings that users sign.
pub struct Message(Bytes);

impl Message {
    pub fn new(env: &Env) -> Self {
        Message(Bytes::new(env))
    }

    /// Starts with plain text, as action strings do.
    pub fn text(env: &Env, s: &str) -> Self {
        Message(Bytes::from_slice(env, s.as_bytes()))
    }

    /// Appends a field with its length first (2 bytes, big-endian), so two
    /// different splits into fields never give the same bytes.
    pub fn field(mut self, b: &Bytes) -> Self {
        let len = u16::try_from(b.len()).expect("field too long");
        self.0.extend_from_array(&len.to_be_bytes());
        self.0.append(b);
        self
    }

    pub fn field_str(self, s: &str) -> Self {
        let b = Bytes::from_slice(self.0.env(), s.as_bytes());
        self.field(&b)
    }

    pub fn field_u64(self, n: u64) -> Self {
        let b = Bytes::from_array(self.0.env(), &n.to_be_bytes());
        self.field(&b)
    }

    /// Appends `:` and a decimal number.
    pub fn number(mut self, n: u64) -> Self {
        self.0.push_back(b':');
        self.0.append(&decimal(self.0.env(), n));
        self
    }

    /// Appends `:` and bytes in lowercase hex.
    pub fn hex(mut self, b: &BytesN<32>) -> Self {
        self.0.push_back(b':');
        self.0.append(&hex(b));
        self
    }

    /// Appends `:` and an address in its usual text form.
    pub fn address(mut self, a: &Address) -> Self {
        self.0.push_back(b':');
        self.0.append(&address_text(a));
        self
    }

    pub fn bytes(self) -> Bytes {
        self.0
    }
}

/// An address as text: `G...` for an account, `C...` for a contract.
pub fn address_text(a: &Address) -> Bytes {
    a.to_string().to_bytes()
}

/// The network's id in lowercase hex. Signed messages name it, so none can be
/// replayed on another network.
pub fn network(env: &Env) -> Bytes {
    hex(&env.ledger().network_id())
}

/// 32 bytes in lowercase hex.
pub fn hex(b: &BytesN<32>) -> Bytes {
    const DIGITS: &[u8; 16] = b"0123456789abcdef";
    let mut out = [0; 64];
    for (i, x) in b.to_array().iter().enumerate() {
        out[2 * i] = DIGITS[(x >> 4) as usize];
        out[2 * i + 1] = DIGITS[(x & 15) as usize];
    }
    Bytes::from_array(b.env(), &out)
}

pub fn decimal(env: &Env, mut n: u64) -> Bytes {
    let mut buf = [0; 20];
    let mut i = buf.len();
    loop {
        i -= 1;
        buf[i] = b'0' + (n % 10) as u8;
        n /= 10;
        if n == 0 {
            return Bytes::from_slice(env, &buf[i..]);
        }
    }
}

/// Whether `s` is 1 to `max` bytes of trimmed, printable UTF-8. Controls,
/// zero-width and direction-changing characters are refused, because they can
/// disguise what a text says.
pub fn is_plain_text(s: &String, max: u32) -> bool {
    let len = s.len() as usize;
    let mut buf = [0; 256];
    if len == 0 || s.len() > max || len > buf.len() {
        return false;
    }
    s.copy_into_slice(&mut buf[..len]);
    let Ok(text) = core::str::from_utf8(&buf[..len]) else {
        return false;
    };
    text.trim() == text
        && !text.chars().any(|c| {
            c.is_control()
                || matches!(c, '\u{ad}' | '\u{61c}' | '\u{180e}' | '\u{200b}'..='\u{200f}'
                    | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{206f}' | '\u{feff}' | '\u{fff9}'..='\u{fffb}'
                    | '\u{e0000}'..='\u{e007f}')
        })
}
