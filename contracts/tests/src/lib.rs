//! Every contract deployed together on a test ledger, with a stand-in for
//! Google: an RSA key made on the spot that signs real ID tokens.
//!
//! The byte encodings are written out again here, independently of the
//! contracts, because a browser has to build the same bytes.
use ed25519_dalek::{Signer, SigningKey};
use rsa::{pkcs1v15, sha2::Sha256, signature::SignatureEncoding, traits::PublicKeyParts, RsaPrivateKey};
use serde_json::json;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Bytes, BytesN, Env, String, Vec,
};
use std::sync::OnceLock;
use totient_account::TotientAccountClient;
use totient_badge::TotientBadgeClient;
use totient_drop::TotientDropClient;
use totient_guestbook::TotientGuestbookClient;
use totient_keys::TotientKeysClient;
use totient_login::TotientLoginClient;
use totient_org::TotientOrgClient;
use totient_poll::TotientPollClient;

pub const NOW: u64 = 1_797_000_000;
pub const DELAY: u64 = 600;
pub const CLIENT_ID: &str = "test-app.apps.googleusercontent.com";
pub const KID: &str = "test-key-1";
pub const XLM: i128 = 10_000_000;

/// "Google's" signing key. Making one is slow, so all tests share it.
pub fn google() -> &'static RsaPrivateKey {
    static KEY: OnceLock<RsaPrivateKey> = OnceLock::new();
    KEY.get_or_init(new_rsa_key)
}

pub fn new_rsa_key() -> RsaPrivateKey {
    RsaPrivateKey::new(&mut rand::thread_rng(), 2048).unwrap()
}

pub fn modulus(env: &Env, key: &RsaPrivateKey) -> BytesN<256> {
    BytesN::from_array(env, &key.n().to_bytes_be().try_into().unwrap())
}

pub fn sha256(env: &Env, b: &[u8]) -> [u8; 32] {
    env.crypto().sha256(&Bytes::from_slice(env, b)).to_array()
}

/// Length-prefixed fields, as every signed message has them.
pub fn fields(parts: &[&[u8]]) -> std::vec::Vec<u8> {
    parts.iter().flat_map(|p| [&(p.len() as u16).to_be_bytes()[..], p].concat()).collect()
}

/// A browser's session key.
pub struct Browser {
    pub key: SigningKey,
    pub expires: u64,
}

impl Browser {
    pub fn new(seed: u8) -> Self {
        Browser { key: SigningKey::from_bytes(&[seed; 32]), expires: NOW + 1800 }
    }

    pub fn public(&self) -> [u8; 32] {
        self.key.verifying_key().to_bytes()
    }
}

pub struct World {
    pub env: Env,
    pub attesters: Vec<Address>,
    pub admin: Address,
    pub keys: TotientKeysClient<'static>,
    pub login: TotientLoginClient<'static>,
    pub poll: TotientPollClient<'static>,
    pub guestbook: TotientGuestbookClient<'static>,
    pub org: TotientOrgClient<'static>,
    pub account: TotientAccountClient<'static>,
    pub badge: TotientBadgeClient<'static>,
    pub drop: TotientDropClient<'static>,
    pub xlm: TokenClient<'static>,
    pub mint: StellarAssetClient<'static>,
}

impl World {
    /// Everything deployed, with Google's key past its public delay.
    pub fn new() -> Self {
        let w = Self::without_keys();
        for i in 0..2 {
            w.keys.propose_key(&w.attesters.get(i).unwrap(), &w.text(KID), &modulus(&w.env, google()));
        }
        w.set_time(NOW);
        w
    }

    /// Everything deployed, `DELAY` seconds before `NOW`, with no Google key.
    pub fn without_keys() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(NOW - DELAY);
        let admin = Address::generate(&env);
        let attesters = vec![&env, Address::generate(&env), Address::generate(&env), Address::generate(&env)];
        let keys = env.register(totient_keys::TotientKeys, (&admin, &attesters, 2u32, DELAY));
        let login = env.register(totient_login::TotientLogin, (&keys, String::from_str(&env, CLIENT_ID)));
        let poll = env.register(totient_poll::TotientPoll, (&login, &admin));
        let guestbook = env.register(totient_guestbook::TotientGuestbook, (&login,));
        let org = env.register(totient_org::TotientOrg, (&login,));
        let asset = env.register_stellar_asset_contract_v2(admin.clone()).address();
        let account = env.register(totient_account::TotientAccount, (&login, &keys, &asset));
        let badge = env.register(totient_badge::TotientBadge, (&login,));
        let drop = env.register(totient_drop::TotientDrop, (&login, &account, &asset));
        World {
            keys: TotientKeysClient::new(&env, &keys),
            login: TotientLoginClient::new(&env, &login),
            poll: TotientPollClient::new(&env, &poll),
            guestbook: TotientGuestbookClient::new(&env, &guestbook),
            org: TotientOrgClient::new(&env, &org),
            account: TotientAccountClient::new(&env, &account),
            badge: TotientBadgeClient::new(&env, &badge),
            drop: TotientDropClient::new(&env, &drop),
            xlm: TokenClient::new(&env, &asset),
            mint: StellarAssetClient::new(&env, &asset),
            env,
            attesters,
            admin,
        }
    }

    pub fn set_time(&self, t: u64) {
        self.env.ledger().set_timestamp(t);
    }

    pub fn text(&self, s: &str) -> String {
        String::from_str(&self.env, s)
    }

    pub fn network(&self) -> std::string::String {
        hex::encode(self.env.ledger().network_id().to_array())
    }

    /// The nonce a browser asks Google to sign.
    pub fn nonce(&self, contract: &str, b: &Browser) -> std::string::String {
        let hash = sha256(
            &self.env,
            &fields(&[
                b"totient/v1/nonce",
                self.network().as_bytes(),
                contract.as_bytes(),
                &b.public(),
                &b.expires.to_be_bytes(),
            ]),
        );
        base64url(&hash)
    }

    /// The claims of an honest token for `b` to sign in to the login contract.
    pub fn claims(&self, sub: &str, b: &Browser) -> serde_json::Value {
        json!({
            "iss": "https://accounts.google.com", "azp": CLIENT_ID, "aud": CLIENT_ID, "sub": sub,
            "iat": NOW - 100, "exp": NOW + 3400, "nonce": self.nonce(&address(&self.login.address), b),
        })
    }

    pub fn token(&self, claims: &serde_json::Value, signer: &RsaPrivateKey) -> Bytes {
        let header = json!({"alg": "RS256", "kid": KID, "typ": "JWT"});
        let input = format!(
            "{}.{}",
            base64url(header.to_string().as_bytes()),
            base64url(claims.to_string().as_bytes())
        );
        let key = pkcs1v15::SigningKey::<Sha256>::new(signer.clone());
        let sig = rsa::signature::Signer::sign(&key, input.as_bytes()).to_vec();
        Bytes::from_slice(&self.env, format!("{input}.{}", base64url(&sig)).as_bytes())
    }

    pub fn honest_token(&self, sub: &str, b: &Browser) -> Bytes {
        self.token(&self.claims(sub, b), google())
    }

    /// Signs Google account `sub` in from browser `b`.
    pub fn sign_in(&self, sub: &str, b: &Browser) -> BytesN<32> {
        self.login.login(&self.honest_token(sub, b), &self.session(b), &b.expires)
    }

    /// Links `wallet` to Google account `sub`.
    pub fn link(&self, sub: &str, b: &Browser, wallet: &Address) -> BytesN<32> {
        let contract = format!("{}#link:{}", address(&self.login.address), address(wallet));
        let mut claims = self.claims(sub, b);
        claims["nonce"] = self.nonce(&contract, b).into();
        self.login.link_wallet(wallet, &self.token(&claims, google()), &self.session(b), &b.expires)
    }

    pub fn session(&self, b: &Browser) -> BytesN<32> {
        BytesN::from_array(&self.env, &b.public())
    }

    /// A session key's signature over an action for the contract `caller`.
    pub fn sign(&self, b: &Browser, caller: Option<&Address>, action: &str, seq: u64) -> BytesN<64> {
        let caller = caller.map(address).unwrap_or_default();
        self.sign_bytes(
            b,
            &fields(&[
                b"totient/v2/action",
                self.network().as_bytes(),
                address(&self.login.address).as_bytes(),
                caller.as_bytes(),
                action.as_bytes(),
                &seq.to_be_bytes(),
            ]),
        )
    }

    pub fn sign_bytes(&self, b: &Browser, message: &[u8]) -> BytesN<64> {
        BytesN::from_array(&self.env, &b.key.sign(message).to_bytes())
    }

    /// Runs `f` and checks that it fails with contract error `code`.
    pub fn refuses<T, E, F>(
        &self,
        code: u32,
        result: Result<Result<T, E>, Result<F, soroban_sdk::InvokeError>>,
    ) where
        F: Into<soroban_sdk::Error>,
    {
        let want = soroban_sdk::Error::from_contract_error(code);
        match result {
            Err(Ok(e)) => assert_eq!(e.into(), want),
            Err(Err(soroban_sdk::InvokeError::Contract(c))) => assert_eq!(c, code),
            Err(Err(soroban_sdk::InvokeError::Abort)) => panic!("trapped, wanted error {code}"),
            Ok(_) => panic!("accepted, wanted error {code}"),
        }
    }
}

impl Default for World {
    fn default() -> Self {
        Self::new()
    }
}

pub fn address(a: &Address) -> std::string::String {
    a.to_string().to_string()
}

pub fn base64url(b: &[u8]) -> std::string::String {
    const ALPHABET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = std::string::String::new();
    let (mut bits, mut n) = (0u32, 0);
    for &x in b {
        bits = bits << 8 | x as u32;
        n += 8;
        while n >= 6 {
            n -= 6;
            out.push(ALPHABET[(bits >> n & 63) as usize] as char);
        }
    }
    if n > 0 {
        out.push(ALPHABET[(bits << (6 - n) & 63) as usize] as char);
    }
    out
}
