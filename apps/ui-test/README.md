# ui-core UI test app / UI テスト用アプリ

[日本語](#日本語) | [English](#english)

## 日本語
`index.html` をブラウザで開くだけ（ビルド不要）。メニュー・ツールバー・タブ・分割線・つまみ・数字入力・キーなど、すべての UI を押すと、下の **Debug log** に操作（press / operator / key / history / prop / layout）が出る。仕様（`docs/spec`）の操作登録・キーマップの解決・Undo・プロパティ記述・パネル配置を**仕様どおりに JS で写した見本**で、Rust の核そのものではない（wasm 接続は今後）。

## English
Open `index.html` in a browser (no build). Pressing any UI element (menus, toolbar, tabs, dividers, sliders, typed numbers, keys) writes to the **Debug log** below (press / operator / key / history / prop / layout). It is a JS mock that follows the specs in `docs/spec` (operators, keymap resolution, undo, property descriptors, panel layout); it is not the Rust core itself (wasm hookup comes later).
