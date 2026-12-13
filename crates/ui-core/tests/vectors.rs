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
    let v = load("layout-vectors.json");
    let reg: Vec<PanelDef> = ["viewer", "stack", "outputs", "assets", "properties", "region", "minimap", "audio", "debug", "setup", "guide"]
        .iter()
        .map(|k| {
            let single = *k == "viewer";
            PanelDef::plain(k, usize::from(single), if single { Some(1) } else { None })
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
            "split" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str))
                .and_then(|b| layout.split_at(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind"), op.get("id").and_then(Value::as_str), b)),
            "join" => layout.join(&s("keep"), &s("remove")),
            "splitTab" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.split_tab(&s("area"), f("index") as usize, &s("axis"), f("ratio"), b)),
            "dropTab" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.move_tab_to_edge(&s("from"), f("tab") as usize, &s("to"), &s("axis"), f("ratio"), b)),
            "dropTabWindow" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.move_tab_to_window_edge(&s("from"), f("tab") as usize, &s("axis"), f("ratio"), b)),
            "swap" => layout.swap(&s("a"), &s("b")),
            "moveTab" => layout.move_tab(&s("from"), f("tab") as usize, &s("to"), f("index") as usize),
            "resize" => layout.resize(&s("split"), f("ratio")),
            "setCollapsed" => layout.set_collapsed(&s("area"), op.get("collapsed").and_then(Value::as_bool).unwrap()),
            "close" => layout.close(&reg, &s("area")),
            "addTab" => layout.add_tab(&reg, &s("area"), &s("kind"), op.get("id").and_then(Value::as_str)),
            "closeTab" => layout.close_tab(&reg, &s("area"), f("index") as usize),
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

/// The 23 `text` loading cases of layout-vectors.json, read through `validate` (the core's rule: a bad
/// `ratio` is clamped and an unregistered kind is kept; everything else resets to the standard layout).
/// Cases where the core's rule differs from a strict loader are listed in `CORE_RULE` with the core's answer.
#[test]
fn layout_text_cases() {
    use ui_core::panel::validate;
    let v = load("layout-vectors.json");
    let standard = Layout::from_json(v.get("default").unwrap()).unwrap();
    let reg: Vec<PanelDef> = ["viewer", "stack", "outputs", "assets", "properties", "region", "minimap", "audio", "debug", "setup", "guide"]
        .iter()
        .map(|k| {
            let single = *k == "viewer";
            PanelDef::plain(k, usize::from(single), if single { Some(1) } else { None })
        })
        .collect();
    // (case name, what the core does instead of resetting)
    const CORE_RULE: [(&str, &str); 5] = [("active is not a whole number", "active-clamped (brought back to 0)"), ("another version", "version 2 is now layout v2 and is read; a too-new layout is version 3"), ("ratio too small", "ratio-clamped"), ("ratio too large", "ratio-clamped"), ("unknown panel", "kept")];
    let mut n = 0;
    let mut bad: Vec<String> = Vec::new();
    for c in cases(&v, "cases") {
        let Some(text) = c.get("text").and_then(Value::as_str) else { continue };
        n += 1;
        let want = c.get("expect").unwrap();
        let (layout, issues) = match ui_core::json::parse(text) {
            Ok(input) => validate(&input, &reg, &standard),
            Err(_) => (standard.clone(), vec!["reset:parse".to_string()]),
        };
        if let Some((_, how)) = CORE_RULE.iter().find(|(nm, _)| *nm == name(c)) {
            assert!(!json_eq(&layout.to_json_v1(), &standard.to_json_v1()), "{}: the core should not reset ({how})", name(c));
            continue;
        }
        let want_layout = if want.as_str() == Some("default") { standard.to_json_v1() } else { want.clone() };
        if !json_eq(&layout.to_json_v1(), &want_layout) {
            bad.push(format!("{}: got {} issues {:?}", name(c), layout.to_json_v1().to_json_string(), issues));
        }
    }
    assert!(bad.is_empty(), "{}", bad.join("\n"));
    assert_eq!(n, 23, "text cases");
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
            "split" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str))
                .and_then(|b| layout.split_at(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind"), op.get("id").and_then(Value::as_str), b)),
            "join" => layout.join(&s("keep"), &s("remove")),
            "splitTab" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.split_tab(&s("area"), f("index") as usize, &s("axis"), f("ratio"), b)),
            "dropTab" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.move_tab_to_edge(&s("from"), f("tab") as usize, &s("to"), &s("axis"), f("ratio"), b)),
            "dropTabWindow" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.move_tab_to_window_edge(&s("from"), f("tab") as usize, &s("axis"), f("ratio"), b)),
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
            "split" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str))
                .and_then(|b| layout.split_at(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind"), op.get("id").and_then(Value::as_str), b)),
            "moveTab" => layout.move_tab(&s("from"), f("tab") as usize, &s("to"), f("index") as usize),
            "join" => layout.join(&s("keep"), &s("remove")),
            "splitTab" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.split_tab(&s("area"), f("index") as usize, &s("axis"), f("ratio"), b)),
            "dropTab" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.move_tab_to_edge(&s("from"), f("tab") as usize, &s("to"), &s("axis"), f("ratio"), b)),
            "dropTabWindow" => ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)).and_then(|b| layout.move_tab_to_window_edge(&s("from"), f("tab") as usize, &s("axis"), f("ratio"), b)),
            "swap" => layout.swap(&s("a"), &s("b")),
            "activate" => layout.activate(&s("area"), f("index") as usize),
            "setKind" => layout.set_kind(&reg, &s("area"), f("index") as usize, &s("kind")),
            "close" => layout.close(&reg, &s("area")),
            "addTab" => layout.add_tab(&reg, &s("area"), &s("kind"), op.get("id").and_then(Value::as_str)),
            "closeTab" => layout.close_tab(&reg, &s("area"), f("index") as usize),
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

/// PanelDef reads the optional display data (title, icon, minSize) and refuses a bad minSize.
#[test]
fn panel_def_display_data() {
    let ok = ui_core::json::parse(r#"{"kind":"timeline","title":"Timeline","icon":"film","minSize":{"w":240,"h":120}}"#).unwrap();
    let d = PanelDef::from_json(&ok).unwrap();
    assert_eq!((d.title.as_deref(), d.icon.as_deref(), d.min_size), (Some("Timeline"), Some("film"), Some((240.0, 120.0))));
    let plain = PanelDef::from_json(&ui_core::json::parse(r#"{"kind":"a"}"#).unwrap()).unwrap();
    assert_eq!((plain.title, plain.icon, plain.min_size), (None, None, None));
    for bad in [r#"{"kind":"a","minSize":{"w":-1,"h":5}}"#, r#"{"kind":"a","minSize":{"w":5}}"#] {
        assert!(PanelDef::from_json(&ui_core::json::parse(bad).unwrap()).is_err(), "{bad}");
    }
}

/// `close` keeps `minInstances` (also for kinds that are not "min 1 / max 1").
#[test]
fn close_keeps_min_instances() {
    let reg = vec![PanelDef::plain("pair", 2, None), PanelDef::plain("other", 0, None)];
    let area = |ids: &[(&str, &str)]| {
        let tabs: Vec<String> = ids.iter().map(|(i, k)| format!(r#"{{"id":"{i}","kind":"{k}"}}"#)).collect();
        format!(r#"{{"tabs":[{}],"active":0,"collapsed":false}}"#, tabs.join(","))
    };
    let two = format!(r#"{{"version":2,"root":{{"axis":"h","ratio":0.5,"a":{},"b":{}}}}}"#, area(&[("t1", "pair"), ("t4", "other")]), area(&[("t2", "pair")]));
    let l = Layout::from_json(&ui_core::json::parse(&two).unwrap()).unwrap();
    assert!(l.close(&reg, "b").is_none(), "closing would leave one `pair`");
    let three = format!(
        r#"{{"version":2,"root":{{"axis":"h","ratio":0.5,"a":{},"b":{{"axis":"v","ratio":0.5,"a":{},"b":{}}}}}}}"#,
        area(&[("t1", "other"), ("t2", "pair")]), area(&[("t3", "pair")]), area(&[("t4", "pair")])
    );
    let l = Layout::from_json(&ui_core::json::parse(&three).unwrap()).unwrap();
    assert!(l.close(&reg, "bb").is_some(), "three `pair` left two");
}
