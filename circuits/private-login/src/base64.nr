//! Base64url without padding. The circuit encodes the decoded token and hashes
//! the result, so there is no decoder that could accept a second spelling.

global TABLE: [u8; 64] =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".as_bytes();

/// Encodes `N` bytes, a multiple of 3, as `M = N / 3 * 4` characters.
pub fn encode<let N: u32, let M: u32>(bytes: [u8; N]) -> [u8; M] {
    std::static_assert(N % 3 == 0, "length must be a multiple of 3");
    std::static_assert(M == N / 3 * 4, "wrong output length");
    let mut out = [0; M];
    for i in 0..N / 3 {
        let group = (bytes[3 * i] as Field) * 65536
            + (bytes[3 * i + 1] as Field) * 256
            + (bytes[3 * i + 2] as Field);
        // Safety: four 6-bit digits that add up to the group are its only ones.
        let digits = unsafe { split(group as u32) };
        let mut sum: Field = 0;
        for j in 0..4 {
            let digit = digits[j] as Field;
            digit.assert_max_bit_size::<6>();
            sum = sum * 64 + digit;
            out[4 * i + j] = TABLE[digits[j]];
        }
        assert(sum == group);
    }
    out
}

unconstrained fn split(group: u32) -> [u32; 4] {
    [group >> 18, (group >> 12) & 63, (group >> 6) & 63, group & 63]
}

#[test]
fn rfc4648_vectors() {
    let foobar: [u8; 8] = encode("foobar".as_bytes());
    assert(foobar == "Zm9vYmFy".as_bytes());
    let url: [u8; 4] = encode([0xfb, 0xff, 0xfe]);
    assert(url == "-__-".as_bytes());
    let zero: [u8; 4] = encode([0x66, 0, 0]);
    assert(zero == "ZgAA".as_bytes());
}
