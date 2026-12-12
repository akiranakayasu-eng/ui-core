//! Runs the shared conformance vectors in ../../vectors. Every implementation must pass the same files.
use ui_core::expr::{Context, Expr};
use ui_core::history::History;
use ui_core::json::{json_eq, parse, Value};
use ui_core::keymap::{resolve, Action, Diff, Event};
use ui_core::panel::{validate, Layout, PanelDef};
use ui_core::property::Descriptor;

fn load(name: &str) -> Value {
    let path = format!("{}/../../vectors/{}", env!("CARGO_MANIFEST_DIR"), name);
    parse(&std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{path}: {e}"))).unwrap_or_else(|e| panic!("{path}: {e}"))
}

fn ctx_from(v: &Value) -> Context {
    match v {
        Value::Obj(o) => o.iter().cloned().collect(),
        _ => Context::new(),
    }
}

fn cases<'a>(v: &'a Value, key: &str) -> &'a [Value] {
    v.get(key).and_then(Value::as_array).unwrap_or_else(|| panic!("missing {key}"))
}

fn name(c: &Value) -> &str {
    c.get("name").and_then(Value::as_str).unwrap_or("?")
}

#[test]
fn expressions() {
    let v = load("expr-vectors.json");
    for c in cases(&v, "cases") {
        let e = Expr::from_json(c.get("expr")).unwrap();
        let got = e.eval(&ctx_from(c.get("context").unwrap()));
        assert_eq!(Some(got), c.get("expect").and_then(Value::as_bool), "{}", name(c));
    }
}

#[test]
fn keymap() {
    let v = load("keymap-vectors.json");
    let registry: Vec<Action> = cases(&v, "registry").iter().map(|a| Action::from_json(a).unwrap()).collect();
    for c in cases(&v, "resolve") {
        let diff = c.get("diff").map(|d| Diff::from_json(d).unwrap()).unwrap_or_default();
        let surfaces: Vec<String> =
            cases(c, "surfaces").iter().map(|s| s.as_str().unwrap().to_string()).collect();
        let event = Event::from_json(c.get("event").unwrap()).unwrap();
        let r = resolve(&registry, &diff, &surfaces, &ctx_from(c.get("context").unwrap()), &event);
        let want = c.get("expect").unwrap();
        let want_action = want.get("action").and_then(Value::as_str).map(str::to_string);
        let want_conflict: Vec<String> =
            cases(want, "conflict").iter().map(|s| s.as_str().unwrap().to_string()).collect();
        assert_eq!(r.action, want_action, "{}", name(c));
        assert_eq!(r.conflict, want_conflict, "{}", name(c));
    }
}

#[test]
fn history() {
    let v = load("history-vectors.json");
    for c in cases(&v, "cases") {
        let mut h = History::new(c.get("capacity").and_then(Value::as_f64).unwrap() as usize);
        for op in cases(c, "ops") {
            match op.get("op").and_then(Value::as_str).unwrap() {
                "push" => h.push(
                    op.get("label").and_then(Value::as_str).unwrap(),
                    op.get("group").and_then(Value::as_str),
                    op.get("grouped").and_then(Value::as_bool).unwrap_or(false),
                ),
                "undo" => {
                    h.undo();
                }
                "redo" => {
                    h.redo();
                }
                "clear" => h.clear(),
                other => panic!("unknown op {other}"),
            }
        }
        let want = c.get("expect").unwrap();
        let steps: Vec<&str> = h.steps().iter().map(|s| s.label.as_str()).collect();
        let want_steps: Vec<&str> = cases(want, "steps").iter().map(|s| s.as_str().unwrap()).collect();
        assert_eq!(steps, want_steps, "{}", name(c));
        assert_eq!(Some(h.cursor() as f64), want.get("cursor").and_then(Value::as_f64), "{}", name(c));
    }
}

#[test]
fn properties() {
    let v = load("property-vectors.json");
    let descs = match v.get("descriptors").unwrap() {
        Value::Obj(o) => o.iter().map(|(k, d)| (k.clone(), Descriptor::from_json(d).unwrap())).collect::<Vec<_>>(),
        _ => panic!("descriptors"),
    };
    for c in cases(&v, "cases") {
        let dn = c.get("desc").and_then(Value::as_str).unwrap();
        let d = &descs.iter().find(|(k, _)| k == dn).unwrap().1;
        let input = c.get("input").unwrap();
        let want = c.get("expect").unwrap();
        match c.get("op").and_then(Value::as_str).unwrap() {
            "parse" => {
                let r = d.parse(input.as_str().unwrap());
                if want.get("ok").and_then(Value::as_bool) == Some(true) {
                    let got = r.unwrap_or_else(|e| panic!("{}: {e}", name(c)));
                    assert!(json_eq(&got, want.get("value").unwrap()), "{}: {got:?}", name(c));
                } else {
                    assert!(r.is_err(), "{}", name(c));
                }
            }
            "format" => assert_eq!(Value::Str(d.format(input)), *want, "{}", name(c)),
            "clamp" => assert!(json_eq(&d.clamp(input), want), "{}", name(c)),
            "reset" => assert!(json_eq(&d.reset(), want), "{}", name(c)),
            other => panic!("unknown op {other}"),
        }
    }
}

#[test]
fn panels() {
    let v = load("panel-vectors.json");
    let registry: Vec<PanelDef> = cases(&v, "registry").iter().map(|d| PanelDef::from_json(d).unwrap()).collect();
    let standard = Layout::from_json(v.get("standard").unwrap()).unwrap();
    for c in cases(&v, "validate") {
        let (layout, issues) = validate(c.get("input").unwrap(), &registry, &standard);
        let want = c.get("expect").unwrap();
        assert!(json_eq(&layout.to_json_v1(), want.get("layout").unwrap()), "{}: {:?}", name(c), layout.to_json_v1());
        let want_issues: Vec<&str> = cases(want, "issues").iter().map(|s| s.as_str().unwrap()).collect();
        assert_eq!(issues.iter().map(String::as_str).collect::<Vec<_>>(), want_issues, "{}", name(c));
    }
}

#[test]
fn panels_with_context() {
    use ui_core::panel::validate_ctx;
    let v = load("panel-vectors.json");
    let registry: Vec<PanelDef> = cases(&v, "registry").iter().map(|d| PanelDef::from_json(d).unwrap()).collect();
    let standard = Layout::from_json(v.get("standardV2").unwrap()).unwrap();
    for c in cases(&v, "validateCtx") {
        let ctx: ui_core::expr::Context = match c.get("context") {
            Some(Value::Obj(o)) => o.iter().cloned().collect(),
            _ => Default::default(),
        };
        let (layout, issues) = validate_ctx(c.get("input").unwrap(), &registry, &standard, &ctx);
        let want = c.get("expect").unwrap();
        assert!(json_eq(&layout.to_json(), want.get("layout").unwrap()), "{}: {}", name(c), layout.to_json().to_json_string());
        let want_issues: Vec<&str> = cases(want, "issues").iter().map(|s| s.as_str().unwrap()).collect();
        assert_eq!(issues.iter().map(String::as_str).collect::<Vec<_>>(), want_issues, "{}", name(c));
    }
}

/// Layout-tree operations: the shared layout-vectors.json (op cases only; the `text` loading
/// cases belong to the strict loader, which resets instead of clamping — see vectors/README.md).
#[test]
fn layout_ops() {
    use ui_core::expr::Expr;
    let v = load("layout-vectors.json");
    let reg: Vec<PanelDef> = ["viewer", "stack", "outputs", "assets", "properties", "region", "minimap", "audio", "debug", "setup", "guide"]
        .iter()
        .map(|k| {
            let single = *k == "viewer";
            PanelDef {
                kind: k.to_string(),
                min_instances: usize::from(single),
                max_instances: if single { Some(1) } else { None },
                poll: Expr::from_json(None).unwrap(),
            }
        })
        .collect();
    let mut n = 0;
    for c in cases(&v, "cases") {
        let Some(op) = c.get("op") else { continue };
        n += 1;
        let layout = Layout::from_json(c.get("input").unwrap()).unwrap_or_else(|e| panic!("{}: {e}", name(c)));
        let s = |k: &str| op.get(k).and_then(Value::as_str).unwrap_or("").to_string();
        let f = |k: &str| op.get(k).and_then(Value::as_f64).unwrap_or(0.0);
        let got = match op.get("type").and_then(Value::as_str).unwrap() {
            "split" => layout.split(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind"), op.get("id").and_then(Value::as_str)),
            "join" => layout.join(&s("keep"), &s("remove")),
            "swap" => layout.swap(&s("a"), &s("b")),
            "moveTab" => layout.move_tab(&s("from"), f("tab") as usize, &s("to"), f("index") as usize),
            "resize" => layout.resize(&s("split"), f("ratio")),
            "setCollapsed" => layout.set_collapsed(&s("area"), op.get("collapsed").and_then(Value::as_bool).unwrap()),
            "close" => layout.close(&reg, &s("area")),
            "activate" => layout.activate(&s("area"), f("index") as usize),
            other => panic!("unknown op {other}"),
        };
        let want = c.get("expect").unwrap();
        match got {
            Some(l) => assert!(json_eq(&l.to_json_v1(), want), "{}: {:?}", name(c), l.to_json()),
            None => assert!(want.is_null(), "{}: expected a result, got None", name(c)),
        }
    }
    assert!(n >= 36, "only {n} op cases");
}

/// Extra layout cases (activate, refused inputs) and the layout migration.
#[test]
fn layout_extra() {
    use ui_core::panel::migrate;
    let v = load("layout-extra-vectors.json");
    let reg: Vec<PanelDef> = cases(&v, "registry").iter().map(|d| PanelDef::from_json(d).unwrap()).collect();
    for c in cases(&v, "cases") {
        let op = c.get("op").unwrap();
        let layout = Layout::from_json(c.get("input").unwrap()).unwrap();
        let s = |k: &str| op.get(k).and_then(Value::as_str).unwrap_or("").to_string();
        let f = |k: &str| op.get(k).and_then(Value::as_f64).unwrap_or(0.0);
        let got = match op.get("type").and_then(Value::as_str).unwrap() {
            "activate" => layout.activate(&s("area"), f("index") as usize),
            "split" => layout.split(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind"), op.get("id").and_then(Value::as_str)),
            "join" => layout.join(&s("keep"), &s("remove")),
            other => panic!("unknown op {other}"),
        };
        let want = c.get("expect").unwrap();
        match got {
            Some(l) => assert!(json_eq(&l.to_json_v1(), want), "{}: {:?}", name(c), l.to_json()),
            None => assert!(want.is_null(), "{}: expected a result, got None", name(c)),
        }
    }
    for c in cases(&v, "migrate") {
        let want = c.get("expect").unwrap();
        match migrate(c.get("input").unwrap()) {
            Ok(l) => assert!(want.get("ok").and_then(Value::as_bool) == Some(true) && json_eq(&l, want.get("layout").unwrap()), "{}", name(c)),
            Err(e) => assert_eq!(Some(e.as_str()), want.get("error").and_then(Value::as_str), "{}", name(c)),
        }
    }
}

/// Version 2: tab ids survive every operation; unknown kinds stay; duplicate ids are refused.
#[test]
fn layout_v2() {
    let v = load("layout-v2-vectors.json");
    let reg: Vec<PanelDef> = cases(&v, "registry").iter().map(|d| PanelDef::from_json(d).unwrap()).collect();
    for c in cases(&v, "cases") {
        let op = c.get("op").unwrap();
        let layout = Layout::from_json(c.get("input").unwrap()).unwrap();
        let s = |k: &str| op.get(k).and_then(Value::as_str).unwrap_or("").to_string();
        let f = |k: &str| op.get(k).and_then(Value::as_f64).unwrap_or(0.0);
        let got = match op.get("type").and_then(Value::as_str).unwrap() {
            "split" => layout.split(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind"), op.get("id").and_then(Value::as_str)),
            "moveTab" => layout.move_tab(&s("from"), f("tab") as usize, &s("to"), f("index") as usize),
            "join" => layout.join(&s("keep"), &s("remove")),
            "swap" => layout.swap(&s("a"), &s("b")),
            "activate" => layout.activate(&s("area"), f("index") as usize),
            "setKind" => layout.set_kind(&reg, &s("area"), f("index") as usize, &s("kind")),
            "close" => layout.close(&reg, &s("area")),
            other => panic!("unknown op {other}"),
        };
        let want = c.get("expect").unwrap();
        match got {
            Some(l) => assert!(json_eq(&l.to_json(), want), "{}: {:?}", name(c), l.to_json()),
            None => assert!(want.is_null(), "{}: expected a result, got None", name(c)),
        }
    }
    for c in cases(&v, "validate") {
        let standard = Layout::from_json(c.get("standard").unwrap()).unwrap();
        let (l, issues) = validate(c.get("input").unwrap(), &reg, &standard);
        let want = c.get("expect").unwrap();
        assert!(json_eq(&l.to_json(), want.get("layout").unwrap()), "{}: {:?}", name(c), l.to_json());
        let wi: Vec<&str> = cases(want, "issues").iter().map(|s| s.as_str().unwrap()).collect();
        assert_eq!(issues.iter().map(String::as_str).collect::<Vec<_>>(), wi, "{}", name(c));
    }
}
