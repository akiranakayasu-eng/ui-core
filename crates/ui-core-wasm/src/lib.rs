//! Plain C ABI for ui-core: every call takes one JSON text and returns one JSON text.
//! Memory: the host calls `ui_alloc(len)`, writes UTF-8 bytes there, calls a function with
//! (ptr, len); the function returns a pointer to `[u32 length LE][UTF-8 bytes]`; the host reads it
//! and calls `ui_free(ptr, len + 4)` and `ui_free(input_ptr, input_len)`.
//!
//! Calls (all return {"ok":true,...} or {"ok":false,"error":"..."}):
//! - ui_layout_op  {"layout":Layout,"registry":[PanelDef],"op":{"type":"split"|"join"|...,...}} -> {"ok":true,"layout":Layout|null}
//! - ui_prop       {"desc":Descriptor,"op":"parse"|"format"|"clamp"|"reset","input":..} -> {"ok":true,"result":..}
//! - ui_expr       {"expr":Expr,"context":{..}} -> {"ok":true,"result":bool}
//! - ui_keymap     {"registry":[Action],"diff"?:Diff,"surfaces":[..],"context":{..},"event":Event} -> {"ok":true,"action":str|null,"conflict":[..]}
//! - ui_history    {"capacity":n,"ops":[{"op":"push"|"undo"|"redo"|"clear",..}]} -> {"ok":true,"steps":[..],"cursor":n}  (stateless replay; the app keeps the ops)
//! - ui_validate   {"input":Layout,"registry":[PanelDef],"standard":Layout} -> {"ok":true,"layout":Layout,"issues":[..]}
//! - ui_version    "" -> {"ok":true,"version":"..."}
use ui_core::expr::{Context, Expr};
use ui_core::history::History;
use ui_core::json::{parse, Value};
use ui_core::keymap::{resolve, Action, Diff, Event};
use ui_core::layout::is_single;
use ui_core::panel::{validate, Layout, PanelDef};
use ui_core::property::Descriptor;

#[no_mangle]
pub extern "C" fn ui_alloc(len: usize) -> *mut u8 {
    let mut v = vec![0u8; len];
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

/// # Safety
/// `ptr`/`len` must come from `ui_alloc` (or from a returned result: length + 4).
#[no_mangle]
pub unsafe extern "C" fn ui_free(ptr: *mut u8, len: usize) {
    if !ptr.is_null() {
        drop(Vec::from_raw_parts(ptr, len, len));
    }
}

fn respond(v: Value) -> *mut u8 {
    let text = v.to_json_string();
    let mut out = (text.len() as u32).to_le_bytes().to_vec();
    out.extend_from_slice(text.as_bytes());
    let p = out.as_mut_ptr();
    std::mem::forget(out);
    p
}

fn err(msg: &str) -> Value {
    Value::Obj(vec![("ok".into(), Value::Bool(false)), ("error".into(), Value::Str(msg.into()))])
}

fn ok(extra: Vec<(String, Value)>) -> Value {
    let mut o = vec![("ok".to_string(), Value::Bool(true))];
    o.extend(extra);
    Value::Obj(o)
}

unsafe fn input(ptr: *const u8, len: usize) -> Result<Value, String> {
    let bytes = std::slice::from_raw_parts(ptr, len);
    parse(std::str::from_utf8(bytes).map_err(|e| e.to_string())?)
}

/// # Safety
/// `ptr`/`len` must describe bytes written by the host into a `ui_alloc` block.
#[no_mangle]
pub unsafe extern "C" fn ui_version(_ptr: *const u8, _len: usize) -> *mut u8 {
    respond(ok(vec![("version".into(), Value::Str(env!("CARGO_PKG_VERSION").into()))]))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_layout_op(ptr: *const u8, len: usize) -> *mut u8 {
    respond(layout_op(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_prop(ptr: *const u8, len: usize) -> *mut u8 {
    respond(prop(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_expr(ptr: *const u8, len: usize) -> *mut u8 {
    respond(expr(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_keymap(ptr: *const u8, len: usize) -> *mut u8 {
    respond(keymap(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_history(ptr: *const u8, len: usize) -> *mut u8 {
    respond(history(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_validate(ptr: *const u8, len: usize) -> *mut u8 {
    respond(validate_layout(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

fn ctx_from(v: Option<&Value>) -> Context {
    match v {
        Some(Value::Obj(o)) => o.iter().cloned().collect(),
        _ => Context::new(),
    }
}

fn list<'a>(v: &'a Value, key: &str) -> Result<&'a [Value], String> {
    v.get(key).and_then(Value::as_array).ok_or_else(|| key.to_string())
}

pub fn expr(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let e = Expr::from_json(req.get("expr"))?;
    Ok(ok(vec![("result".into(), Value::Bool(e.eval(&ctx_from(req.get("context")))))]))
}

pub fn keymap(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let registry: Vec<Action> = list(&req, "registry")?.iter().map(Action::from_json).collect::<Result<_, _>>()?;
    let diff = match req.get("diff") {
        Some(d) => Diff::from_json(d)?,
        None => Diff::default(),
    };
    let surfaces: Vec<String> = list(&req, "surfaces")?.iter().filter_map(|s| s.as_str().map(str::to_string)).collect();
    let event = Event::from_json(req.get("event").ok_or("event")?)?;
    let r = resolve(&registry, &diff, &surfaces, &ctx_from(req.get("context")), &event);
    Ok(ok(vec![
        ("action".into(), r.action.map(Value::Str).unwrap_or(Value::Null)),
        ("conflict".into(), Value::Arr(r.conflict.into_iter().map(Value::Str).collect())),
    ]))
}

pub fn history(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let mut h = History::new(req.get("capacity").and_then(Value::as_f64).ok_or("capacity")? as usize);
    for op in list(&req, "ops")? {
        match op.get("op").and_then(Value::as_str).ok_or("op.op")? {
            "push" => h.push(
                op.get("label").and_then(Value::as_str).ok_or("label")?,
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
            other => return Err(format!("unknown op {other}")),
        }
    }
    Ok(ok(vec![
        ("steps".into(), Value::Arr(h.steps().iter().map(|s| Value::Str(s.label.clone())).collect())),
        ("cursor".into(), Value::Num(h.cursor() as f64)),
    ]))
}

pub fn validate_layout(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let registry: Vec<PanelDef> = list(&req, "registry")?.iter().map(PanelDef::from_json).collect::<Result<_, _>>()?;
    let standard = Layout::from_json(req.get("standard").ok_or("standard")?)?;
    let (layout, issues) = validate(req.get("input").ok_or("input")?, &registry, &standard);
    Ok(ok(vec![
        ("layout".into(), layout.to_json()),
        ("issues".into(), Value::Arr(issues.into_iter().map(Value::Str).collect())),
    ]))
}

pub fn layout_op(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let layout = Layout::from_json(req.get("layout").ok_or("layout")?)?;
    let reg: Vec<PanelDef> = req
        .get("registry")
        .and_then(Value::as_array)
        .ok_or("registry")?
        .iter()
        .map(PanelDef::from_json)
        .collect::<Result<_, _>>()?;
    let op = req.get("op").ok_or("op")?;
    let s = |k: &str| op.get(k).and_then(Value::as_str).unwrap_or("").to_string();
    let f = |k: &str| op.get(k).and_then(Value::as_f64).unwrap_or(0.0);
    let got = match op.get("type").and_then(Value::as_str).ok_or("op.type")? {
        "split" => layout.split(&reg, &s("area"), &s("axis"), f("ratio"), &s("kind")),
        "join" => layout.join(&s("keep"), &s("remove")),
        "swap" => layout.swap(&s("a"), &s("b")),
        "moveTab" => layout.move_tab(&s("from"), f("tab") as usize, &s("to"), f("index") as usize),
        "resize" => layout.resize(&s("split"), f("ratio")),
        "setCollapsed" => layout.set_collapsed(&s("area"), op.get("collapsed").and_then(Value::as_bool).unwrap_or(false)),
        "close" => layout.close(&reg, &s("area")),
        "isSingle" => return Ok(ok(vec![("result".into(), Value::Bool(is_single(&reg, &s("kind"))))])),
        other => return Err(format!("unknown op {other}")),
    };
    Ok(ok(vec![("layout".into(), got.map(|l| l.to_json()).unwrap_or(Value::Null))]))
}

pub fn prop(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let d = Descriptor::from_json(req.get("desc").ok_or("desc")?)?;
    let input = req.get("input").cloned().unwrap_or(Value::Null);
    let result = match req.get("op").and_then(Value::as_str).ok_or("op")? {
        "parse" => d.parse(input.as_str().ok_or("input must be text")?)?,
        "format" => Value::Str(d.format(&input)),
        "clamp" => d.clamp(&input),
        "reset" => d.reset(),
        other => return Err(format!("unknown op {other}")),
    };
    Ok(ok(vec![("result".into(), result)]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn split_and_prop_round_trip() {
        let req = parse(r#"{"layout":{"version":1,"root":{"tabs":["preview"],"active":0,"collapsed":false}},
          "registry":[{"kind":"preview","minInstances":1,"maxInstances":1},{"kind":"debug"}],
          "op":{"type":"split","area":"","axis":"v","ratio":0.7,"kind":"debug"}}"#);
        let r = layout_op(req).unwrap().to_json_string();
        assert!(r.contains(r#""ok":true"#) && r.contains(r#""axis":"v""#) && r.contains("debug"), "{r}");
        let req = parse(r#"{"desc":{"name":"opacity","type":"number","default":1,"min":0,"max":1,"unit":"%","scale":100},"op":"parse","input":"50%"}"#);
        assert_eq!(prop(req).unwrap().to_json_string(), r#"{"ok":true,"result":0.5}"#);
    }
}
