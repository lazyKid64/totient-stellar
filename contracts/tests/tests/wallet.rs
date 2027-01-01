//! The smart wallet: what approves a transaction, and what does not.
use p256::ecdsa::{signature::Signer, Signature, SigningKey};
use soroban_sdk::{
    auth::{Context, ContractContext},
    vec, Address, Bytes, BytesN, IntoVal, Symbol, Vec,
};
use totient_tests::*;
use totient_wallet::{Approval, Assertion, Error as E, TotientWallet, TotientWalletClient, RECOVERY_WAIT};

const PAYLOAD: [u8; 32] = [7; 32];

struct Owned {
    w: World,
    a: Browser,
    address: Address,
    seq: core::cell::Cell<u64>,
}

fn owned() -> Owned {
    let w = World::new();
    let a = Browser::new(1);
    let alice = w.sign_in("alice", &a);
    let address = w.env.register(TotientWallet, (&w.login.address, &alice));
    Owned { w, a, address, seq: 0.into() }
}

fn passkey() -> SigningKey {
    SigningKey::from_slice(&[9; 32]).unwrap()
}

impl Owned {
    fn wallet(&self) -> TotientWalletClient<'_> {
        TotientWalletClient::new(&self.w.env, &self.address)
    }

    /// What the network asks the wallet when someone calls `name` on `target`.
    fn context(&self, target: &Address, name: &str) -> Context {
        let fn_name = Symbol::new(&self.w.env, name);
        Context::Contract(ContractContext { contract: target.clone(), fn_name, args: vec![&self.w.env] })
    }

    fn approval(&self, b: &Browser, seq: u64, passkey: Option<Assertion>) -> Approval {
        let action = format!("wallet:{}", hex::encode(PAYLOAD));
        let sig = self.w.sign(b, Some(&self.address), &action, seq);
        Approval { session: self.w.session(b), seq, sig, passkey: Vec::from_iter(&self.w.env, passkey) }
    }

    fn check(&self, by: Approval, contexts: &Vec<Context>) -> Result<(), Option<E>> {
        let payload = BytesN::from_array(&self.w.env, &PAYLOAD);
        let r = self.w.env.try_invoke_contract_check_auth::<E>(
            &self.address,
            &payload,
            by.into_val(&self.w.env),
            contexts,
        );
        r.map_err(|e| e.ok())
    }

    /// Alice's next approval of a token transfer.
    fn transfer(&self, passkey: Option<Assertion>) -> Result<(), Option<E>> {
        let contexts = vec![&self.w.env, self.context(&self.w.xlm.address, "transfer")];
        let r = self.check(self.approval(&self.a, self.seq.get(), passkey), &contexts);
        if r.is_ok() {
            self.seq.set(self.seq.get() + 1);
        }
        r
    }

    fn assertion(&self, payload: &[u8; 32], flags: u8, kind: &str) -> Assertion {
        let env = &self.w.env;
        let challenge = base64url(payload);
        let client =
            format!(r#"{{"type":"{kind}","challenge":"{challenge}","origin":"https://example.com"}}"#);
        let mut data = vec_of(&[1; 32]);
        data.extend([flags, 0, 0, 0, 0]);
        let mut signed = data.clone();
        signed.extend(sha256(env, client.as_bytes()));
        let sig: Signature = passkey().sign(&signed);
        let sig = sig.normalize_s().unwrap_or(sig);
        Assertion {
            authenticator_data: Bytes::from_slice(env, &data),
            client_data: Bytes::from_slice(env, client.as_bytes()),
            signature: BytesN::from_array(env, &sig.to_bytes().into()),
        }
    }

    fn set_passkey(&self) {
        let key = passkey().verifying_key().to_encoded_point(false);
        let key = BytesN::from_array(&self.w.env, key.as_bytes().try_into().unwrap());
        self.wallet().set_passkey(&key, &Bytes::from_slice(&self.w.env, b"credential"));
    }
}

fn vec_of(b: &[u8]) -> std::vec::Vec<u8> {
    b.to_vec()
}

#[test]
fn only_its_google_account_approves() {
    let o = owned();
    let b = Browser::new(2);
    o.w.sign_in("bob", &b);
    let contexts = vec![&o.w.env, o.context(&o.w.xlm.address, "transfer")];
    assert_eq!(o.check(o.approval(&b, 0, None), &contexts), Err(Some(E::NotOwner)));
    assert_eq!(o.transfer(None), Ok(()));
    // The same approval does not work twice, and neither does one for another payload.
    assert!(o.check(o.approval(&o.a, 0, None), &contexts).is_err());
    let mut other = o.approval(&o.a, 1, None);
    other.sig = o.w.sign(&o.a, Some(&o.address), "wallet:00", 1);
    assert!(o.check(other, &contexts).is_err());
}

#[test]
fn a_passkey_is_needed_once_set() {
    let o = owned();
    o.set_passkey();
    assert_eq!(o.transfer(None), Err(Some(E::PasskeyNeeded)));
    assert_eq!(o.transfer(Some(o.assertion(&PAYLOAD, 5, "webauthn.get"))), Ok(()));
    // Another payload, no fingerprint or face, and a registration are refused.
    assert_eq!(o.transfer(Some(o.assertion(&[8; 32], 5, "webauthn.get"))), Err(Some(E::BadPasskey)));
    assert_eq!(o.transfer(Some(o.assertion(&PAYLOAD, 1, "webauthn.get"))), Err(Some(E::BadPasskey)));
    assert_eq!(o.transfer(Some(o.assertion(&PAYLOAD, 5, "webauthn.create"))), Err(Some(E::BadPasskey)));
    let mut forged = o.assertion(&PAYLOAD, 5, "webauthn.get");
    forged.signature = BytesN::from_array(&o.w.env, &[3; 64]);
    assert!(o.transfer(Some(forged)).is_err());
    o.wallet().remove_passkey();
    assert_eq!(o.transfer(None), Ok(()));
}

#[test]
fn a_lost_passkey_is_removed_after_three_days() {
    let o = owned();
    let env = &o.w.env;
    o.w.refuses(E::NoPasskey as u32, o.wallet().try_recover());
    o.set_passkey();
    o.w.refuses(E::NoRecovery as u32, o.wallet().try_finish_recovery());

    // Google alone may ask for the removal, but for nothing beside it.
    let recover = o.context(&o.address, "recover");
    let remove = o.context(&o.address, "remove_passkey");
    let elsewhere = o.context(&o.w.xlm.address, "recover");
    let transfer = o.context(&o.w.xlm.address, "transfer");
    for contexts in [vec![env, recover.clone(), transfer], vec![env, remove], vec![env, elsewhere], vec![env]]
    {
        assert_eq!(o.check(o.approval(&o.a, 0, None), &contexts), Err(Some(E::PasskeyNeeded)));
    }
    assert_eq!(o.check(o.approval(&o.a, 0, None), &vec![env, recover]), Ok(()));

    assert_eq!(o.wallet().recover(), NOW + RECOVERY_WAIT);
    o.w.refuses(E::TooEarly as u32, o.wallet().try_finish_recovery());
    o.wallet().cancel_recovery();
    o.w.set_time(NOW + RECOVERY_WAIT);
    o.w.refuses(E::NoRecovery as u32, o.wallet().try_finish_recovery());
    o.wallet().recover();
    o.w.set_time(NOW + 2 * RECOVERY_WAIT);
    o.wallet().finish_recovery();
    assert_eq!(o.wallet().info().passkey, None);
}

#[test]
fn nobody_else_changes_the_passkey() {
    let o = owned();
    o.w.env.set_auths(&[]);
    let key = BytesN::from_array(&o.w.env, &[4; 65]);
    assert!(o.wallet().try_set_passkey(&key, &Bytes::new(&o.w.env)).is_err());
    assert!(o.wallet().try_remove_passkey().is_err());
    assert!(o.wallet().try_recover().is_err());
    assert!(o.wallet().try_cancel_recovery().is_err());
}
