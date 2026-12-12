# ui-core UI test app / UI テスト用アプリ

[日本語](#日本語) | [English](#english)

## 日本語
`index.html` をブラウザで開くだけ（ビルド不要）。メニュー・ツールバー・タブ・分割線・つまみ・数字入力・キーなど、すべての UI を押すと、下の **Debug log** に操作（press / operator / key / history / prop / layout）が出る。仕様（`docs/spec`）の操作登録・キーマップの解決・Undo・プロパティ記述・パネル配置を**仕様どおりに JS で写した見本**で、Rust の核そのものではない（wasm 接続は今後）。

## English
Open `index.html` in a browser (no build). Pressing any UI element (menus, toolbar, tabs, dividers, sliders, typed numbers, keys) writes to the **Debug log** below (press / operator / key / history / prop / layout). Layout-tree operations and number parse/format/clamp call the embedded Rust core (WebAssembly, `crates/ui-core-wasm`, built by the CI `wasm` job and embedded as base64); operator registry, keymap resolution and undo are still JS mirrors of the specs in `docs/spec`. 配置の木の操作と数字の parse/format/clamp は、埋め込んだ Rust の核（WebAssembly、`crates/ui-core-wasm`）を呼ぶ。操作登録・キーマップ・Undo は JS の写しのまま。wasm は CI の `wasm` ジョブで作り、base64 で `index.html` に埋めてある。

## 0.4.0: showcase / ショーケース
- The page embeds the real core (wasm 0.4.0). Layout ops, conditions (`ui_expr`), available kinds, property parse/format, history with owners, operator availability/finish and validate/migrate all run in the Rust core. The **Core** tab has a button per feature that logs the core's answer.
- **Properties** edits the selected rectangle (opacity, rotation, name, visible, colour); **Widgets** only shows component samples. The ⋯ menu's "Change panel type" switches an open panel in place (`setKind`).
- `scripts/ui-test-core-coverage.mjs` (CI) fails if a wasm entry is not used by this page; `core-unused.txt` lists the known gaps (the list may only shrink).
- 核 0.4.0 を内蔵。Core タブのボタンが核の機能を 1 つずつ呼びます。Properties は選んだ四角の設定、Widgets は部品の見本だけ。⋯ メニューの「このパネルの種類を変える」で開いたパネルをその場で切り替えます。
