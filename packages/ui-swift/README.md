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


## UiCoreUI (SwiftUI renderer) / SwiftUI の描画部品
[日本語](#日本語-1) | [English](#english-1)

### 日本語
`UiCoreUI` は ui-core の配置を SwiftUI で描く部品（macOS 13 以降）。配置の変更はすべて `UiLayoutStore.apply(op)` を通り、核（`uiLayoutOp`）が規則を決める。Web 版（ui-web）と同じ操作・同じ試験データ。
- `UiLayout`（配置の Codable 型）、`UiPanelRegistry` / `UiPanelDefinition`（アプリが差し込むパネル。`titleJa` / `titleEn`、`minInstances` / `maxInstances`、`actions`＝タブ右の操作ボタン）、`UiLayoutStore`（パネルの Undo/Redo、閉じたタブの開き直し、最大化）、`UiLayoutView`（分割と区切りのドラッグ、タブ行、タブのメニュー、種類の変更、パネル追加、タブのドラッグ移動と縁へのドロップ、ダブルクリックで折りたたみ）、`UiTheme`（トークンと同じ値。アプリは自分の `UiTheme` を渡して見た目を変える）、`UiLang`（既定は英語）。
- 基盤にアプリ名は入れない。アプリはパネルを `UiPanelRegistry` で足す。
- 試験: `swift test`（共通の配置試験データ全件を Swift のモデルと Store で通す、ドロップ位置、Undo、描画の煙試験）。

### English
`UiCoreUI` draws a ui-core layout in SwiftUI (macOS 13+). Every layout change goes through `UiLayoutStore.apply(op)`, so ui-core's `uiLayoutOp` decides the rules: the same operations and vectors as the Web build (ui-web).
- `UiLayout` (Codable layout), `UiPanelRegistry` / `UiPanelDefinition` (the app's panels: `titleJa` / `titleEn`, `minInstances` / `maxInstances`, `actions` = buttons at the right of the tab row), `UiLayoutStore` (panel Undo/Redo, reopen closed tab, maximize), `UiLayoutView` (splits with draggable dividers, tab row, tab menu, change type, add panel, drag a tab to another area or an edge, double-click fold), `UiTheme` (the token values; an app passes its own `UiTheme`), `UiLang` (English by default).
- No app names in the base: apps add panels through `UiPanelRegistry`.
- Tests: `swift test` (every shared layout vector through the Swift model and store, drop zones, Undo, a render smoke test).
