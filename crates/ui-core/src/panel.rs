//! Panel registry and layout validation (docs/spec/panels.md).
//! The layout shape is layout schema version 1 (see docs/spec/panels.md).
use crate::expr::{Context, Expr};
use crate::json::Value;

pub const MAX_DEPTH: usize = 32;
pub const RATIO_MIN: f64 = 0.05;
pub const RATIO_MAX: f64 = 0.95;

#[derive(Debug, Clone)]
pub struct PanelDef {
    pub kind: String,
    pub min_instances: usize,
    pub max_instances: Option<usize>,
    pub poll: Expr,
}

impl PanelDef {
    pub fn from_json(v: &Value) -> Result<PanelDef, String> {
        let count = |k: &str| v.get(k).and_then(Value::as_f64).map(|n| n.max(0.0) as usize);
        let kind = v.get("kind").and_then(Value::as_str).ok_or("panel needs kind")?.to_string();
        let mut chars = kind.chars();
        let ok = chars.next().is_some_and(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
            && chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-' || c == '.' || c == '_');
        if !ok {
            return Err(format!("bad kind id: {kind}"));
        }
        Ok(PanelDef {
            kind,
            min_instances: count("minInstances").unwrap_or(0),
            max_instances: count("maxInstances"),
            poll: Expr::from_json(v.get("poll"))?,
        })
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum Node {
    Split { axis: String, ratio: f64, a: Box<Node>, b: Box<Node> },
    Area { tabs: Vec<String>, active: usize, collapsed: bool },
}

impl Node {
    pub fn to_json(&self) -> Value {
        match self {
            Node::Split { axis, ratio, a, b } => Value::Obj(vec![
                ("axis".into(), Value::Str(axis.clone())),
                ("ratio".into(), Value::Num(*ratio)),
                ("a".into(), a.to_json()),
                ("b".into(), b.to_json()),
            ]),
            Node::Area { tabs, active, collapsed } => Value::Obj(vec![
                ("tabs".into(), Value::Arr(tabs.iter().map(|t| Value::Str(t.clone())).collect())),
                ("active".into(), Value::Num(*active as f64)),
                ("collapsed".into(), Value::Bool(*collapsed)),
            ]),
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Layout {
    pub root: Node,
}

impl Layout {
    pub fn to_json(&self) -> Value {
        Value::Obj(vec![("version".into(), Value::Num(1.0)), ("root".into(), self.root.to_json())])
    }
    pub fn from_json(v: &Value) -> Result<Layout, String> {
        if v.get("version").and_then(Value::as_f64) != Some(1.0) {
            return Err("version".into());
        }
        Ok(Layout { root: node_from_json(v.get("root").ok_or("root")?, &mut Vec::new())? })
    }
}

/// Parses a node; clamps ratio/active and records `issues`. Shape errors return Err.
fn node_from_json(v: &Value, issues: &mut Vec<String>) -> Result<Node, String> {
    if let Some(tabs) = v.get("tabs") {
        let tabs: Vec<String> = tabs
            .as_array()
            .ok_or("tabs")?
            .iter()
            .map(|t| t.as_str().map(str::to_string).ok_or("tab"))
            .collect::<Result<_, _>>()?;
        let raw = v.get("active").and_then(Value::as_f64).ok_or("active")?;
        let collapsed = v.get("collapsed").and_then(Value::as_bool).ok_or("collapsed")?;
        let max_active = tabs.len().saturating_sub(1) as f64;
        let active = raw.clamp(0.0, max_active);
        if (active - raw).abs() > f64::EPSILON && !tabs.is_empty() {
            issues.push("active-clamped".into());
        }
        Ok(Node::Area { tabs, active: active as usize, collapsed })
    } else {
        let axis = v.get("axis").and_then(Value::as_str).ok_or("axis")?;
        if axis != "h" && axis != "v" {
            return Err("axis".into());
        }
        let raw = v.get("ratio").and_then(Value::as_f64).ok_or("ratio")?;
        if !raw.is_finite() {
            return Err("ratio".into());
        }
        let ratio = raw.clamp(RATIO_MIN, RATIO_MAX);
        if (ratio - raw).abs() > 1e-12 {
            issues.push("ratio-clamped".into());
        }
        Ok(Node::Split {
            axis: axis.to_string(),
            ratio,
            a: Box::new(node_from_json(v.get("a").ok_or("a")?, issues)?),
            b: Box::new(node_from_json(v.get("b").ok_or("b")?, issues)?),
        })
    }
}

fn depth(n: &Node) -> usize {
    match n {
        Node::Split { a, b, .. } => 1 + depth(a).max(depth(b)),
        Node::Area { .. } => 1,
    }
}

fn collect<'a>(n: &'a Node, out: &mut Vec<&'a Node>) {
    match n {
        Node::Split { a, b, .. } => {
            collect(a, out);
            collect(b, out);
        }
        Node::Area { .. } => out.push(n),
    }
}

/// A broken layout resets to `standard`; ratio and active are repaired in place.
/// Current layout schema version. Apps store the layout JSON in their own field (docs/spec/embedding.md).
pub const LAYOUT_VERSION: u32 = 1;

/// Brings a stored layout JSON up to `LAYOUT_VERSION`. Old versions are converted step by step
/// (none exist yet); a newer version is refused with `too-new` so the app can keep the file intact.
pub fn migrate(input: &Value) -> Result<Value, String> {
    match input.get("version").and_then(Value::as_f64) {
        Some(v) if v == LAYOUT_VERSION as f64 => Ok(input.clone()),
        Some(v) if v > LAYOUT_VERSION as f64 => Err("too-new".into()),
        _ => Err("unknown-version".into()),
    }
}

pub fn validate(input: &Value, registry: &[PanelDef], standard: &Layout) -> (Layout, Vec<String>) {
    let reset = |why: &str| (standard.clone(), vec![format!("reset:{why}")]);
    if input.get("version").and_then(Value::as_f64) != Some(1.0) {
        return reset("shape");
    }
    let mut issues = Vec::new();
    let root = match input.get("root").map(|r| node_from_json(r, &mut issues)) {
        Some(Ok(n)) => n,
        _ => return reset("shape"),
    };
    if depth(&root) > MAX_DEPTH {
        return reset("depth");
    }
    let mut areas = Vec::new();
    collect(&root, &mut areas);
    let mut counts = vec![0usize; registry.len()];
    for a in &areas {
        if let Node::Area { tabs, .. } = a {
            if tabs.is_empty() {
                return reset("empty-area");
            }
            for t in tabs {
                match registry.iter().position(|d| &d.kind == t) {
                    Some(i) => counts[i] += 1,
                    None => return reset("unknown-kind"),
                }
            }
        }
    }
    for (d, c) in registry.iter().zip(&counts) {
        if d.max_instances.is_some_and(|m| *c > m) {
            return reset("max-instances");
        }
    }
    for (d, c) in registry.iter().zip(&counts) {
        if *c < d.min_instances {
            return reset("min-instances");
        }
    }
    (Layout { root }, issues)
}

/// Kinds that may be offered in the kind menu now (`poll` true).
pub fn available_kinds<'a>(registry: &'a [PanelDef], ctx: &Context) -> Vec<&'a str> {
    registry.iter().filter(|d| d.poll.eval(ctx)).map(|d| d.kind.as_str()).collect()
}

#[cfg(test)]
mod migrate_tests {
    use super::*;
    use crate::json::parse;

    #[test]
    fn migrate_current_newer_unknown() {
        let cur = parse(r#"{"version":1,"root":{"tabs":["a"],"active":0,"collapsed":false}}"#).unwrap();
        assert_eq!(migrate(&cur).unwrap(), cur);
        assert_eq!(migrate(&parse(r#"{"version":2}"#).unwrap()), Err("too-new".into()));
        assert_eq!(migrate(&parse(r#"{"root":{}}"#).unwrap()), Err("unknown-version".into()));
    }
}
