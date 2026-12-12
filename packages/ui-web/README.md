# ui-web

[日本語](#日本語) | [English](#english)

## 日本語
ui-core の配置をブラウザに描く基準の部品（素の ES モジュール、依存なし、アプリ名なし）。`core.js` は wasm の薄い包み、`render.js` は DOM を描画する。パネルの中身は `panels: Map(kind → {title, mount(container, ctx) → dispose})` でホストが差し込む（nodebase の `PanelDef` を橋で写す方法は docs/spec/embedding.md）。ホストは `root` に `display:flex` と高さ（例: `height:100vh`）を与え、`ui-web.css` を読み込む。CSS は明暗の設定に対応し、ホストは `--uw-surface`、`--uw-accent` などの CSS 変数で配色を調整できる。

- 見た目は設計値 `--uw-*`（色・角丸・余白・文字・分割線の太さ）に集約してある。明暗は OS の設定に従い、祖先要素に `data-uw-theme="dark"` か `"light"` を付けると固定できる。パネルは `icon`（1 文字か絵文字）を渡せる。見出し左の種類ボタン（アイコンと ▾）でパネルの種類をその場で切り替える。
- タブは左右の矢印キーで切り替える。タブを別のタブの左右にドロップするとその位置へ移動し、タブ列の余白にドロップすると末尾に移動する。
- 「⋯」と見出しのメニューから右・左・下・上に新しいパネルを足し、複数タブの領域ではタブ 1 つを分けて出す（`Join` の逆）。以前の `Split` メニューは右または下に新しいパネルを開く。`Join` は同じ分割直下の隣の領域を結合し、`Swap` は選択した領域と入れ替える。`Collapse` は領域の本体を隠し、`×` は領域を閉じる。
- 試験は `node packages/ui-web/test-render.mjs` と `node packages/ui-web/test.mjs <ui_core_wasm.wasm>` で実行できる。

## English
The reference browser renderer for ui-core layouts (plain ES modules, no dependencies, no app names). `core.js` wraps the wasm and `render.js` draws the DOM. Panel contents are plugged in by the host as `panels: Map(kind → {title, mount(container, ctx) → dispose})` (see docs/spec/embedding.md for mapping nodebase `PanelDef`s). Give `root` `display:flex` and a height (e.g. `height:100vh`) and load `ui-web.css`. The stylesheet follows the light or dark preference and exposes CSS variables such as `--uw-surface` and `--uw-accent` for host themes.

- The look is collected in design tokens `--uw-*` (colours, radius, spacing, type, divider width). Light/dark follows the OS; put `data-uw-theme="dark"` or `"light"` on any ancestor to force one. Panels may pass an `icon` (one character or emoji). The panel-type button at the left of the header (icon and ▾) switches the kind in place.
- Use Left and Right to switch tabs. Drop a tab on either half of another tab to insert it on that side, or drop it in the empty space on a tab strip to append it.
- The ⋯ and header menus add a new panel to the right, left, below or above, and an area with several tabs can move one tab out (the reverse of `Join`). Earlier: use `Split` to open a new panel to the right or below. `Join` combines sibling areas under the same split, and `Swap` exchanges the area with the selected one. `Collapse` hides the panel body, and `×` closes the area.
- Run `node packages/ui-web/test-render.mjs` and `node packages/ui-web/test.mjs <ui_core_wasm.wasm>` to test the package.
