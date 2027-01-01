use soroban_sdk::{contractevent, Address, BytesN, String, Vec};

#[contractevent]
pub struct KeyApproved {
    #[topic]
    pub kid: String,
    pub attester: Address,
    pub modulus_hash: BytesN<32>,
    pub approvals: u32,
    pub threshold: u32,
}

/// The key reached the threshold: it is new, or renewed.
#[contractevent]
pub struct KeyAccepted {
    #[topic]
    pub kid: String,
    pub modulus_hash: BytesN<32>,
    pub active_from: u64,
    pub expires: u64,
}

#[contractevent]
pub struct KeyVetoed {
    #[topic]
    pub kid: String,
    pub attester: Address,
    pub reason: String,
}

#[contractevent]
pub struct KeyRevokeVote {
    #[topic]
    pub kid: String,
    pub attester: Address,
    pub votes: u32,
    pub revoked: bool,
}

#[contractevent]
pub struct Paused {
    pub by: Address,
    pub reason: String,
}

#[contractevent]
pub struct UnpauseVote {
    pub attester: Address,
    pub votes: u32,
    pub lifted: bool,
}

#[contractevent]
pub struct AttestersScheduled {
    pub attesters: Vec<Address>,
    pub threshold: u32,
    pub eta: u64,
}

#[contractevent]
pub struct AttestersChanged {
    pub attesters: Vec<Address>,
    pub threshold: u32,
}

#[contractevent]
pub struct AdminScheduled {
    pub to: Address,
    pub eta: u64,
}

#[contractevent]
pub struct AdminChanged {
    pub from: Address,
    pub to: Address,
}

#[contractevent]
pub struct CancelVote {
    pub by: Address,
    pub votes: u32,
    pub cancelled: bool,
}
