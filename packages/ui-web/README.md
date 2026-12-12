# ui-web

[日本語](#日本語) | [English](#english)

## 日本語
ui-core の配置をブラウザに描く基準の部品（素の ES モジュール、依存なし、アプリ名なし）。`core.js` は wasm の薄い包み、`render.js` は DOM の描画（分割線のドラッグ、タブ、種類の追加、閉じる）。パネルの中身は `panels: Map(kind → {title, mount(container, ctx) → dispose})` でホストが差し込む（nodebase の `PanelDef` を橋で写す方法は docs/spec/embedding.md）。ホストは `root` に `display:flex` と高さ（例: `height:100vh`）を与える（与えないと潰れる）。試験: `node packages/ui-web/test.mjs <ui_core_wasm.wasm>`。

## English
The reference browser renderer for ui-core layouts (plain ES modules, no dependencies, no app names). `core.js` wraps the wasm; `render.js` draws the DOM (divider drag, tabs, add kind, close). Panel contents are plugged in by the host as `panels: Map(kind → {title, mount(container, ctx) → dispose})` (see docs/spec/embedding.md for mapping nodebase `PanelDef`s). The host must give `root` `display:flex` and a height (e.g. `height:100vh`), or it collapses. Test: `node packages/ui-web/test.mjs <ui_core_wasm.wasm>`.
