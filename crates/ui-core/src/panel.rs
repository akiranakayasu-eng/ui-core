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
    /// Optional display data the host registered; the core only carries it (a renderer reads it).
    pub title: Option<String>,
    pub icon: Option<String>,
    /// Smallest useful size `(w, h)` in the host's units (for example points or pixels).
    pub min_size: Option<(f64, f64)>,
}

impl PanelDef {
    /// A definition with no display data.
    pub fn plain(kind: &str, min_instances: usize, max_instances: Option<usize>) -> PanelDef {
        PanelDef { kind: kind.to_string(), min_instances, max_instances, poll: Expr::from_json(None).unwrap_or_else(|_| unreachable!()), title: None, icon: None, min_size: None }
    }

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
            title: v.get("title").and_then(Value::as_str).map(str::to_string),
            icon: v.get("icon").and_then(Value::as_str).map(str::to_string),
            min_size: match v.get("minSize") {
                Some(m) => {
                    let side = |k: &str| m.get(k).and_then(Value::as_f64).filter(|n| *n >= 0.0);
                    Some((side("w").ok_or("minSize.w must be a number >= 0")?, side("h").ok_or("minSize.h must be a number >= 0")?))
                }
                None => None,
            },
        })
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum Node {
    Split { axis: String, ratio: f64, a: Box<Node>, b: Box<Node> },
    Area { tabs: Vec<Tab>, active: usize, collapsed: bool },
}

/// A tab: a stable id (kept by every operation; the app keys its per-tab state by it) and a kind.
/// The kind may be one the registry does not know: such a tab is kept, not dropped (docs/spec/panels.md).
#[derive(Debug, Clone, PartialEq)]
pub struct Tab {
    pub id: String,
    pub kind: String,
}

impl Node {
    pub fn to_json(&self) -> Value {
        self.json(false)
    }
    /// Version 1 shape (tabs are plain kind names, ids dropped): for callers that still speak version 1.
    pub fn to_json_v1(&self) -> Value {
        self.json(true)
    }
    fn json(&self, v1: bool) -> Value {
        match self {
            Node::Split { axis, ratio, a, b } => Value::Obj(vec![
                ("axis".into(), Value::Str(axis.clone())),
                ("ratio".into(), Value::Num(*ratio)),
                ("a".into(), a.json(v1)),
                ("b".into(), b.json(v1)),
            ]),
            Node::Area { tabs, active, collapsed } => Value::Obj(vec![
                ("tabs".into(), Value::Arr(tabs.iter().map(|t| if v1 { Value::Str(t.kind.clone()) } else { Value::Obj(vec![("id".into(), Value::Str(t.id.clone())), ("kind".into(), Value::Str(t.kind.clone()))]) }).collect())),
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
        Value::Obj(vec![("version".into(), Value::Num(LAYOUT_VERSION as f64)), ("root".into(), self.root.to_json())])
    }
    /// Version 1 shape: tabs are plain kind names and the ids are dropped.
    pub fn to_json_v1(&self) -> Value {
        Value::Obj(vec![("version".into(), Value::Num(1.0)), ("root".into(), self.root.to_json_v1())])
    }
    /// Reads version 1 (ids are assigned) or version 2.
    pub fn from_json(v: &Value) -> Result<Layout, String> {
        let ver = v.get("version").and_then(Value::as_f64);
        if ver != Some(1.0) && ver != Some(LAYOUT_VERSION as f64) {
            return Err("version".into());
        }
        let mut root = node_from_json(v.get("root").ok_or("root")?, &mut Vec::new())?;
        assign_ids(&mut root)?;
        Ok(Layout { root })
    }
    /// Every tab id in drawing order.
    pub fn tab_ids(&self) -> Vec<String> {
        fn walk(n: &Node, out: &mut Vec<String>) {
            match n {
                Node::Split { a, b, .. } => {
                    walk(a, out);
                    walk(b, out);
                }
                Node::Area { tabs, .. } => out.extend(tabs.iter().map(|t| t.id.clone())),
            }
        }
        let mut out = vec![];
        walk(&self.root, &mut out);
        out
    }
    /// An unused id of the form `t<number>`.
    pub fn fresh_id(&self) -> String {
        let max = self.tab_ids().iter().filter_map(|i| i.strip_prefix('t').and_then(|n| n.parse::<u64>().ok())).max().unwrap_or(0);
        format!("t{}", max + 1)
    }
}

/// Parses a node; clamps ratio/active and records `issues`. Shape errors return Err.
fn node_from_json(v: &Value, issues: &mut Vec<String>) -> Result<Node, String> {
    if let Some(tabs) = v.get("tabs") {
        // A tab is a kind name (version 1, id assigned later) or {id, kind} (version 2).
        let tabs: Vec<Tab> = tabs
            .as_array()
            .ok_or("tabs")?
            .iter()
            .map(|t| match t {
                Value::Str(k) => Ok(Tab { id: String::new(), kind: k.clone() }),
                Value::Obj(_) => Ok(Tab {
                    id: t.get("id").and_then(Value::as_str).filter(|i| !i.is_empty()).ok_or("tab id")?.to_string(),
                    kind: t.get("kind").and_then(Value::as_str).ok_or("tab kind")?.to_string(),
                }),
                _ => Err("tab"),
            })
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

/// Gives id-less tabs (version 1) ids `t1`, `t2`, ... in drawing order, skipping ids already used.
/// Duplicate ids are an error.
fn assign_ids(root: &mut Node) -> Result<(), String> {
    fn used(n: &Node, out: &mut Vec<String>) -> Result<(), String> {
        match n {
            Node::Split { a, b, .. } => {
                used(a, out)?;
                used(b, out)
            }
            Node::Area { tabs, .. } => {
                for t in tabs.iter().filter(|t| !t.id.is_empty()) {
                    if out.contains(&t.id) {
                        return Err("duplicate tab id".into());
                    }
                    out.push(t.id.clone());
                }
                Ok(())
            }
        }
    }
    fn fill(n: &mut Node, taken: &[String], next: &mut u64) {
        match n {
            Node::Split { a, b, .. } => {
                fill(a, taken, next);
                fill(b, taken, next);
            }
            Node::Area { tabs, .. } => {
                for t in tabs.iter_mut().filter(|t| t.id.is_empty()) {
                    loop {
                        let id = format!("t{next}");
                        *next += 1;
                        if !taken.contains(&id) {
                            t.id = id;
                            break;
                        }
                    }
                }
            }
        }
    }
    let mut taken = Vec::new();
    used(root, &mut taken)?;
    let mut next = 1;
    fill(root, &taken, &mut next);
    Ok(())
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
pub const LAYOUT_VERSION: u32 = 2;

/// Brings a stored layout JSON up to `LAYOUT_VERSION`. Version 1 is converted (tabs get ids `t1`, `t2`, ...);
/// a newer version is refused with `too-new` so the app can keep the file intact.
pub fn migrate(input: &Value) -> Result<Value, String> {
    match input.get("version").and_then(Value::as_f64) {
        Some(v) if v == LAYOUT_VERSION as f64 => Ok(input.clone()),
        Some(1.0) => Ok(Layout::from_json(input)?.to_json()),
        Some(v) if v > LAYOUT_VERSION as f64 => Err("too-new".into()),
        _ => Err("unknown-version".into()),
    }
}

pub fn validate(input: &Value, registry: &[PanelDef], standard: &Layout) -> (Layout, Vec<String>) {
    let reset = |why: &str| (standard.clone(), vec![format!("reset:{why}")]);
    let ver = input.get("version").and_then(Value::as_f64);
    if ver != Some(1.0) && ver != Some(LAYOUT_VERSION as f64) {
        return reset("shape");
    }
    let mut issues = Vec::new();
    let mut root = match input.get("root").map(|r| node_from_json(r, &mut issues)) {
        Some(Ok(n)) => n,
        _ => return reset("shape"),
    };
    if assign_ids(&mut root).is_err() {
        return reset("shape");
    }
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
                match registry.iter().position(|d| d.kind == t.kind) {
                    Some(i) => counts[i] += 1,
                    None => {
                        // Unknown kinds stay in the layout (an app or plugin may be missing); say so once per kind.
                        let w = format!("unknown-kind:{}", t.kind);
                        if !issues.contains(&w) {
                            issues.push(w);
                        }
                    }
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

/// `validate`, plus a `hidden:<tabId>` issue for every tab whose kind's `poll` is false in `ctx`.
/// The layout is not changed: a hidden tab stays (the host shows it empty or greyed out until `poll` is true again).
pub fn validate_ctx(input: &Value, registry: &[PanelDef], standard: &Layout, ctx: &Context) -> (Layout, Vec<String>) {
    let (layout, mut issues) = validate(input, registry, standard);
    let mut areas = Vec::new();
    collect(&layout.root, &mut areas);
    for a in areas {
        if let Node::Area { tabs, .. } = a {
            for t in tabs {
                if registry.iter().any(|d| d.kind == t.kind && !d.poll.eval(ctx)) {
                    issues.push(format!("hidden:{}", t.id));
                }
            }
        }
    }
    (layout, issues)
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
        let cur = parse(r#"{"version":2,"root":{"tabs":[{"id":"t1","kind":"a"}],"active":0,"collapsed":false}}"#).unwrap();
        assert_eq!(migrate(&cur).unwrap(), cur);
        let v1 = parse(r#"{"version":1,"root":{"tabs":["a"],"active":0,"collapsed":false}}"#).unwrap();
        assert_eq!(migrate(&v1).unwrap(), cur);
        assert_eq!(migrate(&parse(r#"{"version":3}"#).unwrap()), Err("too-new".into()));
        assert_eq!(migrate(&parse(r#"{"root":{}}"#).unwrap()), Err("unknown-version".into()));
    }
}
