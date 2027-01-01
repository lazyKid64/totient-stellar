use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Error {
    /// The key registry is paused, so no money moves.
    Paused = 501,
    /// Below the smallest deposit (0.1 XLM) or payment (0.01 XLM).
    AmountTooSmall = 502,
    /// The account holds less than that.
    NotEnough = 503,
    /// A session can spend 50 XLM.
    SessionLimit = 504,
    /// An account can hold 100 XLM.
    BalanceLimit = 505,
    /// The contract can hold 10,000 XLM.
    ContractLimit = 506,
    /// Cannot pay yourself.
    ToSelf = 507,
    /// Cannot send to this contract.
    BadRecipient = 508,
    /// The wallet is not linked to a Google account.
    NotLinked = 509,
    /// A gift holds 0.1 to 100 XLM.
    BadGiftAmount = 510,
    /// A gift link lasts 1 hour to 30 days.
    BadGiftLife = 511,
    /// The link key was already used.
    LinkUsed = 512,
    /// A sender can have 10 open gifts.
    TooManyGifts = 513,
    /// No open gift for this link.
    NoGift = 514,
    /// The gift link expired.
    GiftExpired = 515,
    /// Only the sender can take a gift back.
    NotSender = 516,
}
