use crate::Sender;
use soroban_sdk::{contractevent, Address, BytesN};
use totient_interface::Identity;

#[contractevent]
pub struct Deposited {
    #[topic]
    pub identity: Identity,
    pub from: Address,
    pub amount: i128,
    pub balance: i128,
}

#[contractevent]
pub struct Sent {
    #[topic]
    pub identity: Identity,
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub identity: Identity,
    pub to: Address,
    pub wallet: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Transferred {
    #[topic]
    pub from: Identity,
    #[topic]
    pub to: Identity,
    pub amount: i128,
}

#[contractevent]
pub struct GiftMade {
    #[topic]
    pub sender: Sender,
    pub link: BytesN<32>,
    pub amount: i128,
    pub expires: u64,
}

#[contractevent]
pub struct GiftClaimed {
    #[topic]
    pub identity: Identity,
    pub link: BytesN<32>,
    pub amount: i128,
}

#[contractevent]
pub struct GiftReturned {
    #[topic]
    pub sender: Sender,
    pub link: BytesN<32>,
    pub amount: i128,
}
