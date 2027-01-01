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
pub const LOGIN: &str = "CAONL6C2WL3EYHRMSHTET4R365BBRYQRO2SE2NV6C6V4I2EW7ALJFYIX";
/// The moment the tokens are checked at, in Unix seconds.
pub const LAB_NOW: u64 = 1797400000;
pub const LAB_SESSION: [u8; 32] = [
    0x5c, 0xd2, 0xb2, 0xe1, 0xac, 0x01, 0x60, 0xf0, 0x41, 0xed, 0x00, 0x8c, 0x4c, 0xec, 0x02, 0xa5, 0x61,
    0xc7, 0x93, 0x35, 0xc1, 0xcc, 0x52, 0xca, 0xde, 0x61, 0x83, 0x3b, 0x8c, 0x9b, 0x40, 0x66,
];
pub const LAB_MODULUS: [u8; 256] = [
    0x9c, 0x7f, 0x1b, 0x49, 0x70, 0x92, 0x30, 0x36, 0xc8, 0x43, 0xf1, 0x74, 0xbd, 0xfc, 0x93, 0x41, 0xc4,
    0xb5, 0x62, 0x0e, 0xdb, 0x9b, 0x99, 0x57, 0xc3, 0x63, 0xd7, 0x81, 0x92, 0xa9, 0xbf, 0xa4, 0x37, 0x0f,
    0xe8, 0x4c, 0xee, 0x5d, 0xcd, 0x5d, 0xc8, 0xab, 0x59, 0x8e, 0x7b, 0xb0, 0x5a, 0xf0, 0x4d, 0x93, 0xf6,
    0x5d, 0xba, 0x67, 0x24, 0x41, 0xe0, 0x90, 0x1f, 0xeb, 0xf3, 0x05, 0xe1, 0x91, 0xaa, 0x20, 0xd4, 0xa2,
    0xde, 0x13, 0x7d, 0x3b, 0x36, 0x92, 0xea, 0x63, 0x23, 0x14, 0x09, 0x0e, 0x90, 0x92, 0x25, 0x27, 0x05,
    0xfd, 0x48, 0xb1, 0x26, 0x03, 0x79, 0xb5, 0x7c, 0x4f, 0x74, 0xa7, 0xa6, 0x05, 0xdc, 0xb0, 0x27, 0x2a,
    0x94, 0x3f, 0xb0, 0xda, 0xa4, 0x99, 0x87, 0x0c, 0x51, 0x46, 0xa9, 0x3f, 0xd6, 0xe4, 0x18, 0x43, 0x20,
    0x55, 0xa1, 0x62, 0x9b, 0x0e, 0xa5, 0xea, 0xa1, 0x31, 0xc7, 0xeb, 0x3f, 0x40, 0x62, 0x06, 0x0d, 0xb9,
    0xbd, 0xd9, 0xaa, 0xdb, 0x11, 0x9d, 0x64, 0x9f, 0xcc, 0xfa, 0xb3, 0x9a, 0x1c, 0x43, 0xaf, 0x39, 0xa6,
    0xfb, 0x40, 0x8a, 0x70, 0x6b, 0x0b, 0x89, 0xff, 0x62, 0xbb, 0xd6, 0xb5, 0x3d, 0xd3, 0xbf, 0x55, 0x56,
    0x55, 0x1d, 0x00, 0x4f, 0x58, 0x77, 0x95, 0xf0, 0x25, 0x33, 0x95, 0x2e, 0xad, 0xd9, 0x54, 0x0b, 0x1e,
    0xe1, 0x11, 0x6a, 0x40, 0x9c, 0x68, 0xd2, 0x56, 0x7b, 0x0c, 0xba, 0xe2, 0x28, 0x31, 0xb9, 0xb2, 0x80,
    0x3a, 0x1d, 0xf0, 0xad, 0x13, 0x42, 0xa4, 0xe8, 0x8a, 0x74, 0x68, 0xb1, 0xc9, 0x7a, 0x08, 0xb4, 0x7f,
    0x0b, 0x83, 0xc3, 0x52, 0xc8, 0x04, 0xe1, 0xde, 0x4e, 0xa2, 0x3b, 0x31, 0xdc, 0xff, 0x79, 0x64, 0x7a,
    0x81, 0x32, 0x02, 0x63, 0x1f, 0xd5, 0x4f, 0x46, 0x5e, 0xae, 0xec, 0x4d, 0xde, 0xb2, 0x2d, 0x2c, 0x20,
    0x0f,
];

pub const ATTACKS: &[Attack] = &[
    Attack {
        name: "Honest token (control)",
        what: "A correctly signed token for this session. It must pass, or the lab proves nothing.",
        expect: 0,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.RLyTfFkLwAOUhLyXjeUVJRTMQP2QuHI-MzOFWs4C6e1AL3Jrz89ZKvYYqS56RgneCn7Yts8fbOxRhPJCllN8TpN7T0fxbP_KuwaIjIeCiDbjI-uy0LwSjnqdOqlfTlqDe37NUTH5Oce9rcEFNJtn60hCJpC3FWa6r54SY7w1jt1a6roh9bzi2AnMthkS_p4kC2u07IMe5qn5oaKz-VuNQKWLVEKfClcuBEb6VPDAkTs6Ft6bOQGJy7wqXF1RcSI3svgfQ2Lmn2iBNAcSyNIlLJPQiPoW1wwb4GwGhSIJTMN2tiC8F-jxdfp-7dA5oVmtOeTb6iwsXF-QyM1LJ6728A",
    },
    Attack {
        name: "Tampered claims",
        what: "Change the account number after Google signed the token.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6Ijk5OTk5OTk5OTk5OTk5OTk5OTk5OSIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.RLyTfFkLwAOUhLyXjeUVJRTMQP2QuHI-MzOFWs4C6e1AL3Jrz89ZKvYYqS56RgneCn7Yts8fbOxRhPJCllN8TpN7T0fxbP_KuwaIjIeCiDbjI-uy0LwSjnqdOqlfTlqDe37NUTH5Oce9rcEFNJtn60hCJpC3FWa6r54SY7w1jt1a6roh9bzi2AnMthkS_p4kC2u07IMe5qn5oaKz-VuNQKWLVEKfClcuBEb6VPDAkTs6Ft6bOQGJy7wqXF1RcSI3svgfQ2Lmn2iBNAcSyNIlLJPQiPoW1wwb4GwGhSIJTMN2tiC8F-jxdfp-7dA5oVmtOeTb6iwsXF-QyM1LJ6728A",
    },
    Attack {
        name: "Loose PKCS#1 padding",
        what: "A real RSA signature over a padding variant (DigestInfo without NULL) that lax verifiers accept.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.axqIfbGKAX6ioRGEcuRxz3qOKSoH-SUl0cNtf3hKLxP822KRTznQaYP2jARop5bCrzViXiOFxrquuZyvILbLwLVs7z7IU2QvsTYk0f4I3tsW72cSq9b0hwAcc48Xdydyt0dfuyZgOmaisrqmMvHbsoHkB60mMR7GZh-14IeUU_YYixfKjP4fCcpOjGVSeV0g-OH6_cMkoQpwNxTOeSvWeQfb9nCywljqGe5uGqW4-AZ9mWK_PF-xGYzzhOI3USUbKIAyeRiZBZL3s_9saJzRS_1VXpjF1M-QRSRv7hkSHbAumCN4IKn_X7D7Syf-grS6Sez-Q75xKU8AxzTYZRNghg",
    },
    Attack {
        name: "Signature above the modulus",
        what: "Add the modulus to a valid signature: same value mod n, different bytes.",
        expect: 26,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.4Tuuxcmd8DpcyK4MS-GoZtmBowxsVAuV9pdc3GCsqZF3P1q4vi0miL7EArz19mTOWBLPFImGkS4yFRIuiVld4D2cI-rPgH0F8Zly76qWkUVzthDZ1rlbP6CgtF7bnc8rIYSqAVkjzgduiGWeu6e5MfGB_XTPWIcQUQCtcmIgMA8i1fliV8LwkcemYPQknALD2GZohp9ileOgnOM-acaYyqTuEBlUSCrtWZ1PcfEP6bLQBwPOzjA3pRA1ez5i22LUG8p1vm-hgZCy7bmTAvAV2acTLeKhS3TNqeYPOaEU0IbJfiWd9jeTsSxb7UmeG9rfPEf7v3tyuw59Fqv9VNsW_w",
    },
    Attack {
        name: "Short signature",
        what: "Drop the signature's leading byte, as some encoders do.",
        expect: 25,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.vJN8WQvAA5SEvJeN5RUlFMxA_ZC4cj4zM4VazgLp7UAvcmvPz1kq9hipLnpGCd4Kfti2zx9s7FGE8kKWU3xOk3tPR_Fs_8q7BoiMh4KINuMj67LQvBKOep06qV9OWoN7fs1RMfk5x72twQU0m2frSEImkLcVZrqvnhJjvDWO3VrquiH1vOLYCcy2GRL-niQLa7Tsgx7mqfmhorP5W41ApYtUQp8KVy4ERvpU8MCROzoW3ps5AYnLvCpcXVFxIjey-B9DYuafaIE0BxLI0iUsk9CI-hbXDBvgbAaFIglMw3a2ILwX6PF1-n7t0DmhWa055NvqLCxcX5DIzUsnrvbw",
    },
    Attack {
        name: "alg: none",
        what: "An unsigned token that claims it needs no signature.",
        expect: 4,
        expires: 1797401800,
        token: "eyJhbGciOiJub25lIiwia2lkIjoibGFiLTEifQ.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.",
    },
    Attack {
        name: "HS256 key confusion",
        what: "Sign with HMAC, using the public RSA key as the secret.",
        expect: 4,
        expires: 1797401800,
        token: "eyJhbGciOiJIUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.tE0uSCVAeeIbx9V1v08z7ocesNIqb7Q5B3lfmI2HzdA",
    },
    Attack {
        name: "Key URL injection (jku)",
        what: "Point the verifier at an attacker's key set in the header.",
        expect: 7,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIiwiamt1IjoiaHR0cHM6Ly9ldmlsLmV4YW1wbGUva2V5cyJ9.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.RtSr5JYKRSUBYuw__Cwk0aRhPx3dbszbcxDb_2N3y2gnHpUOarDbClO7-HGhdbnfTpqInY-91y3XjOsiugjRJCnaRhiBUR3uGfCCx_YoPn9jg-ERW6wPtBXgjvRpUQkjV7r8C04HxapRHWG1HKmZmZUlTuhey2TXvxyLG3z2UlFVyIfDVS2QOTH4xR6JkDwlUW_Jc1fDGwqwiloeEDt3eErMdSdLXmadu91npcu00grvwrp35-WzGl4Xj-P5lwtYZiKAi7t_jCNqetLLlyfmuKR1GfR4pg8XfyfVjl87-CunQ51JzkhwtZ9gKgwH7qKAU_yoTjv5gwHvQAqakLrRGg",
    },
    Attack {
        name: "Token for another app",
        what: "A genuine token issued to a different client ID.",
        expect: 13,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJhdWQiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJzdWIiOiIxMTAxNjk0ODQ0NzQzODYyNzYzMzQiLCJpYXQiOjE3OTczOTk4ODAsImV4cCI6MTc5NzQwMzQ4MCwibm9uY2UiOiJmbVg1WUMxS05BRTIxMlRlbnZ5MzVzbzRsZkZlS3l2TTVIVFdYTnd3SUE0In0.YobEeD1U2hkxvK1Zcr5e7PfGvhFZCee2DEzZ9x-Tmy2aZwa-5odMzrwzcNAcXw4-KuHK19GEAVl7dsuJSIq8QTh8whyCFowUR0HGx6I6vDa1VW2TJBPnrjtalieoQiJSfdI6h-sc7vrS0kjWJXkEUCa4Oj9iQQafNr_rduSFo4k7QZ-yWxwl_sqgAMl09ZtPEFT_OLmqtpUBUUg6EwWtkKLN3odMo-W-T18w5A6s2gLM9sMPx85G3AzLG1mJFIZ6BDVoHJfbq6VQfqMeXgv0kTXz-evYTiJbn3N7ui6wfe6flWqV0r-mPdj5CpXtoShWEtpO-mId4bTXKFm1MDbDAg",
    },
    Attack {
        name: "Look-alike issuer",
        what: "An issuer that only looks like Google.",
        expect: 12,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20uZXZpbC5leGFtcGxlIiwiYXpwIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsImF1ZCI6IjEwNzk3NjgyNjMxMDEtNnRiaWw2cXNtdDZyZGQ2b2pyY29mMmhtcWFvZDZrOGQuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJzdWIiOiIxMTAxNjk0ODQ0NzQzODYyNzYzMzQiLCJpYXQiOjE3OTczOTk4ODAsImV4cCI6MTc5NzQwMzQ4MCwibm9uY2UiOiJmbVg1WUMxS05BRTIxMlRlbnZ5MzVzbzRsZkZlS3l2TTVIVFdYTnd3SUE0In0.lmuYadM5c7k93zDiJ5Be1vISD7PptNIhoGV9pXhZjL1tQ4B2h0eyOQAFOraLNp_KlEcmm8rFNclOinouSRy0oTUHeN483I-DMZVhYUEKexUQT6lbSzFYVfKtBqEx1Cwm7GIAfjMv8RXkdWdxsOIRNWVLh_TvsUnXK8ZNrIYldNdHM5It3Wgr-C2sM-5qBGgTgFil5VW4itMpvacjObfVaphVaIDBNMdo5vV_waE2DaqObCV_nl6VGhu2Llz4BWMeGNpmzxnUGHAdd9R8L45jm0nCLeghvR8OmVJo2KEfKXqiTyx-29iMk0U4Z4b7A_t344X4UGoCoK8lTqfJjNAJLA",
    },
    Attack {
        name: "Expired token",
        what: "A token whose exp has passed.",
        expect: 16,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5NjAwMCwiZXhwIjoxNzk3Mzk5NjAwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.PyXOA5VY98XMPy8J_C5Giwf21r7Xv4Q_0_y4u51WJb7cGLLOCSEWtlVPCcqFJpfBZZa3pDHbpznzDqGlfszJ_6wXMvMHmO813xFV-9SAD7C1ZFBZlxwiJlrLDOVHq8wexTl1BHY_-jx2nhknyBqNyxkKTWj63J1ZBZIu6D9BPM6Xb2RtkHcq9l5AAJGxosxw9ZjhNyM0fybYIDlOlIwZf4WLX27yMkhDXfbHOpTqLDdnogVwpKe1L0ZJ2RXlWs6bY2xUOWZa9aNV5Z9kQ3Z7MHkWO8odeM6XFu2gWlWcIm1WCW6-JGfMc18kwdXI8u5Wzp1GhgQEaJIM40BrN7d6IA",
    },
    Attack {
        name: "Replay on another network",
        what: "A token whose nonce binds another Stellar network.",
        expect: 20,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6IjBONUVSY1lDUW8xQ09tRlB4elhFWFVwNHlSU2RwUHFCdVRCMVNPZDhwUjgifQ.goDda5A0x0p1VLvsfOl-2Ylx5w7QCQwx_kFRITJwJYnMkTgH5Og4omU-oJRNfXhDT3IO_U7sKJT1E0wr1-xnaXuUfvkUVqlc0M482SabQHyJKWiqQNKW9RVPgswExWYb5ACSnZ5roaXWRBCWtPgVlWkT5vubn5XJclkp2Qqy61Fb2EjdVIxycRriXH6leYuaselYL4DnOfyYKFguA2pb26kJ82OLOJKf4vHtOY6GpWscqqV3GOZwCa70WUHpji3u3X3sRb6bPoahZCr35qgxMKnfQifJ3dl7e5lrWHBXv4VLXmD7xPRC1AkSTBleSs3n48EwLW6fSJFQtINXuNlMPw",
    },
    Attack {
        name: "Replay on another contract",
        what: "A token whose nonce binds another login contract.",
        expect: 20,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6Imd5Q1FjRUtRcDdwcjY3S083SXFNWEYydExiNExDQnZSWV92QkxDdEE0ckEifQ.I4lCiiqVV0UJftIaetm2OxZoPUmYVDNUJtF-byHa11AKFHkTGmPZmhERqNQUlb0yiY9Lwc0E15fqRV1b_XxgbAaBrvhFHFPKsYphWKsTCfGPtZO7KPqcQviX-2fbPIwJBGKXQWdk73-1LuUT8DT_iy1wyTmWgTSBe7mOh02xdB4c9duoRqA0OIcZ37DbF_6eo_-2iyBL_BBwpO6yxzZAxinCbR_dRyTcX6OTB5P-0z16UhQRg7aX6aWJPfRj6rZCZHmrbiBBdCLoke69cfYGjW6HjNdN4-G0IfbRXhBEn7dFDNCK6CXoZs7WVVIrpFLu9T9bKZSb68JJVlw90RMfSQ",
    },
    Attack {
        name: "Duplicate claim",
        what: "Two \"aud\" claims: parsers disagree on which one wins.",
        expect: 10,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJhdWQiOiIxMjM0NTY3ODkwLWV2aWwuYXBwcy5nb29nbGV1c2VyY29udGVudC5jb20iLCJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.CzmmSDnzVWmcxmtFlm8lqdQ3PzWuzb6AtSoNLeKvhtBv2AyP4ldKdfAOyygvB11c99L08UyLxfZV9yHfZ1LL2vr8tziei80Bpb3fVJp2Em5rJbP7tqna34Z2KGyrGqxcnFBTGl83fiZJvhv6CqmXRy-HxeEAHkDiFCHNVImQisv5at3TIi0_8Witl4-sVoAn80UJrgnGhigqgBrJ-j_RJKz0KsXDf3TJLKklc5ISBHSNiT3I4mRqtRRfvijuHFoUeW99JJKdDDJGT1O7cOqZ3S_EfNdPvTqVSqsBItkkg61nX-2Nxiv9m-8o4yFUKwz_t9IjC7DKTRecyI7lyUaVlA",
    },
    Attack {
        name: "Unregistered signing key",
        what: "A well-formed token signed by a key that is not the registered one.",
        expect: 27,
        expires: 1797401800,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAzNDgwLCJub25jZSI6ImZtWDVZQzFLTkFFMjEyVGVudnkzNXNvNGxmRmVLeXZNNUhUV1hOd3dJQTQifQ.cGENN8LEHrKbJ68oRktu9cByXhcV-7tyC87-VI6WQzozIXP2jl9K5hhFScs1C0lfbe_5L9UjkLMPUq5nmpfL2PDmrQfpPR4m43fElKs_Ex-S1MSSPnDpeGtSMovJovudqktL7UQXmT0vd0Xxe1OaD1OS1sds7kVPG5EYZ8p24NLBLdHKXdydq3sLwm5Z-ZVcz7irdJb3HT3SSESmxhRRV8KV91rkTS0XIS3bylWqKzUlySe7HjWaWE2KgD7gVoKY_wMkMibwXknUnFwRC-r4gVAcy_5sMvvIWa8xeSVw5Fy3RxqHgKe7AD3yZsraODKTZyxBIEyYgdu5ElOOmY6flg",
    },
    Attack {
        name: "Session outlives token",
        what: "Ask for a session that ends after the token expires.",
        expect: 29,
        expires: 1797401700,
        token: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImxhYi0xIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2FjY291bnRzLmdvb2dsZS5jb20iLCJhenAiOiIxMDc5NzY4MjYzMTAxLTZ0YmlsNnFzbXQ2cmRkNm9qcmNvZjJobXFhb2Q2azhkLmFwcHMuZ29vZ2xldXNlcmNvbnRlbnQuY29tIiwiYXVkIjoiMTA3OTc2ODI2MzEwMS02dGJpbDZxc210NnJkZDZvanJjb2YyaG1xYW9kNms4ZC5hcHBzLmdvb2dsZXVzZXJjb250ZW50LmNvbSIsInN1YiI6IjExMDE2OTQ4NDQ3NDM4NjI3NjMzNCIsImlhdCI6MTc5NzM5OTg4MCwiZXhwIjoxNzk3NDAxMDAwLCJub25jZSI6IjYwdnhDYzNPaEJZUmRZZzFNNGNuRU1rRFZPNWloQ2FIVmRYR0g1dlZRREkifQ.SEcWB3QB-7984r2BsCO2EeyHwktONECPL8haK9PlpSyavwfvmBhaauJbhZlVYVdap8_tk01fdH7JEb6vyXOM6hl9oAmO6lZlOktgYoTp514Ks-ZPvkj09ZCo_nrnCpw18jo0-ElFn9lO3cwfIA05kD7IK4z7-8YVCtpi7DzyPkE1jhwKyhbNwf3267HuETAxHMMglMidTyItN6nqkJNBnZOLcYbSC8k8Irtjz3bdLMuETB0-hmB-Khf53HVzlXv6ZWrvEWn00hsWO8WIhkHCnmmG54-OtXB-MVpZIKEs_xAib-CX7-PvtUo1_dRzwa_1HIiL5r1qo-yQoFzP-T4Y9Q",
    },
];
