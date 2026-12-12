//! UniFFI entry points: the same calls as ui-core-wasm. Each takes one JSON text and returns one
//! JSON text ({"ok":true,...} or {"ok":false,"error":"..."}); see ui-core-wasm for the request shapes.
//! The dispatch itself lives in ui-core-wasm so that the two bindings cannot drift apart.
use ui_core::json::{parse, Value};
use ui_core_wasm as api;

uniffi::setup_scaffolding!();

type Call = fn(Result<Value, String>) -> Result<Value, String>;

fn run(call: Call, input: &str) -> String {
    call(parse(input))
        .unwrap_or_else(|e| Value::Obj(vec![("ok".into(), Value::Bool(false)), ("error".into(), Value::Str(e))]))
        .to_json_string()
}

#[uniffi::export]
pub fn ui_layout_op(input: String) -> String {
    run(api::layout_op, &input)
}

#[uniffi::export]
pub fn ui_prop(input: String) -> String {
    run(api::prop, &input)
}

#[uniffi::export]
pub fn ui_expr(input: String) -> String {
    run(api::expr, &input)
}

#[uniffi::export]
pub fn ui_keymap(input: String) -> String {
    run(api::keymap, &input)
}

#[uniffi::export]
pub fn ui_history(input: String) -> String {
    run(api::history, &input)
}

#[uniffi::export]
pub fn ui_validate(input: String) -> String {
    run(api::validate_layout, &input)
}

#[uniffi::export]
pub fn ui_migrate(input: String) -> String {
    run(api::migrate_layout, &input)
}

#[uniffi::export]
pub fn ui_kinds(input: String) -> String {
    run(api::kinds, &input)
}

/// Takes no input (the wasm call ignores its input too).
#[uniffi::export]
pub fn ui_version() -> String {
    Value::Obj(vec![
        ("ok".into(), Value::Bool(true)),
        ("version".into(), Value::Str(env!("CARGO_PKG_VERSION").into())),
    ])
    .to_json_string()
}
