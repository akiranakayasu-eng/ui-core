#!/bin/sh
# Builds what Package.swift needs and git does not hold: the Rust static library as an xcframework
# and the generated Swift file. Run it after a clone and after any change to the Rust code.
# Needs cargo, Xcode, and (first time) network access to crates.io. macOS.
# UNIVERSAL=1 (what CI uses): one library holding Apple Silicon and Intel, joined with lipo, so one
# xcframework runs on both kinds of Mac. Without it, only the host architecture is built.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
export MACOSX_DEPLOYMENT_TARGET=13.0
target="$root/target/uniffi"
out="$target/bindings"

cd "$root/crates/ui-core-uniffi"
if [ "${UNIVERSAL:-0}" = 1 ]; then
    rustup target add aarch64-apple-darwin x86_64-apple-darwin
    cargo build --release --locked --target-dir "$target" --target aarch64-apple-darwin
    cargo build --release --locked --target-dir "$target" --target x86_64-apple-darwin
    mkdir -p "$target/universal"
    lipo -create "$target/aarch64-apple-darwin/release/libui_core_uniffi.a" \
        "$target/x86_64-apple-darwin/release/libui_core_uniffi.a" -output "$target/universal/libui_core_uniffi.a"
    lib="$target/universal/libui_core_uniffi.a"
else
    cargo build --release --locked --target-dir "$target"
    lib="$target/release/libui_core_uniffi.a"
fi
lipo -info "$lib"
rm -rf "$out" "$here/UiCoreFFI.xcframework"
cargo run --release --locked --target-dir "$target" --bin uniffi-bindgen -- \
    generate --library "$lib" --language swift --out-dir "$out"

# the module map sits in a folder of its own name so that it cannot collide with another package's
mkdir -p "$out/include/ui_core_uniffiFFI"
cp "$out/ui_core_uniffiFFI.h" "$out/include/ui_core_uniffiFFI/"
cp "$out/ui_core_uniffiFFI.modulemap" "$out/include/ui_core_uniffiFFI/module.modulemap"
xcodebuild -create-xcframework -library "$lib" \
    -headers "$out/include" -output "$here/UiCoreFFI.xcframework"
mkdir -p "$here/Sources/UiCore"
cp "$out/ui_core_uniffi.swift" "$here/Sources/UiCore/UiCore.swift"
