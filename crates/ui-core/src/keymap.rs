//! Keymap resolution (docs/spec/keymap.md).
use crate::expr::{Context, Expr};
use crate::json::Value;
use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq)]
pub struct Binding {
    pub code: String,
    pub ctrl: bool,
    pub shift: bool,
    pub alt: bool,
}

impl Binding {
    pub fn from_json(v: &Value) -> Result<Binding, String> {
        let flag = |k: &str| v.get(k).and_then(Value::as_bool).unwrap_or(false);
        Ok(Binding {
            code: v.get("code").and_then(Value::as_str).ok_or("binding needs code")?.to_string(),
            ctrl: flag("ctrl"),
            shift: flag("shift"),
            alt: flag("alt"),
        })
    }
}

/// A key press. `ctrl` is Ctrl-or-Command (the host merges them).
#[derive(Debug, Clone)]
pub struct Event {
    pub code: String,
    pub ctrl: bool,
    pub shift: bool,
    pub alt: bool,
    /// The user is typing in an input field.
    pub editable: bool,
}

impl Event {
    pub fn from_json(v: &Value) -> Result<Event, String> {
        let flag = |k: &str| v.get(k).and_then(Value::as_bool).unwrap_or(false);
        Ok(Event {
            code: v.get("code").and_then(Value::as_str).ok_or("event needs code")?.to_string(),
            ctrl: flag("ctrl") || flag("meta"),
            shift: flag("shift"),
            alt: flag("alt"),
            editable: flag("editable"),
        })
    }
}

#[derive(Debug, Clone)]
pub struct Action {
    pub id: String,
    pub surface: String,
    pub bindings: Vec<Binding>,
    pub when: Expr,
    pub allow_in_editable: bool,
}

impl Action {
    pub fn from_json(v: &Value) -> Result<Action, String> {
        let bindings = match v.get("bindings").and_then(Value::as_array) {
            Some(a) => a.iter().map(Binding::from_json).collect::<Result<Vec<_>, _>>()?,
            None => Vec::new(),
        };
        Ok(Action {
            id: v.get("id").and_then(Value::as_str).ok_or("action needs id")?.to_string(),
            surface: v.get("surface").and_then(Value::as_str).ok_or("action needs surface")?.to_string(),
            bindings,
            when: Expr::from_json(v.get("when"))?,
            allow_in_editable: v.get("allowInEditable").and_then(Value::as_bool).unwrap_or(false),
        })
    }
}

/// The user's changes on top of the preset: `set` replaces an action's bindings, `clear` removes them.
#[derive(Debug, Clone, Default)]
pub struct Diff {
    pub set: HashMap<String, Vec<Binding>>,
    pub clear: Vec<String>,
}

impl Diff {
    pub fn from_json(v: &Value) -> Result<Diff, String> {
        let mut d = Diff::default();
        if let Some(Value::Obj(o)) = v.get("set") {
            for (id, list) in o {
                let l = list.as_array().ok_or("set needs arrays")?;
                d.set.insert(id.clone(), l.iter().map(Binding::from_json).collect::<Result<Vec<_>, _>>()?);
            }
        }
        if let Some(a) = v.get("clear").and_then(Value::as_array) {
            d.clear = a.iter().filter_map(|x| x.as_str().map(str::to_string)).collect();
        }
        Ok(d)
    }
}

#[derive(Debug, Clone, PartialEq, Default)]
pub struct Resolution {
    pub action: Option<String>,
    /// Action ids in registry order; non-empty means nothing runs.
    pub conflict: Vec<String>,
}

fn matches(b: &Binding, e: &Event) -> bool {
    b.code == e.code && b.ctrl == e.ctrl && b.shift == e.shift && b.alt == e.alt
}

/// `surfaces` is the active surfaces, narrowest first.
pub fn resolve(registry: &[Action], diff: &Diff, surfaces: &[String], ctx: &Context, event: &Event) -> Resolution {
    for surface in surfaces {
        let mut found: Vec<&Action> = Vec::new();
        for a in registry.iter().filter(|a| &a.surface == surface) {
            if event.editable && !a.allow_in_editable {
                continue;
            }
            let bindings: &[Binding] = if diff.clear.contains(&a.id) {
                &[]
            } else if let Some(s) = diff.set.get(&a.id) {
                s
            } else {
                &a.bindings
            };
            if bindings.iter().any(|b| matches(b, event)) && a.when.eval(ctx) {
                found.push(a);
            }
        }
        match found.len() {
            0 => continue,
            1 => return Resolution { action: Some(found[0].id.clone()), conflict: vec![] },
            _ => return Resolution { action: None, conflict: found.iter().map(|a| a.id.clone()).collect() },
        }
    }
    Resolution::default()
}
