use soroban_sdk::contracterror;

/// Why the contract refused. Codes below 100 mean the same as in the login
/// contract.
#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// The session must end within the next hour.
    SessionWindow = 28,
    /// The session key signed in before.
    SessionInUse = 31,
    /// No session for this key.
    UnknownSession = 32,
    /// The session ended.
    SessionExpired = 33,
    /// Not the next sequence number.
    WrongSequence = 34,
    /// An action is 1 to 512 bytes.
    ActionLength = 35,
    /// Actions that start with `totient:` are reserved.
    ReservedAction = 36,
    /// The proof does not show a Google sign-in for this session and identity.
    BadProof = 1101,
}
