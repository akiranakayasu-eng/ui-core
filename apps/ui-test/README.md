# ui-core UI test app / UI テスト用アプリ

[日本語](#日本語) | [English](#english)

## 日本語
`index.html` をブラウザで開くだけ（ビルド不要）。メニュー・ツールバー・タブ・分割線・つまみ・数字入力・キーなど、すべての UI を押すと、下の **Debug log** に操作（press / operator / key / history / prop / layout）が出る。仕様（`docs/spec`）の操作登録・キーマップの解決・Undo・プロパティ記述・パネル配置を**仕様どおりに JS で写した見本**で、Rust の核そのものではない（wasm 接続は今後）。

## English
Open `index.html` in a browser (no build). Pressing any UI element (menus, toolbar, tabs, dividers, sliders, typed numbers, keys) writes to the **Debug log** below (press / operator / key / history / prop / layout). Layout-tree operations and number parse/format/clamp call the embedded Rust core (WebAssembly, `crates/ui-core-wasm`, built by the CI `wasm` job and embedded as base64); operator registry, keymap resolution and undo are still JS mirrors of the specs in `docs/spec`. 配置の木の操作と数字の parse/format/clamp は、埋め込んだ Rust の核（WebAssembly、`crates/ui-core-wasm`）を呼ぶ。操作登録・キーマップ・Undo は JS の写しのまま。wasm は CI の `wasm` ジョブで作り、base64 で `index.html` に埋めてある。
