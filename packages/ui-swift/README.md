# ui-swift

[日本語](#日本語) | [English](#english)

## 日本語
ui-core の Swift パッケージ `UiCore`。wasm と同じ呼び出し（`uiLayoutOp` `uiProp` `uiExpr` `uiKeymap` `uiHistory` `uiValidate` `uiMigrate` `uiKinds` `uiVersion`、持ち主つき履歴の `uiHistoryNew` `Push` `Undo` `Redo` `Fail` `RemoveOwner` `State` `Free`、`uiOperatorAvailable` `uiOperatorFinish`）で、JSON の文字列を渡すと JSON の文字列が返る。要求の形は `crates/ui-core-wasm/src/lib.rs` の先頭を参照。

```sh
./build.sh                                      # 静的ライブラリと Swift の束縛を作る（clone 後と Rust を直した後）
swift test --scratch-path ../../target/swift    # vectors/ の全ファイルを通す
```

- 必要なもの: cargo、Xcode（XCTest はコマンドラインツールだけでは動かない。`DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer` で指定できる）、初回は crates.io への接続。
- macOS 13 以降、ビルドした Mac のアーキテクチャのみ。
- 生成物は git に入れないので、アプリは版を固定したこのリポジトリを手元に置き、`./build.sh` のあと **パス指定**で取り込む（git の URL 指定の依存にはまだできない）。
- `crates/ui-core-uniffi` はルートのワークスペース外。ルートの `cargo test --workspace` はオフラインのまま動く。

## English
The `UiCore` Swift package for ui-core. It has the same calls as the wasm build (including the stateful history and operator calls; ids are shared by all threads); each takes a JSON string and returns one. Request shapes are listed at the top of `crates/ui-core-wasm/src/lib.rs`.

Run `./build.sh` (after a clone and after Rust changes), then `swift test --scratch-path ../../target/swift`.

- Needs cargo, Xcode (XCTest is not in the command line tools) and, the first time, crates.io.
- macOS 13+, host architecture only.
- Generated files are not committed: apps check this repository out at a pinned version, run `./build.sh` and depend on it **by path** (a git-URL dependency does not work yet).
- `crates/ui-core-uniffi` is outside the root workspace, so `cargo test --workspace` at the root still works offline.


## Universal xcframework / ユニバーサル版
`UNIVERSAL=1 ./build.sh` builds Apple Silicon + Intel into one `UiCoreFFI.xcframework`. CI (`.github/workflows/ui-swift.yml`) does this on every change, checks both architectures with `lipo -info`, and uploads `UiCoreFFI.xcframework.zip` with its checksum (`swift package compute-checksum`) as an artifact, so an app can pin one file.
`UNIVERSAL=1 ./build.sh` で Apple Silicon と Intel を 1 つの xcframework にまとめます。CI が変更のたびに作り、両方の命令セットを確かめ、zip とチェックサムを成果物に出します（アプリは 1 つのファイルを固定して使えます）。
