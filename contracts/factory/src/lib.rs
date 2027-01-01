//! Makes the smart wallet of a Google identity, and crowd drops in any token.
//!
//! A wallet's address follows from the identity, so it is known, and can be
//! paid, before the wallet exists. Anyone may create anyone's wallet: it obeys
//! only the identity it was made for.
//!
//! A token drop works like an XLM crowd drop: one public link, one share per
//! Google account. Shares go to wallets, which can hold USDC without the
//! trustline that an ordinary Stellar account needs.
#![no_std]

mod drop;
pub use drop::*;

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, Address, BytesN, ContractExecutable, Env,
};
use totient_interface::{keep_instance, Identity};

#[contracttype]
enum Key {
    Login,
    /// The hash of the wallet contract's code.
    Code,
    Count,
    Drop(u32),
    /// Drop and identity -> true once paid.
    Claimed(u32, Identity),
}

#[contractevent]
pub struct WalletMade {
    #[topic]
    pub identity: Identity,
    pub wallet: Address,
}

#[contract]
pub struct TotientFactory;

#[contractimpl]
impl TotientFactory {
    pub fn __constructor(env: Env, login: Address, wallet_code: BytesN<32>) {
        env.storage().instance().set(&Key::Login, &login);
        env.storage().instance().set(&Key::Code, &wallet_code);
    }

    /// The address of an identity's wallet, whether or not it exists yet.
    pub fn wallet_of(env: Env, identity: Identity) -> Address {
        env.deployer().with_current_contract(identity).deployed_address()
    }

    /// Creates an identity's wallet and returns its address.
    pub fn make_wallet(env: Env, identity: Identity) -> Address {
        let store = env.storage().instance();
        let code: BytesN<32> = store.get(&Key::Code).unwrap();
        let login: Address = store.get(&Key::Login).unwrap();
        keep_instance(&env);
        let wallet = env
            .deployer()
            .with_current_contract(identity.clone())
            .deploy_contract(ContractExecutable::Wasm(code), (login, identity.clone()));
        WalletMade { identity, wallet: wallet.clone() }.publish(&env);
        wallet
    }
}
