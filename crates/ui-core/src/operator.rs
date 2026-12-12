//! Operator registry (docs/spec/operators.md sections 1-2). The core decides what may run and whether a
//! result leaves an undo step; the host runs the operator itself.
use crate::expr::{Context, Expr};
use crate::json::Value;

#[derive(Debug, Clone)]
pub struct Operator {
    pub id: String,
    pub undo: bool,
    pub grouped: bool,
    pub internal: bool,
    pub blocking: bool,
    pub poll: Expr,
}

/// What an operator reported after running.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Outcome {
    Finished,
    Cancelled,
    RunningModal,
    PassThrough,
}

impl Outcome {
    pub fn parse(s: &str) -> Option<Outcome> {
        match s {
            "finished" => Some(Outcome::Finished),
            "cancelled" => Some(Outcome::Cancelled),
            "running_modal" => Some(Outcome::RunningModal),
            "pass_through" => Some(Outcome::PassThrough),
            _ => None,
        }
    }
}

impl Operator {
    pub fn from_json(v: &Value) -> Result<Operator, String> {
        let id = v.get("id").and_then(Value::as_str).ok_or("operator needs id")?.to_string();
        let ok = !id.is_empty()
            && id.split('.').all(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '_'));
        if !ok {
            return Err(format!("bad operator id: {id}"));
        }
        let flag = |k: &str| v.get("flags").and_then(|f| f.get(k)).and_then(Value::as_bool).unwrap_or(false);
        Ok(Operator {
            id,
            undo: flag("undo"),
            grouped: flag("grouped"),
            internal: flag("internal"),
            blocking: flag("blocking"),
            poll: Expr::from_json(v.get("poll"))?,
        })
    }

    /// May the operator run now? (Calling one that may not run is `cancelled`.)
    pub fn can_run(&self, ctx: &Context) -> bool {
        self.poll.eval(ctx)
    }

    /// Does this result leave an undo step? Only `finished` of an operator flagged `undo`.
    pub fn leaves_step(&self, outcome: Outcome) -> bool {
        self.undo && outcome == Outcome::Finished
    }
}

/// Ids that may run now, in registry order. `menus` leaves out `internal` ones (menus and keys list only these).
pub fn available<'a>(registry: &'a [Operator], ctx: &Context, menus: bool) -> Vec<&'a str> {
    registry.iter().filter(|o| o.can_run(ctx) && !(menus && o.internal)).map(|o| o.id.as_str()).collect()
}
