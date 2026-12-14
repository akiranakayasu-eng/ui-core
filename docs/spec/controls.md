# Controls: action, toggle, choice (rule BTN2) / 操作部品の 3 種

[日本語](#日本語) | [English](#english)

## 日本語
Akira さん決定（2026-12-14）。小さな操作部品は 3 種を**見た目で分ける**。素の `<button>` を新しく作らず、`packages/ui-web/controls.js`（Swift は `UiButtonStyle`・`UiToggleStyle`・`UiChoiceButton`）を使う。nodebase の `ActionButton`・`ToggleButton`・`ChoiceButton` と同じ規則。

| 種類 | 見た目 | 動き | `data-kind` |
|---|---|---|---|
| ボタン | 浮いた見た目（周囲より明るい面、枠、下の影） | 押すと 1 回動作 | `action` |
| 切り替え | 切のときは平ら。入のときは強調色の塗りとランプ（●） | 押すたびに入／切（`aria-pressed`） | `toggle` |
| 選択式（3 種以上） | 浮いた見た目、いまの選択と ▾ の札 | **クリック（または Alt+↓）で一覧が開いて選ぶ。クリックだけで値は切り替わらない**。フォーカス中の ↑↓ は順送り | `choice` |

共通: 高さ 24px 以上、ホバー（枠が強調色）、押下（面が変わり 1px 沈む）、無効は薄く、入の文字は面に対して 4.5:1 以上（トークン `--uw-on-accent`、Swift は `UiTheme.onAccent`）。2 種だけの選択は切り替えかラジオにする。
試験（基準表 BTN2）: `scripts/ui-web-controls.mjs`（実 Chromium、明暗）、`packages/ui-web/test-widgets.mjs`（順送り）、Swift `testThemesAndDensity`。Swift の Alt+↓ は macOS 13 の制約で未対応（タップは対応）。

## English
Rule decided by Akira (2026-12-14): the three small controls must be **told apart by look**. Do not write new bare `<button>`s; use `packages/ui-web/controls.js` (Swift: `UiButtonStyle`, `UiToggleStyle`, `UiChoiceButton`). Same rule as nodebase's `ActionButton`, `ToggleButton`, `ChoiceButton`.

| Kind | Look | Behaviour | `data-kind` |
|---|---|---|---|
| Action button | raised (lighter face, outline, bottom shadow) | acts once when pressed | `action` |
| Toggle | flat when off; accent fill and a lit dot (●) when on | flips on/off (`aria-pressed`) | `toggle` |
| Choice (three or more) | raised, shows the current choice and a ▾ tab | **a click (or Alt+↓) opens the list to pick from; a click never switches the value by itself**; ↑/↓ on the focused button step | `choice` |

All: at least 24px tall, hover (accent outline), pressed (face changes, sinks 1px), faded when disabled, on-text at least 4.5:1 against the fill (token `--uw-on-accent`, Swift `UiTheme.onAccent`). A choice of only two is a toggle or radio.
Tests (criterion BTN2): `scripts/ui-web-controls.mjs` (real Chromium, light + dark), `packages/ui-web/test-widgets.mjs` (stepping), Swift `testThemesAndDensity`. Swift's Alt+↓ is not implemented (macOS 13 limit); tap is.
