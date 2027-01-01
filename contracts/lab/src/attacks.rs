// Written by tools/gen_lab.py. Do not edit.

pub struct Attack {
    pub name: &'static str,
    pub what: &'static str,
    /// The login contract's error code this must get, or 0 to pass.
    pub expect: u32,
    pub expires: u64,
    pub token: &'static str,
}

/// The login contract these tokens name.
pub const LOGIN: &str = "CAU2M6M4XVGJRVTESO437C67EWNGVMTT35HUT5GIBM5LERJVWUEON5FQ";
/// The moment the tokens are checked at, in Unix seconds.
pub const LAB_NOW: u64 = 1797400000;
pub const LAB_SESSION: [u8; 32] = [
    0x5c, 0xd2, 0xb2, 0xe1, 0xac, 0x01, 0x60, 0xf0, 0x41, 0xed, 0x00, 0x8c, 0x4c, 0xec, 0x02, 0xa5, 0x61,
    0xc7, 0x93, 0x35, 0xc1, 0xcc, 0x52, 0xca, 0xde, 0x61, 0x83, 0x3b, 0x8c, 0x9b, 0x40, 0x66,
];
pub const LAB_MODULUS: [u8; 256] = [
    0x9b, 0x77, 0x15, 0xe2, 0x5c, 0x98, 0x00, 0x4a, 0x38, 0x75, 0x2a, 0xcc, 0x75, 0x80, 0xe1, 0x1a, 0x7f,
    0xe1, 0x2b, 0xd9, 0x1c, 0x28, 0x09, 0x31, 0xf2, 0x5e, 0x07, 0x77, 0x73, 0x33, 0x6d, 0x62, 0x2a, 0x9b,
    0xa2, 0xca, 0x63, 0x65, 0x19, 0x52, 0x8c, 0x4c, 0x2a, 0xcb, 0xc6, 0xdd, 0x8b, 0x44, 0xe5, 0xd9, 0xe2,
    0xf8, 0xa4, 0x0e, 0x47, 0x93, 0x8f, 0x3f, 0xdd, 0x29, 0x38, 0x16, 0x9f, 0x81, 0x05, 0xfd, 0x45, 0x82,
    0xff, 0x4f, 0x66, 0x46, 0x23, 0xf1, 0xa4, 0x6a, 0x37, 0xcf, 0x9b, 0x3f, 0x27, 0x11, 0xf5, 0xb1, 0xd5,
    0x69, 0x15, 0xa3, 0x12, 0x57, 0xbc, 0x11, 0xe6, 0x36, 0x5f, 0x9c, 0x18, 0xa4, 0xaa, 0x16, 0x4d, 0x31,
    0xaa, 0xff, 0x26, 0x80, 0x0a, 0x74, 0xb1, 0xcf, 0xca, 0x7f, 0xbb, 0x24, 0x36, 0xd1, 0xbd, 0xac, 0x39,
    0x3a, 0x67, 0x6c, 0xef, 0xd7, 0xfc, 0x29, 0x80, 0xc7, 0xe3, 0xcb, 0x09, 0xd7, 0x1e, 0xc2, 0x93, 0x55,
    0x11, 0xa7, 0xbf, 0xf2, 0xbb, 0x50, 0x20, 0x66, 0x7a, 0x81, 0x62, 0xb5, 0xd3, 0x2e, 0xf2, 0x0a, 0x0b,
    0x17, 0xe7, 0xff, 0x54, 0x2c, 0x02, 0x0a, 0x02, 0x7c, 0xf1, 0x2d, 0x79, 0x66, 0x50, 0xf2, 0x50, 0xa8,
    0xeb, 0x90, 0x37, 0x74, 0xea, 0xf4, 0xfd, 0x60, 0xa4, 0x4e, 0x7a, 0xc0, 0x00, 0x1e, 0xc7, 0x69, 0xeb,
    0x07, 0xf7, 0xa4, 0x38, 0x6e, 0xaf, 0x16, 0xf4, 0x7e, 0xe4, 0x28, 0x67, 0x9f, 0x22, 0x53, 0x77, 0x8c,
    0xa0, 0x03, 0xc0, 0x9c, 0xfd, 0xb1, 0x13, 0x39, 0xe3, 0x6e, 0x79, 0x6b, 0x12, 0x41, 0xe1, 0x2c, 0x5d,
    0x3b, 0x24, 0x74, 0xb3, 0xa1, 0xaf, 0x6a, 0x44, 0x9f, 0x20, 0x97, 0x1a, 0x41, 0x12, 0x78, 0xde, 0x54,
    0x76, 0xe8, 0x68, 0xc9, 0x27, 0x84, 0x18, 0x73, 0xd8, 0x38, 0x52, 0x0f, 0xb7, 0x61, 0xed, 0xef, 0x84,
    0xa1,
];

pub const ATTACKS: &[Attack] = &[
    Attack {
        name: "Honest token (control)",
        what: "A correctly signed token for this session. It must pass, or the lab proves nothing.",
        expect: 0,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.l0HgmK98V8T4uQQ6cyXvXiNff8Dcl2XQGsdCwqWQftAjIVhrXhSfBUUPNVsWoGBt1JSvAerYOiQpNujn_cQSdIfB8U1G1OUSQ2CidzkE4EQXjUuGGw3Jl34y9KENCPA_JE-EVwca9HWTBRl6NgDLbp98Vge8nYgNmhByyDtfb5aF04VRReHPCAndXtQAb1Tek___NWsfeNMtcgFDOb3X1Qri3R1sfuFYUGcjgyQRP535g3ZpWECpeoO1ddAaKlbdG92e_mlZashCWXEQjprTLf4IPN0dGwn5O-4PGMWypaYDx-6y6TcIai3ZxTklJZqYbR3tJrpdSlZgW77UwwmpXQ",
    },
    Attack {
        name: "Tampered claims",
        what: "Change the account number after Google signed the token.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6Ijk5OTk5OTk5OTk5OTk5OTk5OTk5OSIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.l0HgmK98V8T4uQQ6cyXvXiNff8Dcl2XQGsdCwqWQftAjIVhrXhSfBUUPNVsWoGBt1JSvAerYOiQpNujn_cQSdIfB8U1G1OUSQ2CidzkE4EQXjUuGGw3Jl34y9KENCPA_JE-EVwca9HWTBRl6NgDLbp98Vge8nYgNmhByyDtfb5aF04VRReHPCAndXtQAb1Tek___NWsfeNMtcgFDOb3X1Qri3R1sfuFYUGcjgyQRP535g3ZpWECpeoO1ddAaKlbdG92e_mlZashCWXEQjprTLf4IPN0dGwn5O-4PGMWypaYDx-6y6TcIai3ZxTklJZqYbR3tJrpdSlZgW77UwwmpXQ",
    },
    Attack {
        name: "Loose PKCS#1 padding",
        what: "A real RSA signature over a padding variant (DigestInfo without NULL) that lax verifiers accept.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.iukwlb5DFYFTxODSKUQYiAQQBWOMIjHFdkrrlfeRHQethXqEmdgOfw7MYZNjxOtDb0Mb7Pd7xe-aaFJGPmECYjzLujPVzBuXpAEQT2nftJVntYFPTo33A0N3e15ti5AovD_qhB0s5JP221BVHcDp0zg9klee89Rg6NLZ52XCLXz1dRNIWL3SHy81aq9oVrNy7H7ITB8zX3hC7VdORg3Q12nJx1JIwe5vmwBv6Lkk5o3PqlS8NRBkUWqBarr0xgsug2QFKn6NIL0FSxbv1ZtQPPvMfGBYt7Ye_ixsCKT90DoivvNGa5Q1SF1q3Nk3Q7Yf4V_yhxJn5GWC8CYOJfmk8g",
    },
    Attack {
        name: "Signature above the modulus",
        what: "Add the modulus to a valid signature: same value mod n, different bytes.",
        expect: 26,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg3OSwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.wwRYAXvo_V4PvX9ThP4CRZLb6ek3AqYqWipmVByB5KVKTYF8Z33frNRLgr9AEuVJdFB9W8tFDiF8jO4jgrhJ5UtoIca1q2G0DEXfG0EZCl6quQgOqbvs3nYWFDVBY_t0YPefgD8WlBAWHdu8l29KS0-fg5HdKvX7qHKIDkbof7FuSyfIEGbIQkoY5d1WJHPj5GcqOhyVIGLeoLJcuKsKWsQkZZ6sBhfSmU71eO5ZJoPBDnTFzJjhbzjKuXP0ohSBm2EtgV2dMoVMC_HbQMQ31vZaXDUi9h5qQHf2__LYmXeAFa8-C10A15mWMccsRZuesR-5q1ffgfwVs-r9Jy_d9A",
    },
    Attack {
        name: "Short signature",
        what: "Drop the signature's leading byte, as some encoders do.",
        expect: 25,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.QeCYr3xXxPi5BDpzJe9eI19_wNyXZdAax0LCpZB-0CMhWGteFJ8FRQ81WxagYG3UlK8B6tg6JCk26Of9xBJ0h8HxTUbU5RJDYKJ3OQTgRBeNS4YbDcmXfjL0oQ0I8D8kT4RXBxr0dZMFGXo2AMtun3xWB7ydiA2aEHLIO19vloXThVFF4c8ICd1e1ABvVN6T__81ax940y1yAUM5vdfVCuLdHWx-4VhQZyODJBE_nfmDdmlYQKl6g7V10BoqVt0b3Z7-aVlqyEJZcRCOmtMt_gg83R0bCfk77g8YxbKlpgPH7rLpNwhqLdnFOSUlmphtHe0mul1KVmBbvtTDCald",
    },
    Attack {
        name: "alg: none",
        what: "An unsigned token that claims it needs no signature.",
        expect: 4,
        expires: 1797401800,
        token: "eyJhbGciOiJub25lIiwia2lkIjoibGFiLTEifQ.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.",
    },
    Attack {
        name: "HS256 key confusion",
        what: "Sign with HMAC, using the public RSA key as the secret.",
        expect: 4,
        expires: 1797401800,
        token: "eyJhbGciOiJIUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.uiMaRge8yi0cJpFjjLQ6czyE1g64f__X5agfAu73uDg",
    },
    Attack {
        name: "Key URL injection (jku)",
        what: "Point the verifier at an attacker's key set in the header.",
        expect: 7,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIiwiamt1IjoiaHR0cHM6Ly9ldmlsLmV4YW1wbGUva2V5cyJ9.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.M-h66b1P7mUx5q04CGdC_PJMQuWT5w1lt5KboJE2Q71-TaUE-maYSY9tP-GQlqZUgB-29f1DT2Sk1BDsNAj83KTp7gzAbjsdiKTa6YJ-Zw7CYPOT-cl99ZPBaD4zIr2jnplTWdsd-W9TattzSkeDzADb1ssN8jn2ekKE0Ruhc8CIBncsIPG_jLaJfTfcc7BtHKrH25KMVj8UUNU-S8xlzjZCtQo0GVoGgbR5s8Pq8YmklGcYa4JvGdW8ubJryNUuidOPeixgFqnnFrv2ofO_J-NyhVAWWqpsI_P8rd-jgdWXIioGuOgofLPFXwqnNQfS5HIoXBXIthRK0Gau-b7aCg",
    },
    Attack {
        name: "Token for another app",
        what: "A genuine token issued to a different client ID.",
        expect: 13,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJhdWQiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJzdWIiOiIxMTAxNjk0ODQ0NzQzODYyNzYzMzQiLCJpYXQiOjE3OTczOTk4ODAsImV4cCI6MTc5NzQwMzQ4MCwibm9uY2UiOiJxMWxpX2ZrY21iSEFGMGRHQl80V3BnY2dYOGlXQ0JOZkFsQmxOV1hBNzF3In0.arscIaJNMsalTdMmGs0eabOnDkzvLbBrLaghf_PedRlsABOm3YFCladQX3PnGci8UEZnzececK2fB0qmPbAlS6UE9RYmxI4zE1BlX-6u3VYX_nKfUp7q4SHtwEAkEt2hXOUYgEtUyfNU-0sggEs3ZaprN0t1Xn9z5baK4fXtpYunbCXSYJkATO1GXc1j-XPe3klR850kUQ5V1_QtB3MpwHdiQC0_VgYD70MAExegTh0gqQ0Mbu7uF8TDeFzMoaji6wSl-Y3xmkQyaqlU5xl1IFtvB26ERbVAyfmKLWmUS9Hhz60uULmgu7yf7oghZKZrQAXPwDJB4dFqqxcURMPZiw",
    },
    Attack {
        name: "Look-alike issuer",
        what: "An issuer that only looks like Google.",
        expect: 12,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20uZXZpbC5leGFtcGxlIiwiYXpwIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsImF1ZCI6IjEwNzk3NjgyNjMxMDEtNnRiaWw2cXNtdDZyZGQ2b2pyY29mMmhtcWFvZDZrOGQuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJzdWIiOiIxMTAxNjk0ODQ0NzQzODYyNzYzMzQiLCJpYXQiOjE3OTczOTk4ODAsImV4cCI6MTc5NzQwMzQ4MCwibm9uY2UiOiJxMWxpX2ZrY21iSEFGMGRHQl80V3BnY2dYOGlXQ0JOZkFsQmxOV1hBNzF3In0.Bw--kUY2EOqMmIpXanx9cVdxUp9tlbLLGTO-y8NGLnLqav_vBfslDNkiPUYMUpDF1aGg-MdO5A2DoYQMZaqwjVXrBiQzx6YCmHUdAzy4PveaT01sOIcifKri67-v1A56h2J7HYWDhJrV2PkVkiE5Sjv9Ck7DoipACReKshcXni31pEaCcQZ7YmEg3V0vG---vPwVQEpJVUuJ8eIFeEisAWLmmSercLZtb4KSPdj5CtFIFhqyYfRnttwrW4hcFXvFuf3YETayhw8E2BnKmWCBVMOAIeaSdlYnuBeFGMlEtIl7Koa7SaxjS9QhpnH8qs_4-H46vvDfUXgM4j2OLb_fZw",
    },
    Attack {
        name: "Expired token",
        what: "A token whose exp has passed.",
        expect: 16,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5NjAwMCwiZXhwIjoxNzk3Mzk5NjAwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.XhnrDb7fLPNtiz6bf78PuqLjm1QRnMa1HKcSP6oGYGWA7yqsXn4HRS-qI9nXQMlBJ3tnmCK0rJkaiGpkmDiF2_LZNwbZsd9RiE5ySSUcsvq2XI9Q_pkuXC8pIsCoVU9OnONU2nFWPdFk4pXYkOYnBryQ8m5usdILGQNRTp4lN51yOVoaHJ-vVeET6FIAe6pXJRWlbKEm4lqxvwNqp4JWPiEyt4ULM4cjsb4YLrocmzxZDwr27DJ_pxOEhChr7ZccodI3qvi_D8GPfNGNPTIe6Jt3Mab0o0kszibH3ONBTXyvitpzuF3vgMHSdJnuRhvujyXKBW1HR7GMyS9Cy-uvkw",
    },
    Attack {
        name: "Replay on another network",
        what: "A token whose nonce binds another Stellar network.",
        expect: 20,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IlBhb1JkaXZ1SGhqWldTRHV4Vy1TQVV2azU4LUNqZEZPeWhTS0EwbUlObjAifQ.V3YotftGS3UxtJzmwXj-DEa7dsbQG7--aHxS9NJ3tnG76G_RhY-nupShh91TZxEysgODDVIJXEQDiWyuDv5ymjvcIMDXAYLQ0WAlY_5xo-8tvN-S_9XjjxjNsNEg0cow5Yv5DyjmVPbucBpmK9NGebnjDwS_CDoeDdWq9eOhgQ5ezqMetWFbyXKGoFco4q7WKe34cJ4BNThwXM_ejkttzTLRpEuW8D4V4yJGpEDC1-m8a_C3HYM-ZlJwlCP7UVhLVcatqQg3Y_lo2oRLasX9Qv_Ug3vlddkNKGTtyi0IJnf1YfXS_JuqpnyFynwheu67piC3Uz1Vq9wxZ9584_bN1g",
    },
    Attack {
        name: "Replay on another contract",
        what: "A token whose nonce binds another login contract.",
        expect: 20,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6Imd5Q1FjRUtRcDdwcjY3S083SXFNWEYydExiNExDQnZSWV92QkxDdEE0ckEifQ.eiB_ypdzlGTCKT-xr-HQ5MZPKrJ1Iur5oyhjsNkrOtXAnQmg2SzMlFSnpXGE36kz5V51cdUrcsenut8IJEco0C4Fp0G5qCgC_t_ZS-EA8Dt3mWnXXf5ZjdgGxZrbXeV6X30FgeRXdO9AmtuP9ritR_vjRdoDGW7FKdEKYS_vMP11gHHR2OPC03eiL98kxvqRvo-oYPuj0aQLrYX622fqc5Zp7-wwr2tJeKmRe4IeOPrmp8g85gq0ukPpKz32YaZrrY5ndFMIzpLBHIFGwVhdHx_dGjA5OnSoMU_mrcXNQ1bl6LNAKEQZS9dFcMPDKLWx54r9a7gK4SJCdZjvjaAR4Q",
    },
    Attack {
        name: "Duplicate claim",
        what: "Two \"aud\" claims: parsers disagree on which one wins.",
        expect: 10,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJhdWQiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.AY9UBNLzn2eou-pI81L1uOkyVSkLokxdROheuBrqd9vPHaJlpmZ1svdFHvilpGV7w_B2vCvxjw1049OWz4xRxEvhYCk8avx3zQ-RDkFaE-ZfEQmB67sllbgrRrqnX4rMjABu_ikP09gjejfvEl6WSE6eYMGbJuJaSKakFq-e-UX6hPW9Mz1XKAHMfAiAW_BO9owa1T4iOxfMlrETqKN_98yvjW8mdD12fkNFcfrA96te-V9dep-uRjwG0D-EUsNDUnnS8wncNjcJvPzlPi6g8PujB5tBe824U1PzTylUkKPta4g07TVsDQnhHc0NjR1ivoyavyMK4hpZPYz7j-91pQ",
    },
    Attack {
        name: "Unregistered signing key",
        what: "A well-formed token signed by a key that is not the registered one.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6InExbGlfZmtjbWJIQUYwZEdCXzRXcGdjZ1g4aVdDQk5mQWxCbE5XWEE3MXcifQ.ruzORP1nZGb4ffooUCsajyc5BntUqMnqlIA37AVzHuUM4FBP3yohrUdiTaUA9fL-GMx94ovz1IpLNoOlRt3SY9G_h1tt1BNUwGmhNaC2uoKKAwQMCIKHd8Ba05XTU9Mm3k5H2H6LFyCiPmVPBvMUL8h3HGjFo_q2CZT58kB8IWZwLKkzv9oOtcXaCwzPT55CH6icCTGyavyEwV6T18H4dHGXLS2c0Kcc2kkm85b_7EzKoKTXG2nRElWh1Pzhyy7RpRhY-ogyW4Rt_VKE7LgAbYYguB_A6Hl-Km0JT-m1cn3lqrmI7z5Oql_lpx5HSjFT4PxwpUm_1Ly1kN3i8Gs5jg",
    },
    Attack {
        name: "Session outlives token",
        what: "Ask for a session that ends after the token expires.",
        expect: 29,
        expires: 1797401700,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAxMDAwLCJub25jZSI6ImptWE9zOUNpcmhRdXN1WW5DSGU0VlJqMnEtSmxxQ3Rkc29uSTlIcXFOR0kifQ.Y9qLtldG6-jJvG-hsanw0uPVH1dLi0GZp9Cr1Jr_CNPIkWs63X8qJ9iqaVcnvmj5edCoGrZMD1mWuJXMHxmA-UfHuzvAUMMFT9-otOEf4ELZwcpHj-PIZvquRN-6G98QKIvBbQgAKozCfJxNUAByVBjFSLVuCn1qpjCpJbtM4biYB4FgepeB8XE0iojbM9HN7SZ9tcn1JSP7SpEqb_Rd-69ZeQOBeVE40O_fQD1YAQLXVQJgl6YaCuqpGazQToJmYG4HuHlT88ENFYyKcExeMjoiu9REOxra_3NR0Aa9jjIijiw6BSTN9dj8rtLoUsT27HfetsiLrCftQShkhGVllQ",
    },
];
