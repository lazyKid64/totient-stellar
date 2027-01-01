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
pub const LOGIN: &str = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
/// The moment the tokens are checked at, in Unix seconds.
pub const LAB_NOW: u64 = 1797400000;
pub const LAB_SESSION: [u8; 32] = [
    0x5c, 0xd2, 0xb2, 0xe1, 0xac, 0x01, 0x60, 0xf0, 0x41, 0xed, 0x00, 0x8c, 0x4c, 0xec, 0x02, 0xa5, 0x61,
    0xc7, 0x93, 0x35, 0xc1, 0xcc, 0x52, 0xca, 0xde, 0x61, 0x83, 0x3b, 0x8c, 0x9b, 0x40, 0x66,
];
pub const LAB_MODULUS: [u8; 256] = [
    0x9e, 0x0d, 0x7d, 0x75, 0x0a, 0x5b, 0xd6, 0x88, 0x41, 0xb6, 0xfa, 0x4f, 0x0f, 0x35, 0xc9, 0x44, 0xac,
    0xcf, 0x45, 0xe9, 0x88, 0xe0, 0xd1, 0x81, 0xa8, 0xa1, 0xce, 0x17, 0xdb, 0x72, 0x44, 0x9e, 0xae, 0x02,
    0xb3, 0x41, 0x4c, 0xba, 0xfc, 0x55, 0x73, 0x5d, 0x24, 0x52, 0x38, 0x33, 0xf2, 0x2e, 0xf3, 0x45, 0x1f,
    0x84, 0xc9, 0xab, 0x5b, 0x92, 0xad, 0xb6, 0xdf, 0x5d, 0x77, 0x38, 0xc1, 0x31, 0xb7, 0xd8, 0x1e, 0x0a,
    0x2c, 0x7e, 0x17, 0x93, 0x46, 0xa2, 0xed, 0x63, 0xc6, 0x3f, 0xee, 0x16, 0xd5, 0xee, 0x6e, 0x71, 0x99,
    0x99, 0x8a, 0x4a, 0x74, 0x8d, 0x29, 0x69, 0x0c, 0x30, 0xad, 0xd8, 0x22, 0x01, 0x8f, 0xc9, 0xe3, 0x1c,
    0x67, 0x5d, 0x5a, 0x4f, 0x31, 0x76, 0xc3, 0xc7, 0x2d, 0xf4, 0x26, 0x80, 0xf7, 0x99, 0x85, 0xa6, 0xbe,
    0x97, 0xa3, 0xb4, 0x93, 0x4a, 0x46, 0x87, 0x47, 0xc7, 0x02, 0xcc, 0x97, 0x9c, 0xec, 0x31, 0xf0, 0x73,
    0x8e, 0xdd, 0x1b, 0x6a, 0x65, 0x3e, 0xb9, 0x83, 0xe6, 0x7f, 0xbb, 0x5f, 0xc6, 0x99, 0x7f, 0xf8, 0x87,
    0x83, 0xb1, 0xfd, 0xc2, 0xd6, 0x09, 0x1e, 0x11, 0xff, 0xfc, 0x4b, 0x7f, 0x29, 0x0b, 0xc7, 0x4e, 0x99,
    0x8f, 0xf2, 0x99, 0x4b, 0x89, 0x0c, 0x44, 0x97, 0x45, 0x1e, 0xe3, 0xc4, 0x79, 0x6c, 0x3b, 0x9f, 0x02,
    0x37, 0x98, 0x24, 0x50, 0x3a, 0xb6, 0x08, 0x96, 0x6d, 0xd9, 0xbb, 0x49, 0xea, 0xd2, 0x4f, 0xbb, 0xea,
    0x5a, 0x60, 0x22, 0xe5, 0x1b, 0xe2, 0xd5, 0xf8, 0x34, 0xfe, 0xe7, 0x90, 0xff, 0xca, 0x18, 0x9c, 0x6c,
    0xc1, 0xc9, 0x5f, 0x4e, 0x76, 0x22, 0xce, 0x59, 0xb0, 0x1c, 0x82, 0xa4, 0x62, 0xf6, 0xc4, 0xc9, 0x54,
    0x16, 0xd4, 0x67, 0x53, 0x88, 0xf9, 0x61, 0x1e, 0xd3, 0xb3, 0xbb, 0x66, 0x25, 0x03, 0x8b, 0x41, 0x52,
    0x6b,
];

pub const ATTACKS: &[Attack] = &[
    Attack {
        name: "Honest token (control)",
        what: "A correctly signed token for this session. It must pass, or the lab proves nothing.",
        expect: 0,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.WjU2GWHMuYOCkTCrbOpnEnEjnEk02H98S05SfM-pHtD0g5UbFkB2FnkZUT5K70QkhR4xZruBFf5EUYs474Y3xT4Y8A4LtfOfeu_Ku3Qkwmu1UbzU8oytRmGFOuGvTq_1mA9kNDoYAoh5Fhrjr1d3IolAZ2uYk3AhRjcxCmQLJ7zFJbDBTBAdcGjrlHgS09kJeWbKj3ne9bX_qUYnQ5a2NKWFXlG1mdH5DpwOeDiYANQpmW0XrRm6jVWhhk8BjkFZZvW8HaMQOt2sTzqvKJHX7ztIGUydKQ_OhmwHM4mRzIw36EssMBlYyshKegjiwlifiqpG0wqqNO4e5ew4aNfPjw",
    },
    Attack {
        name: "Tampered claims",
        what: "Change the account number after Google signed the token.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6Ijk5OTk5OTk5OTk5OTk5OTk5OTk5OSIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.WjU2GWHMuYOCkTCrbOpnEnEjnEk02H98S05SfM-pHtD0g5UbFkB2FnkZUT5K70QkhR4xZruBFf5EUYs474Y3xT4Y8A4LtfOfeu_Ku3Qkwmu1UbzU8oytRmGFOuGvTq_1mA9kNDoYAoh5Fhrjr1d3IolAZ2uYk3AhRjcxCmQLJ7zFJbDBTBAdcGjrlHgS09kJeWbKj3ne9bX_qUYnQ5a2NKWFXlG1mdH5DpwOeDiYANQpmW0XrRm6jVWhhk8BjkFZZvW8HaMQOt2sTzqvKJHX7ztIGUydKQ_OhmwHM4mRzIw36EssMBlYyshKegjiwlifiqpG0wqqNO4e5ew4aNfPjw",
    },
    Attack {
        name: "Loose PKCS#1 padding",
        what: "A real RSA signature over a padding variant (DigestInfo without NULL) that lax verifiers accept.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.hIyzmeZH_oT6Hc9kSr4IOrH164bOYnc13FPzDI8aJ4Q_-zTUxzfszSnJJWNJG4ng171r2pFIOIeby69oyKbzdyxwxrwdRr3Kye8SgsmckZHQ1MXEikrdn55FtEVYLdNuvLp92MJuBU1mBfKuMe0GbwuPgbiaKyALqbscWZH8LURjl4hgznd9z8_8oFJXkgOLrGmIgS8RRyQl-yOCpkipXGToj04sp37eGW-8zEXk5ORr8G09mNAokZM8WkhNvazoWCDAnpmOur-WY9EfssUJtdFLhtjt2c1Vp_n0yXaFAgHwSrpLvUbDKb9_KMOGuGb_Xc9v30mOvhJlRdDmkOp1xw",
    },
    Attack {
        name: "Signature above the modulus",
        what: "Add the modulus to a valid signature: same value mod n, different bytes.",
        expect: 26,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.-EKzjmwokAvESCr6fCAwVx3y4jK9uVD98_AglKsbY2-ihkhcYvtya-x2dZCDIzZTeGNQ64UscZDyCGqWZr749vXxDhg4NAsywZK4HzpksIKLQCtGjCY3kNYSZEq7f13NuhDz_h00aeXTZUxacx6lFq_BXwUeOi646evEVKqSb4PH8kheOEIN4_fIr-J4EpKNX-aF70B4da6HLPglBmy_UreFWp00wt3AXTWeatHjieBuMLI2kN4z-ZFAiIaZspGUHP5Si3zLhMh-nvaZgvH61Fcq70TSJ_dfhjYfz_ZTleuGXm36icl1TWytcM2sFm9z8f3PzGvJCKHaTBE79Bkh-g",
    },
    Attack {
        name: "Short signature",
        what: "Drop the signature's leading byte, as some encoders do.",
        expect: 25,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.NTYZYcy5g4KRMKts6mcScSOcSTTYf3xLTlJ8z6ke0PSDlRsWQHYWeRlRPkrvRCSFHjFmu4EV_kRRizjvhjfFPhjwDgu1859678q7dCTCa7VRvNTyjK1GYYU64a9Or_WYD2Q0OhgCiHkWGuOvV3ciiUBna5iTcCFGNzEKZAsnvMUlsMFMEB1waOuUeBLT2Ql5ZsqPed71tf-pRidDlrY0pYVeUbWZ0fkOnA54OJgA1CmZbRetGbqNVaGGTwGOQVlm9bwdoxA63axPOq8okdfvO0gZTJ0pD86GbAcziZHMjDfoSywwGVjKyEp6COLCWJ-KqkbTCqo07h7l7Dho18-P",
    },
    Attack {
        name: "alg: none",
        what: "An unsigned token that claims it needs no signature.",
        expect: 4,
        expires: 1797401800,
        token: "eyJhbGciOiJub25lIiwia2lkIjoibGFiLTEifQ.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.",
    },
    Attack {
        name: "HS256 key confusion",
        what: "Sign with HMAC, using the public RSA key as the secret.",
        expect: 4,
        expires: 1797401800,
        token: "eyJhbGciOiJIUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ._5IiQxHiuCx11lBC-Xwc96s_C4PmahwDfKvrR3-EnYw",
    },
    Attack {
        name: "Key URL injection (jku)",
        what: "Point the verifier at an attacker's key set in the header.",
        expect: 7,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIiwiamt1IjoiaHR0cHM6Ly9ldmlsLmV4YW1wbGUva2V5cyJ9.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.VOQ5YCByg2aS1rSzNnS3rbaTzlImv4zaZpHadRQHja9b-WJnn_Mkbf9JaQKZLWEe4KFl5ERmhi6_j1nnevTlM4ajQRncq29KRgA3di1K-XYcBONwFyKT15kWM2cCt6wmvcTj6ZLkE-Pb_uKnqox0gBtcTbh9NoL9VMaMiARy2GNREUuTSFJekvUFLdyiEUAxHYDZiqyshCmpPqAaNWNUqTCU7l_UvFQi3XH9oV-KRSLZ6_ESptCc3iRC0jaiTZo0GA0aA_j_vxO2Ks1ENTqWAcTdsQJMrO4uGBqJJc-KKy1D4WigZ7nabMjSL6XSEKkrt3e6oh7w9i25i4lLLiKjUA",
    },
    Attack {
        name: "Token for another app",
        what: "A genuine token issued to a different client ID.",
        expect: 13,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJhdWQiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJzdWIiOiIxMTAxNjk0ODQ0NzQzODYyNzYzMzQiLCJpYXQiOjE3OTczOTk4ODAsImV4cCI6MTc5NzQwMzQ4MCwibm9uY2UiOiJ3bUozUVZ5bHdET0MzRmlfT3UwUUhfU2MxcXpWWUg5SkhCcXc2OW9YVGdRIn0.dBRR6HMKGyM5RiECqIx1VPDumfWOzV4Wa9bl9tMOhNNdLloELiRtfSYjtK8vbuGlElbok3XyyQIsDNNlVF46zyktwkPmyG3uD9OlYrgN5QRt3dvKi33yVBT549y4Uf0eSA3GhCqhHNwThpv_oCE-xbmaFPsZNHEAhXmeMMKT2S1VQ-t1AtQOC4egMypG4LRaSS-pkS6NSDOvo17JoWTKine3BxiWy7WjxlXbQ4YtEKwGVp_BlBGeVmKD0Q711lOudERw-oY1R2Us1Zbg9jsWgNEkbygmjsM5ZGVbZxXYpX_uLhaWHy7zHIZz-uSCm5-sczVW2CUbyfbg21bb7uJfyw",
    },
    Attack {
        name: "Look-alike issuer",
        what: "An issuer that only looks like Google.",
        expect: 12,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20uZXZpbC5leGFtcGxlIiwiYXpwIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsImF1ZCI6IjEwNzk3NjgyNjMxMDEtNnRiaWw2cXNtdDZyZGQ2b2pyY29mMmhtcWFvZDZrOGQuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJzdWIiOiIxMTAxNjk0ODQ0NzQzODYyNzYzMzQiLCJpYXQiOjE3OTczOTk4ODAsImV4cCI6MTc5NzQwMzQ4MCwibm9uY2UiOiJ3bUozUVZ5bHdET0MzRmlfT3UwUUhfU2MxcXpWWUg5SkhCcXc2OW9YVGdRIn0.iol9jQHIaBoagxC9qgdaidzMajIKHPk4liigGQaSE1oFVzL6FUV2brrjm7crFZ5l4v7o612rAKaGNZbHBxshkv1l6TLTw6KGpMwC6pep_axmEwDHRH9Rg91f0OtHPpNPtZxYgzVP2C6vJ9Z_n2tV_cZboiQYzMFGQk8Uhaa7LVH3Po-G8U1XHyUAZqgMEx5gPDbABloAKLVsgTF2HdAJHxWTFC5nXbc822SkHFn8j_iLQTTt-_T7Me_SWkAzXUjKoanq8TtsEzgK5oTsebSYG_FQN6A5QC3M10-ybIrtdbNETzD5U6h67BEoCIrRAcbqSAjCDMSEsCD6zBQ5EFu1Xg",
    },
    Attack {
        name: "Expired token",
        what: "A token whose exp has passed.",
        expect: 16,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5NjAwMCwiZXhwIjoxNzk3Mzk5NjAwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.BhJcMv6pS-_CFkffgJMoA7ZPOxTyEXw52TM9u6ZlExo-3rQp_DIWafs-2iYVtpzlz20-0PiLnZqrLVcjt1YrliSQcv2xrZ12iDu05EAPp9A5LDHl42-D3SGLu6cYMIHfb4zgGev1H5BLe79OYvvbcrWHKcvv6soREB660dBXGcFZQ1ONt5KrP6zKbjr4-KUwOUZqrwPeIVegqrPskCUvWaXcixSohM_tMCm9Pjg75QHioEV77_BniTo8MZbwpyOUgRrpSmIaDJY4WAaZa5x0rMtqGMBpB7rKb0qxvZsyHqlbo16CQLrrgkSPuJIUx96mQFnwYCJ6GmGs_DXMUBAnEg",
    },
    Attack {
        name: "Replay on another network",
        what: "A token whose nonce binds another Stellar network.",
        expect: 20,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImcyZEF4a2V3dUx4RzhjQk5VM011emhaVVRiRWRLejBpNGRFWDFsdXNzYjQifQ.f8-zjCXndI3mkLqojbGpOC5w52IBhyFA9iFv3CcNzsjT_0_W6Fvs9B7HPV8srjlRjY32rYzLTWSMfBPYUAdJlzbFsRQFLRj54VR_MhqCtkQHT1MBW92avENd0JmUKnEkbFiEA5SCmTRmgrqaa5YgdL-L1eLY-1RnWqDik5_nUzHN_1T8o2l1nH8wlHHkHwSxRl1RZ6pk5AyujK95yu26UJFI89uvbrMIBy9eG9ZgQ3D94eOE9OHnNp6XBgM6JF-Pk1AnbYCo0yXqBAn6C7oxNTfWr9OCvORUzNaS-GW058-79TI0LHQVmsUQKSEKKJbeUx_HWH94JWLaoV1SQGe_TA",
    },
    Attack {
        name: "Replay on another contract",
        what: "A token whose nonce binds another login contract.",
        expect: 20,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6Imd5Q1FjRUtRcDdwcjY3S083SXFNWEYydExiNExDQnZSWV92QkxDdEE0ckEifQ.YcEsEmIbptJiJwvwLtptXJA8c2hfQHF8HT9pbsQKvfmGJv3Ysp1TdLr4hhFBMtLbBbS2aYWrWwYqXwjf1jDXBLiMU0RCyEj3tPV4WZ6YnZowCXJFbnq-h6zZ8L8-KnJG4yYxVIImqkYDHqXdm2qARvH2OyKklyXz1zHqZvmEQYgFaH1ViI0qY19W9f5kIxs4ys1wV4I5YBTObvnLbbAjnnGkP8sACwqTgaNU5cIJxDeWkiSKWqWh06DtPlbbzoUsunDMqRLDvPf7Ag9_-Z295BnTBN5mSrVM2mBBEzHHRZ-7vYiC09-UisUJ3N7joyvC0ZxK_TDTvAvBt8RAHX3pQw",
    },
    Attack {
        name: "Duplicate claim",
        what: "Two \"aud\" claims: parsers disagree on which one wins.",
        expect: 10,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJhdWQiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.T6uEMcuYDg7QHYudt3QiOM94Dj34gA7TgCgnkFlJ9IdZDAWnlpWX528YlKZZ1ylku6Npd7Vvm-yigLspy5NxZeCyUz1l3hj62whbE3vSmkdMrkRH-772iKfBn-YihdHHKE-sD8k8hWcKqeqXgQbsrud2kVLibdUJLjTZLg9Pc5Btplt1tH_Ie5NKMpaylX9JPM9HEDU82BtHdFaq1ZAsDgs1KlgcbQmGk5MOctwM-BYHdik1aN4CAC8ZxJVLwla7xGZS3MO3IkNk8op3UnXTiYnZnCig6x1ly-rG22MGzgtwR30XhGkJ9F_Xb5hU2G85HuzW6LWcgVU8JiJC4xpjXQ",
    },
    Attack {
        name: "Unregistered signing key",
        what: "A well-formed token signed by a key that is not the registered one.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IndtSjNRVnlsd0RPQzNGaV9PdTBRSF9TYzFxelZZSDlKSEJxdzY5b1hUZ1EifQ.XNt_WlfceK76fTAocxh74xKSHHdfv6zPF3YLbn8BEmp5JcK3JTyVdDkeNev2p4QR2ohK9RqzzcbsZP_32f8Y5uOWOxTA5_31mD5BBkMgoeZUOLXZ1JAN_xL0vnP4jVKQZn5VCOZ-GjOCMG98fNo2hVAit_kZSjxGdDJdeZv9NMLr-lepep63CyQNYZvhPzPulT_-eSsnK5-pC8rpGfcw3siWnUEgzxNS-9bwk6tmi_f6fVN46mzQFt7uiA_1uzfrD5OTCepQJpZQfUPCNH2OmtgTZ1z0VR-6Mn9dCc7enDhwp0ceL9tTMHZ4g19K4RwS5DN8pthzxVtAjH0CIJp92w",
    },
    Attack {
        name: "Session outlives token",
        what: "Ask for a session that ends after the token expires.",
        expect: 29,
        expires: 1797401700,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAxMDAwLCJub25jZSI6IjVFb3VZbU9DSm5KTUEzVTM3dFN4RWI2bW1ZOTVIdXV4a3E5QTFrbjhYRmMifQ.BKLMsp2XhN290nkbWhkyigai38VaYcCC6yvmrtfXV1rPF7ZESq2EeBG9_OizzqGI4EKxPFq87qyQFaqTfkXPtYEzhgnU7RovzNHGcGVVcLKxHuvnmYqrIz0BN6-NwoyIX9PeXpSCWA86y5Qy_VHYoR9Q7XHCS1sgjvyfrXh6irzXmcmTOAJoaYOJGKn_8dBVSSP4gwyw-tvYSzXGNy8OQY9dL0d6DjkYCUSju858asn9OZVcUEvSlIc8ar1DnWMIR1VEdbvthuu2ybvQHvr2lEVsgFUbO0Era9T4Bc4NES8uFf0oykyLuIMACtLSIVpj0OOso--4e-bw1U3g6LrCkA",
    },
];
