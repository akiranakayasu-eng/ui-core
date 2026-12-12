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
//! - ui_migrate    {"input":Layout JSON} -> {"ok":true,"layout":..} or {"ok":false,"error":"too-new"|"unknown-version"}; call it before ui_validate on stored layouts
//! - ui_kinds      {"registry":[PanelDef],"context":{..}} -> {"ok":true,"kinds":[..]} (kinds whose `poll` is true)
//! - ui_version    "" -> {"ok":true,"version":"..."}
use ui_core::expr::{Context, Expr};
use ui_core::history::History;
use ui_core::json::{parse, Value};
use ui_core::keymap::{resolve, Action, Diff, Event};
use ui_core::layout::is_single;
use ui_core::panel::{available_kinds, migrate, validate, Layout, PanelDef};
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
    let input = req.get("input").ok_or("input")?;
    let (layout, issues) = validate(input, &registry, &standard);
    // Answer in version 1 when the caller speaks version 1 (its input or its standard layout is version 1).
    let v1 = input.get("version").and_then(Value::as_f64) == Some(1.0)
        || req.get("standard").and_then(|l| l.get("version")).and_then(Value::as_f64) == Some(1.0);
    Ok(ok(vec![
        ("layout".into(), if v1 { layout.to_json_v1() } else { layout.to_json() }),
        ("issues".into(), Value::Arr(issues.into_iter().map(Value::Str).collect())),
    ]))
}

fn need_str<'a>(op: &'a Value, k: &str) -> Result<&'a str, String> {
    op.get(k).and_then(Value::as_str).ok_or_else(|| format!("op.{k} must be text"))
}

fn need_num(op: &Value, k: &str) -> Result<f64, String> {
    op.get(k).and_then(Value::as_f64).filter(|n| n.is_finite()).ok_or_else(|| format!("op.{k} must be a number"))
}

fn need_index(op: &Value, k: &str) -> Result<usize, String> {
    let n = need_num(op, k)?;
    if n < 0.0 || n.fract() != 0.0 {
        return Err(format!("op.{k} must be a whole number >= 0"));
    }
    Ok(n as usize)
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
    let got = match need_str(op, "type")? {
        "split" => layout.split(&reg, need_str(op, "area")?, need_str(op, "axis")?, need_num(op, "ratio")?, need_str(op, "kind")?, op.get("id").and_then(Value::as_str)),
        "join" => layout.join(need_str(op, "keep")?, need_str(op, "remove")?),
        "swap" => layout.swap(need_str(op, "a")?, need_str(op, "b")?),
        "moveTab" => layout.move_tab(need_str(op, "from")?, need_index(op, "tab")?, need_str(op, "to")?, need_index(op, "index")?),
        "resize" => layout.resize(need_str(op, "split")?, need_num(op, "ratio")?),
        "setCollapsed" => layout.set_collapsed(need_str(op, "area")?, op.get("collapsed").and_then(Value::as_bool).ok_or("op.collapsed must be true/false")?),
        "activate" => layout.activate(need_str(op, "area")?, need_index(op, "index")?),
        "close" => layout.close(&reg, need_str(op, "area")?),
        "isSingle" => return Ok(ok(vec![("result".into(), Value::Bool(is_single(&reg, need_str(op, "kind")?)))])),
        other => return Err(format!("unknown op {other}")),
    };
    // The answer speaks the version the caller spoke: version 1 in, version 1 out (ids are not kept there).
    let v1 = req.get("layout").and_then(|l| l.get("version")).and_then(Value::as_f64) == Some(1.0);
    Ok(ok(vec![("layout".into(), got.map(|l| if v1 { l.to_json_v1() } else { l.to_json() }).unwrap_or(Value::Null))]))
}

/// Brings a stored layout up to the current version. A newer version is an error ("too-new"): the app keeps the file as it is.
pub fn migrate_layout(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    Ok(ok(vec![("layout".into(), migrate(req.get("input").ok_or("input")?)?)]))
}

/// Kinds that may be offered now (`poll` true), in registry order.
pub fn kinds(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let registry: Vec<PanelDef> = list(&req, "registry")?.iter().map(PanelDef::from_json).collect::<Result<_, _>>()?;
    let k = available_kinds(&registry, &ctx_from(req.get("context")));
    Ok(ok(vec![("kinds".into(), Value::Arr(k.into_iter().map(|s| Value::Str(s.to_string())).collect()))]))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_migrate(ptr: *const u8, len: usize) -> *mut u8 {
    respond(migrate_layout(input(ptr, len)).unwrap_or_else(|e| err(&e)))
}

/// # Safety
/// See `ui_version`.
#[no_mangle]
pub unsafe extern "C" fn ui_kinds(ptr: *const u8, len: usize) -> *mut u8 {
    respond(kinds(input(ptr, len)).unwrap_or_else(|e| err(&e)))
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
