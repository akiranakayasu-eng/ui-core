#!/bin/sh
# Builds what Package.swift needs and git does not hold: the Rust static library as an xcframework
# and the generated Swift file. Run it after a clone and after any change to the Rust code.
# Needs cargo, Xcode, and (first time) network access to crates.io. macOS, host architecture only.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
export MACOSX_DEPLOYMENT_TARGET=13.0
target="$root/target/uniffi"
out="$target/bindings"

cd "$root/crates/ui-core-uniffi"
cargo build --release --locked --target-dir "$target"
rm -rf "$out" "$here/UiCoreFFI.xcframework"
cargo run --release --locked --target-dir "$target" --bin uniffi-bindgen -- \
    generate --library "$target/release/libui_core_uniffi.a" --language swift --out-dir "$out"

# the module map sits in a folder of its own name so that it cannot collide with another package's
mkdir -p "$out/include/ui_core_uniffiFFI"
cp "$out/ui_core_uniffiFFI.h" "$out/include/ui_core_uniffiFFI/"
cp "$out/ui_core_uniffiFFI.modulemap" "$out/include/ui_core_uniffiFFI/module.modulemap"
xcodebuild -create-xcframework -library "$target/release/libui_core_uniffi.a" \
    -headers "$out/include" -output "$here/UiCoreFFI.xcframework"
mkdir -p "$here/Sources/UiCore"
cp "$out/ui_core_uniffi.swift" "$here/Sources/UiCore/UiCore.swift"
