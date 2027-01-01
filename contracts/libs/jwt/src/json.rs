//! Strict RFC 8259 JSON with four extra limits, all rejecting (rule 4):
//! duplicate keys in any object, nesting deeper than `MAX_DEPTH`, invalid UTF-8
//! or lone surrogates in strings, and any byte after the top-level object.
use crate::Error;
use alloc::vec::Vec;

const MAX_DEPTH: u32 = 4;

/// A member of a JWT header or payload. Only strings and integers are ever
/// read, so nothing else keeps its value.
pub enum Value {
    String(Vec<u8>),
    /// A number without fraction or exponent that fits an `i64`.
    Integer(i64),
    Other,
}

/// The members of the top-level object, in order.
pub struct Object(Vec<(Vec<u8>, Value)>);

impl Object {
    pub fn get(&self, name: &[u8]) -> Option<&Value> {
        self.0.iter().find(|(k, _)| k == name).map(|(_, v)| v)
    }
}

/// Parses `b` as exactly one JSON object.
pub fn parse_object(b: &[u8]) -> Result<Object, Error> {
    let mut p = Parser { b, i: 0 };
    p.skip_space();
    let members = p.object(1)?;
    p.skip_space();
    if p.i != b.len() {
        return Err(Error::Json);
    }
    Ok(Object(members))
}

struct Parser<'a> {
    b: &'a [u8],
    i: usize,
}

impl Parser<'_> {
    /// The next byte, or 0 (which no rule accepts) at the end.
    fn peek(&self) -> u8 {
        self.b.get(self.i).copied().unwrap_or(0)
    }

    fn take(&mut self, c: u8) -> bool {
        let found = self.i < self.b.len() && self.b[self.i] == c;
        self.i += found as usize;
        found
    }

    fn expect(&mut self, c: u8) -> Result<(), Error> {
        self.take(c).then_some(()).ok_or(Error::Json)
    }

    fn skip_space(&mut self) {
        while matches!(self.peek(), b' ' | b'\t' | b'\n' | b'\r') {
            self.i += 1;
        }
    }

    fn object(&mut self, depth: u32) -> Result<Vec<(Vec<u8>, Value)>, Error> {
        if depth > MAX_DEPTH {
            return Err(Error::JsonDepth);
        }
        self.expect(b'{')?;
        let mut members: Vec<(Vec<u8>, Value)> = Vec::new();
        self.skip_space();
        if self.take(b'}') {
            return Ok(members);
        }
        loop {
            self.skip_space();
            let key = self.string()?;
            if members.iter().any(|(k, _)| *k == key) {
                return Err(Error::DuplicateKey);
            }
            self.skip_space();
            self.expect(b':')?;
            self.skip_space();
            let value = self.value(depth)?;
            members.push((key, value));
            self.skip_space();
            if !self.take(b',') {
                self.expect(b'}')?;
                return Ok(members);
            }
        }
    }

    fn array(&mut self, depth: u32) -> Result<(), Error> {
        if depth > MAX_DEPTH {
            return Err(Error::JsonDepth);
        }
        self.expect(b'[')?;
        self.skip_space();
        if self.take(b']') {
            return Ok(());
        }
        loop {
            self.skip_space();
            self.value(depth)?;
            self.skip_space();
            if !self.take(b',') {
                return self.expect(b']');
            }
        }
    }

    /// One value inside a container at `depth`.
    fn value(&mut self, depth: u32) -> Result<Value, Error> {
        match self.peek() {
            b'"' => return Ok(Value::String(self.string()?)),
            b'-' | b'0'..=b'9' => return self.number(),
            b'{' => self.object(depth + 1).map(|_| ())?,
            b'[' => self.array(depth + 1)?,
            b't' => self.literal(b"true")?,
            b'f' => self.literal(b"false")?,
            b'n' => self.literal(b"null")?,
            _ => return Err(Error::Json),
        }
        Ok(Value::Other)
    }

    fn literal(&mut self, word: &[u8]) -> Result<(), Error> {
        if !self.b[self.i..].starts_with(word) {
            return Err(Error::Json);
        }
        self.i += word.len();
        Ok(())
    }

    /// Skips at least one digit.
    fn digits(&mut self) -> Result<(), Error> {
        if !self.peek().is_ascii_digit() {
            return Err(Error::Json);
        }
        while self.peek().is_ascii_digit() {
            self.i += 1;
        }
        Ok(())
    }

    fn number(&mut self) -> Result<Value, Error> {
        let start = self.i;
        self.take(b'-');
        if !self.take(b'0') {
            self.digits()?;
        }
        let end = self.i;
        if self.take(b'.') {
            self.digits()?;
        }
        if self.take(b'e') || self.take(b'E') {
            if !self.take(b'+') {
                self.take(b'-');
            }
            self.digits()?;
        }
        if self.i != end {
            return Ok(Value::Other);
        }
        // The slice is ASCII digits with an optional sign.
        let text = core::str::from_utf8(&self.b[start..end]).map_err(|_| Error::Json)?;
        Ok(text.parse().map_or(Value::Other, Value::Integer))
    }

    /// Parses a string and returns its decoded value as valid UTF-8.
    fn string(&mut self) -> Result<Vec<u8>, Error> {
        self.expect(b'"')?;
        let mut out = Vec::new();
        loop {
            // Copy the run up to the next quote, escape or control character.
            let rest = &self.b[self.i..];
            let run = rest.iter().position(|&c| c == b'"' || c == b'\\' || c < 0x20).ok_or(Error::Json)?;
            // Quotes, escapes and controls are ASCII, so they never split a
            // valid sequence.
            let text = core::str::from_utf8(&rest[..run]).map_err(|_| Error::Utf8)?;
            out.extend_from_slice(text.as_bytes());
            self.i += run + 1;
            match rest[run] {
                b'"' => return Ok(out),
                b'\\' => self.escape(&mut out)?,
                _ => return Err(Error::Json),
            }
        }
    }

    /// Decodes one escape; the backslash is already consumed.
    fn escape(&mut self, out: &mut Vec<u8>) -> Result<(), Error> {
        let c = self.peek();
        self.i += 1;
        out.push(match c {
            b'"' | b'\\' | b'/' => c,
            b'b' => 0x08,
            b'f' => 0x0c,
            b'n' => b'\n',
            b'r' => b'\r',
            b't' => b'\t',
            b'u' => {
                let ch = self.unicode()?;
                out.extend_from_slice(ch.encode_utf8(&mut [0; 4]).as_bytes());
                return Ok(());
            }
            _ => return Err(Error::Json),
        });
        Ok(())
    }

    /// The character of a `\uXXXX` escape, joining a surrogate pair.
    fn unicode(&mut self) -> Result<char, Error> {
        let mut code = self.hex4()?;
        if (0xd800..0xdc00).contains(&code) {
            if !(self.take(b'\\') && self.take(b'u')) {
                return Err(Error::Utf8);
            }
            let low = self.hex4()?;
            if !(0xdc00..0xe000).contains(&low) {
                return Err(Error::Utf8);
            }
            code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
        }
        char::from_u32(code).ok_or(Error::Utf8) // a lone low surrogate
    }

    fn hex4(&mut self) -> Result<u32, Error> {
        let mut code = 0;
        for _ in 0..4 {
            let digit = (self.peek() as char).to_digit(16).ok_or(Error::Json)?;
            code = code << 4 | digit;
            self.i += 1;
        }
        Ok(code)
    }
}
