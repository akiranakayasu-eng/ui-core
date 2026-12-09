//! Property descriptors (docs/spec/properties.md).
use crate::json::Value;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Kind {
    Number,
    Int,
    Bool,
    Enum,
    Text,
}

#[derive(Debug, Clone)]
pub struct Descriptor {
    pub name: String,
    pub kind: Kind,
    pub default: Value,
    pub min: Option<f64>,
    pub max: Option<f64>,
    pub precision: usize,
    pub unit: Option<String>,
    pub scale: f64,
    pub alt_units: Vec<(String, f64)>,
    pub items: Vec<String>,
}

impl Descriptor {
    pub fn from_json(v: &Value) -> Result<Descriptor, String> {
        let kind = match v.get("type").and_then(Value::as_str) {
            Some("number") => Kind::Number,
            Some("int") => Kind::Int,
            Some("bool") => Kind::Bool,
            Some("enum") => Kind::Enum,
            Some("string") => Kind::Text,
            other => return Err(format!("unsupported type {other:?}")),
        };
        let num = |k: &str| v.get(k).and_then(Value::as_f64);
        let alt_units = match v.get("altUnits") {
            Some(Value::Obj(o)) => o.iter().filter_map(|(k, x)| x.as_f64().map(|n| (k.clone(), n))).collect(),
            _ => Vec::new(),
        };
        let items = match v.get("items").and_then(Value::as_array) {
            Some(a) => a.iter().filter_map(|x| x.as_str().map(str::to_string)).collect(),
            None => Vec::new(),
        };
        let default_precision = if kind == Kind::Number { 2 } else { 0 };
        Ok(Descriptor {
            name: v.get("name").and_then(Value::as_str).ok_or("descriptor needs name")?.to_string(),
            kind,
            default: v.get("default").cloned().unwrap_or(Value::Null),
            min: num("min"),
            max: num("max"),
            precision: num("precision").map(|p| p.max(0.0) as usize).unwrap_or(default_precision),
            unit: v.get("unit").and_then(Value::as_str).map(str::to_string),
            scale: num("scale").unwrap_or(1.0),
            alt_units,
            items,
        })
    }

    pub fn reset(&self) -> Value {
        self.default.clone()
    }

    /// Hard bounds; ints are rounded; an unknown enum item becomes the default.
    pub fn clamp(&self, v: &Value) -> Value {
        match (self.kind, v) {
            (Kind::Number | Kind::Int, Value::Num(n)) => {
                let mut x = if self.kind == Kind::Int { n.round() } else { *n };
                if let Some(lo) = self.min {
                    x = x.max(lo);
                }
                if let Some(hi) = self.max {
                    x = x.min(hi);
                }
                Value::Num(x)
            }
            (Kind::Enum, Value::Str(s)) if self.items.iter().any(|i| i == s) => v.clone(),
            (Kind::Enum, _) => self.default.clone(),
            _ => v.clone(),
        }
    }

    /// Shown text: scale applied, `precision` digits, unit attached.
    pub fn format(&self, v: &Value) -> String {
        match (self.kind, v) {
            (Kind::Number, Value::Num(n)) => {
                format!("{:.*}{}", self.precision, n * self.scale, self.unit.as_deref().unwrap_or(""))
            }
            (Kind::Int, Value::Num(n)) => format!("{:.0}{}", n.round(), self.unit.as_deref().unwrap_or("")),
            (_, Value::Str(s)) => s.clone(),
            (_, Value::Bool(b)) => b.to_string(),
            _ => String::new(),
        }
    }

    /// Click-to-edit input. No expressions; failure leaves the value to the caller.
    pub fn parse(&self, text: &str) -> Result<Value, String> {
        if !matches!(self.kind, Kind::Number | Kind::Int) {
            return Err("not a numeric property".into());
        }
        let t = text.trim();
        let b = t.as_bytes();
        let mut i = 0;
        if i < b.len() && (b[i] == b'-' || b[i] == b'+') {
            i += 1;
        }
        let digits_start = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        let mut digits = i - digits_start;
        if i < b.len() && b[i] == b'.' {
            i += 1;
            let frac = i;
            while i < b.len() && b[i].is_ascii_digit() {
                i += 1;
            }
            digits += i - frac;
        }
        if digits == 0 {
            return Err(format!("not a number: {t:?}"));
        }
        let shown: f64 = t[..i].parse().map_err(|_| format!("not a number: {t:?}"))?;
        let rest = t[i..].trim();
        let multiplier = if rest.is_empty() || self.unit.as_deref() == Some(rest) {
            self.scale
        } else if let Some((_, m)) = self.alt_units.iter().find(|(u, _)| u == rest) {
            *m
        } else {
            return Err(format!("unknown unit {rest:?}"));
        };
        if multiplier == 0.0 {
            return Err("zero scale".into());
        }
        Ok(self.clamp(&Value::Num(shown / multiplier)))
    }
}
