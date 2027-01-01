use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// The registry is paused.
    Paused = 101,
    /// No key with this id reached the threshold.
    UnknownKey = 102,
    /// The key was revoked for good.
    Revoked = 103,
    /// The key was vetoed during its public delay.
    Vetoed = 104,
    /// The key is still in its public delay.
    InDelay = 105,
    /// The key passed its 30 days and was not renewed.
    Expired = 106,
    /// The modulus is not an odd 2048-bit number.
    BadModulus = 107,
    /// A key id is 1 to 128 letters, digits, `-`, `_` or `.`.
    BadKeyId = 108,
    /// The id is registered with another modulus. Revoke that first.
    KeyIdInUse = 109,
    /// The key is past its delay. Use `revoke`.
    AlreadyActive = 110,
    /// The caller is not an attester.
    NotAttester = 111,
    /// This attester already voted.
    AlreadyVoted = 112,
    /// The registry is not paused.
    NotPaused = 113,
    /// A reason is 1 to 200 bytes of plain text.
    BadReason = 114,
    /// The caller is not the admin.
    NotAdmin = 115,
    /// 1 to 9 different attesters, and a threshold no larger than that.
    BadAttesters = 116,
    /// A change is already scheduled. Apply or cancel it first.
    AlreadyScheduled = 117,
    /// No change is scheduled.
    NothingScheduled = 118,
    /// The scheduled change is still in its public delay.
    TooEarly = 119,
}
