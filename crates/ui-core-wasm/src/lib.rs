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
//! - ui_validate   {"input":Layout,"registry":[PanelDef],"standard":Layout,"context"?:{..}} -> {"ok":true,"layout":Layout,"issues":[..]}
//! - ui_migrate    {"input":Layout JSON} -> {"ok":true,"layout":..} or {"ok":false,"error":"too-new"|"unknown-version"}; call it before ui_validate on stored layouts
//! - ui_kinds      {"registry":[PanelDef],"context":{..}} -> {"ok":true,"kinds":[..]} (kinds whose `poll` is true)
//! - ui_history_new/push/undo/redo/fail/remove_owner/state/free: stateful history (one Undo sequence, steps carry `owner`; see docs/spec/operators.md section 3)
//! - ui_operator_available {"registry":[Operator],"context":{..},"menus"?:bool} -> {"ok":true,"ids":[..]}
//! - ui_operator_finish    {"registry":[Operator],"id":str,"result":"finished"|..,"historyId":n,"owner"?:str,"label"?:str} -> {"ok":true,"step":bool,"dropped":[..]}
//! - ui_version    "" -> {"ok":true,"version":"..."}
use ui_core::expr::{Context, Expr};
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex, MutexGuard};
use ui_core::history::{History, Step};
use ui_core::operator::{available, Operator, Outcome};
use ui_core::json::{parse, Value};
use ui_core::keymap::{resolve, Action, Diff, Event};
use ui_core::layout::is_single;
use ui_core::panel::{available_kinds, migrate, validate, validate_ctx, Layout, PanelDef};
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
    let (layout, issues) = match req.get("context") {
        Some(c) => validate_ctx(input, &registry, &standard, &ctx_from(Some(c))),
        None => validate(input, &registry, &standard),
    };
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
        "split" => {
            // optional "side": "after" (default: new area right of / below) or "before" (left of / above)
            let Some(before) = ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)) else {
                return Ok(ok(vec![("layout".into(), Value::Null)]));
            };
            layout.split_at(&reg, need_str(op, "area")?, need_str(op, "axis")?, need_num(op, "ratio")?, need_str(op, "kind")?, op.get("id").and_then(Value::as_str), before)
        }
        "splitTab" => {
            let Some(before) = ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)) else {
                return Ok(ok(vec![("layout".into(), Value::Null)]));
            };
            layout.split_tab(need_str(op, "area")?, need_index(op, "index")?, need_str(op, "axis")?, need_num(op, "ratio")?, before)
        }
        "dropTab" => {
            let Some(before) = ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)) else {
                return Ok(ok(vec![("layout".into(), Value::Null)]));
            };
            layout.move_tab_to_edge(need_str(op, "from")?, need_index(op, "tab")?, need_str(op, "to")?, need_str(op, "axis")?, need_num(op, "ratio")?, before)
        }
        "dropTabWindow" => {
            let Some(before) = ui_core::layout::parse_side(op.get("side").and_then(Value::as_str)) else {
                return Ok(ok(vec![("layout".into(), Value::Null)]));
            };
            layout.move_tab_to_window_edge(need_str(op, "from")?, need_index(op, "tab")?, need_str(op, "axis")?, need_num(op, "ratio")?, before)
        }
        "join" => layout.join(need_str(op, "keep")?, need_str(op, "remove")?),
        "swap" => layout.swap(need_str(op, "a")?, need_str(op, "b")?),
        "moveTab" => layout.move_tab(need_str(op, "from")?, need_index(op, "tab")?, need_str(op, "to")?, need_index(op, "index")?),
        "resize" => layout.resize(need_str(op, "split")?, need_num(op, "ratio")?),
        "setCollapsed" => layout.set_collapsed(need_str(op, "area")?, op.get("collapsed").and_then(Value::as_bool).ok_or("op.collapsed must be true/false")?),
        "setKind" => layout.set_kind(&reg, need_str(op, "area")?, need_index(op, "index")?, need_str(op, "kind")?),
        "activate" => layout.activate(need_str(op, "area")?, need_index(op, "index")?),
        "close" => layout.close(&reg, need_str(op, "area")?),
        "addTab" => layout.add_tab(&reg, need_str(op, "area")?, need_str(op, "kind")?, op.get("id").and_then(Value::as_str)),
        "closeTab" => layout.close_tab(&reg, need_str(op, "area")?, need_index(op, "index")?),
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

// Shared by all threads: native hosts (UniFFI) may call from any thread, and an id must stay valid.
static HISTORIES: LazyLock<Mutex<(u32, HashMap<u32, History>)>> = LazyLock::new(Default::default);

fn histories() -> MutexGuard<'static, (u32, HashMap<u32, History>)> {
    HISTORIES.lock().unwrap_or_else(|e| e.into_inner())
}

fn step_json(s: &Step) -> Value {
    Value::Obj(vec![
        ("label".into(), Value::Str(s.label.clone())),
        ("owner".into(), s.owner.clone().map(Value::Str).unwrap_or(Value::Null)),
    ])
}

fn steps_json(v: &[Step]) -> Value {
    Value::Arr(v.iter().map(step_json).collect())
}

fn hist_id(req: &Value) -> Result<u32, String> {
    Ok(req.get("id").and_then(Value::as_f64).ok_or("id")? as u32)
}

fn with_hist<T>(req: &Value, f: impl FnOnce(&mut History) -> Result<T, String>) -> Result<T, String> {
    let id = hist_id(req)?;
    f(histories().1.get_mut(&id).ok_or("unknown history id")?)
}

fn state_of(h: &History) -> Vec<(String, Value)> {
    vec![
        ("steps".into(), steps_json(h.steps())),
        ("cursor".into(), Value::Num(h.cursor() as f64)),
        ("canUndo".into(), Value::Bool(h.can_undo())),
        ("canRedo".into(), Value::Bool(h.can_redo())),
    ]
}

pub fn history_new(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let cap = req.get("capacity").and_then(Value::as_f64).ok_or("capacity")? as usize;
    let mut all = histories();
    all.0 += 1;
    let id = all.0;
    all.1.insert(id, History::new(cap));
    Ok(ok(vec![("id".into(), Value::Num(id as f64))]))
}

pub fn history_push(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let label = req.get("label").and_then(Value::as_str).ok_or("label")?.to_string();
    let dropped = with_hist(&req, |h| {
        Ok(h.push_owned(
            req.get("owner").and_then(Value::as_str),
            &label,
            req.get("group").and_then(Value::as_str),
            req.get("grouped").and_then(Value::as_bool).unwrap_or(false),
        ))
    })?;
    Ok(ok(vec![("dropped".into(), steps_json(&dropped))]))
}

/// Undo/redo hand back the step: the host asks that step's owner to carry it out, then tells us if it failed.
pub fn history_move(req: Result<Value, String>, undo: bool) -> Result<Value, String> {
    let req = req?;
    with_hist(&req, |h| {
        let step = if undo { h.undo().cloned() } else { h.redo().cloned() };
        let mut o = vec![("step".to_string(), step.as_ref().map(step_json).unwrap_or(Value::Null))];
        o.extend(state_of(h));
        Ok(ok(o))
    })
}

pub fn history_fail(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let dir = req.get("dir").and_then(Value::as_str).ok_or("dir")?.to_string();
    with_hist(&req, |h| {
        match dir.as_str() {
            "undo" => h.fail_undo(),
            "redo" => h.fail_redo(),
            _ => return Err("dir".to_string()),
        };
        Ok(ok(state_of(h)))
    })
}

pub fn history_remove_owner(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let owner = req.get("owner").and_then(Value::as_str).ok_or("owner")?.to_string();
    with_hist(&req, |h| {
        let dropped = h.remove_owner(&owner);
        let mut o = vec![("dropped".to_string(), steps_json(&dropped))];
        o.extend(state_of(h));
        Ok(ok(o))
    })
}

pub fn history_state(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    with_hist(&req, |h| Ok(ok(state_of(h))))
}

pub fn history_free(req: Result<Value, String>) -> Result<Value, String> {
    let id = hist_id(&req?)?;
    histories().1.remove(&id);
    Ok(ok(vec![]))
}

fn operators(req: &Value) -> Result<Vec<Operator>, String> {
    list(req, "registry")?.iter().map(Operator::from_json).collect()
}

pub fn operator_available(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let reg = operators(&req)?;
    let menus = req.get("menus").and_then(Value::as_bool).unwrap_or(false);
    let ids = available(&reg, &ctx_from(req.get("context")), menus);
    Ok(ok(vec![("ids".into(), Value::Arr(ids.into_iter().map(|s| Value::Str(s.into())).collect()))]))
}

pub fn operator_finish(req: Result<Value, String>) -> Result<Value, String> {
    let req = req?;
    let reg = operators(&req)?;
    let id = req.get("id").and_then(Value::as_str).ok_or("id")?;
    let op = reg.iter().find(|o| o.id == id).ok_or("unknown operator")?;
    let outcome = Outcome::parse(req.get("result").and_then(Value::as_str).ok_or("result")?).ok_or("result")?;
    let leaves = op.leaves_step(outcome);
    let mut dropped = Vec::new();
    if leaves {
        let label = req.get("label").and_then(Value::as_str).unwrap_or(id).to_string();
        dropped = with_hist(&req.get("historyId").map(|v| Value::Obj(vec![("id".into(), v.clone())])).ok_or("historyId")?, |h| {
            Ok(h.push_owned(req.get("owner").and_then(Value::as_str), &label, if op.grouped { Some(id) } else { None }, op.grouped))
        })?;
    }
    Ok(ok(vec![("step".into(), Value::Bool(leaves)), ("dropped".into(), steps_json(&dropped))]))
}

macro_rules! entry {
    ($name:ident, $f:expr) => {
        /// # Safety
        /// See `ui_version`.
        #[no_mangle]
        pub unsafe extern "C" fn $name(ptr: *const u8, len: usize) -> *mut u8 {
            respond($f(input(ptr, len)).unwrap_or_else(|e| err(&e)))
        }
    };
}
entry!(ui_history_new, history_new);
entry!(ui_history_push, history_push);
entry!(ui_history_undo, |r| history_move(r, true));
entry!(ui_history_redo, |r| history_move(r, false));
entry!(ui_history_fail, history_fail);
entry!(ui_history_remove_owner, history_remove_owner);
entry!(ui_history_state, history_state);
entry!(ui_history_free, history_free);
entry!(ui_operator_available, operator_available);
entry!(ui_operator_finish, operator_finish);

#[cfg(test)]
mod owner_vector_tests {
    use super::*;

    /// every key of `want` must be in `got` and equal (arrays: same length, element-wise subset)
    fn subset(got: &Value, want: &Value) -> bool {
        match (got, want) {
            (Value::Obj(_), Value::Obj(w)) => w.iter().all(|(k, wv)| got.get(k).is_some_and(|gv| subset(gv, wv))),
            (Value::Arr(g), Value::Arr(w)) => g.len() == w.len() && g.iter().zip(w).all(|(a, b)| subset(a, b)),
            _ => ui_core::json::json_eq(got, want),
        }
    }

    fn with_id(req: &Value, hid: f64) -> Value {
        match req {
            Value::Obj(o) => Value::Obj(o.iter().map(|(k, v)| (k.clone(), if v.as_str() == Some("$h") { Value::Num(hid) } else { v.clone() })).collect()),
            v => v.clone(),
        }
    }

    #[test]
    fn history_owner_vectors() {
        let v = parse(include_str!("../../../vectors/history-owner-vectors.json")).unwrap();
        for c in list(&v, "cases").unwrap() {
            let name = c.get("name").and_then(Value::as_str).unwrap();
            let cap = c.get("capacity").unwrap().clone();
            let made = history_new(Ok(Value::Obj(vec![("capacity".into(), cap)]))).unwrap();
            let hid = made.get("id").and_then(Value::as_f64).unwrap();
            for call in list(c, "calls").unwrap() {
                let f = call.get("fn").and_then(Value::as_str).unwrap();
                let mut req = match with_id(call.get("req").unwrap(), hid) {
                    Value::Obj(o) => o,
                    _ => unreachable!(),
                };
                if f != "operator_finish" {
                    req.push(("id".into(), Value::Num(hid)));
                }
                if let Some(r) = c.get("registry") {
                    req.push(("registry".into(), r.clone()));
                }
                let req = Ok(Value::Obj(req));
                let got = match f {
                    "push" => history_push(req),
                    "undo" => history_move(req, true),
                    "redo" => history_move(req, false),
                    "fail" => history_fail(req),
                    "remove_owner" => history_remove_owner(req),
                    "state" => history_state(req),
                    "operator_finish" => operator_finish(req),
                    other => panic!("{name}: unknown fn {other}"),
                }
                .unwrap_or_else(|e| err(&e));
                assert!(subset(&got, call.get("expect").unwrap()), "{name} / {f}: got {}", got.to_json_string());
            }
        }
        for a in list(&v, "available").unwrap() {
            for k in list(a, "cases").unwrap() {
                let req = Value::Obj(vec![
                    ("registry".into(), a.get("registry").unwrap().clone()),
                    ("context".into(), a.get("context").unwrap().clone()),
                    ("menus".into(), k.get("menus").unwrap().clone()),
                ]);
                let got = operator_available(Ok(req)).unwrap();
                let want = Value::Obj(vec![("ids".into(), k.get("ids").unwrap().clone())]);
                assert!(subset(&got, &want), "{:?}: {}", a.get("name"), got.to_json_string());
            }
        }
    }
}
