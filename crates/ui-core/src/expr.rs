//! Condition expressions (docs/spec/keymap.md section 3): data, not functions.
use crate::json::Value;
use std::collections::HashMap;

/// Context flags and values handed in by the host (booleans and strings).
pub type Context = HashMap<String, Value>;

#[derive(Debug, Clone, PartialEq)]
pub enum Expr {
    Always,
    Flag(String),
    Not(Box<Expr>),
    All(Vec<Expr>),
    Any(Vec<Expr>),
    Eq(String, Value),
}

impl Expr {
    /// `null` or a missing expression is "always true".
    pub fn from_json(v: Option<&Value>) -> Result<Expr, String> {
        let v = match v {
            None | Some(Value::Null) => return Ok(Expr::Always),
            Some(v) => v,
        };
        match v {
            Value::Str(s) => Ok(Expr::Flag(s.clone())),
            Value::Obj(o) if o.len() == 1 => {
                let (k, inner) = &o[0];
                match k.as_str() {
                    "not" => Ok(Expr::Not(Box::new(Expr::from_json(Some(inner))?))),
                    "all" | "any" => {
                        let items = inner.as_array().ok_or("all/any need an array")?;
                        let list = items.iter().map(|x| Expr::from_json(Some(x))).collect::<Result<Vec<_>, _>>()?;
                        Ok(if k == "all" { Expr::All(list) } else { Expr::Any(list) })
                    }
                    "eq" => {
                        let a = inner.as_array().ok_or("eq needs [flag, value]")?;
                        match a {
                            [Value::Str(name), val] => Ok(Expr::Eq(name.clone(), val.clone())),
                            _ => Err("eq needs [flag, value]".into()),
                        }
                    }
                    other => Err(format!("unknown operator {other}")),
                }
            }
            _ => Err("bad expression".into()),
        }
    }

    /// Unknown flags are false.
    pub fn eval(&self, ctx: &Context) -> bool {
        match self {
            Expr::Always => true,
            Expr::Flag(f) => ctx.get(f) == Some(&Value::Bool(true)),
            Expr::Not(e) => !e.eval(ctx),
            Expr::All(l) => l.iter().all(|e| e.eval(ctx)),
            Expr::Any(l) => l.iter().any(|e| e.eval(ctx)),
            Expr::Eq(f, v) => ctx.get(f) == Some(v),
        }
    }
}
