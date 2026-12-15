# Controls: action, toggle, choice (rule BTN2) / 操作部品の 3 種

[日本語](#日本語) | [English](#english)

## 日本語
Akira さん決定（2026-12-14、2026-12-15 に「枠なし B 案」へ改訂）。小さな操作部品は 3 種を**見た目で分ける**。素の `<button>` を新しく作らず、`packages/ui-web/controls.js`（Swift は `UiButtonStyle`・`UiToggleStyle`・`UiChoiceButton`）を使う。nodebase の `ActionButton`・`ToggleButton`・`ChoiceButton` と同じ規則。

### 枠の規則（0.15.0、F01〜F08）
- F01: 操作部品（アイコン・文字・タブ・リスト行）は既定で**枠なし・面なし**。ただし透明の 1px 枠を確保し、ホバーや選択で大きさ・位置が動かない。
- F02: 「押せる所」の手がかり 4 つ: (a) 文字色の階層（操作できる＝本文色、ラベル・説明＝`--uw-text-dim`、無効＝40% 透明）(b) ホバーで面（`--uw-control-hover`）(c) キーボード焦点は 2px のリング (d) 選択式の ▾、メニューの ⋯ など、種類を示す記号を常に出す。
- F03: 切り替え: OFF＝枠なし（文字・点は薄く）、ON＝強調の面＋点。
- F04: 選択式（3 種以上）: 枠なしの文字＋▾。**クリック（または Alt+↓）で一覧が開いて選ぶ。クリックだけで値は切り替わらない**（Akira さん 2026-12-14。仕様 v0 の「クリックで次へ」より後の決定が優先）。フォーカス中の ↑↓ は順送り。
- F05: 主操作は 1 画面に 1 つだけ強調の面。危険な操作は赤の面で 1 画面に 1 つまで（使う側の規則）。
- F06: リスト・ツリー・タブは枠なし。選択は面（1 色）、ホバーは控えめな面。
- F07: 当たり判定は 24px 以上（見た目が 15〜22px でも広げる）。隣り合う当たり判定は重ねない。
- F08: 状態で文字や幅が変わる部品は幅固定、時間表示は等幅数字、ツールバーは段が増減しない（使う側の規則）。

| 種類 | 休んでいるとき | 動き | `data-kind` |
|---|---|---|---|
| ボタン | 枠なし・面なし（文字は本文色）、ホバーで面 | 押すと 1 回動作 | `action` |
| 切り替え | 枠なし・面なし（文字・点は薄く）、ON で強調色の面と点 | 押すたびに入／切（`aria-pressed`） | `toggle` |
| 選択式（3 種以上） | 枠なし、いまの選択と ▾ | クリック／Alt+↓ で一覧、一覧から選ぶ | `choice` |

共通: 高さ 24px 以上、無効は 40% の透明、入の文字は面に対して 4.5:1 以上（`--uw-on-accent`、Swift は `UiTheme.onAccent`）。2 種だけの選択は切り替えかラジオにする。
アイコン: `packages/ui-web/icons.js` の自作セット（15px・線 1px・丸端・丸角・`currentColor`。外部のアイコンは複製しない）。値の一覧は `tokens.md` の 0.15.0。
試験: `scripts/ui-web-controls.mjs`（枠なし・ホバーで面・位置不変・焦点リング・24px・ON の 4.5:1・一覧、実 Chromium・明暗）、`scripts/ui-web-rerun.mjs`（値・面・アイコン仕様）、`packages/ui-web/test-widgets.mjs`、Swift `testThemesAndDensity`。Swift の Alt+↓ は macOS 13 の制約で未対応（タップは対応）。

## English
Rule decided by Akira (2026-12-14; revised 2026-12-15 to the frameless policy B). The three small controls must be **told apart by look**. Do not write new bare `<button>`s; use `packages/ui-web/controls.js` (Swift: `UiButtonStyle`, `UiToggleStyle`, `UiChoiceButton`). Same rule as nodebase's `ActionButton`, `ToggleButton`, `ChoiceButton`.

### Frame rules (0.15.0, F01–F08)
- F01: interactive parts (icons, text, tabs, list rows) are **frameless and fill-less** at rest, but keep a transparent 1px border so hover or selection never moves or resizes anything.
- F02: four affordances: (a) a text-colour hierarchy (actionable = body colour, labels = `--uw-text-dim`, disabled = 40%), (b) a hover fill (`--uw-control-hover`), (c) a 2px keyboard focus ring, (d) always-visible type glyphs (▾ on a choice, ⋯ for menus).
- F03: toggle: OFF frameless (text and dot dim); ON accent fill + dot.
- F04: choice (three or more): frameless text + ▾; **a click (or Alt+↓) opens the list to pick from; a click never switches the value by itself** (Akira 2026-12-14; this later decision wins over "click = next" in spec v0). ↑/↓ on the focused button step.
- F05: one accent-filled primary action per screen; one red danger action at most (a rule for the consumer).
- F06: lists, trees and tabs are frameless; selection = one fill colour; hover = a subtle fill.
- F07: hit target at least 24px (widen it even when the visual is 15–22px); adjacent targets must not overlap.
- F08: parts whose text changes with state have a fixed width, time readouts use tabular digits, a toolbar never gains or loses a row (a rule for the consumer).

| Kind | At rest | Behaviour | `data-kind` |
|---|---|---|---|
| Action button | frameless, fill-less (body-colour text), fill on hover | acts once when pressed | `action` |
| Toggle | frameless, fill-less (dim text and dot); ON = accent fill + dot | flips on/off (`aria-pressed`) | `toggle` |
| Choice (three or more) | frameless, shows the current choice and ▾ | click / Alt+↓ opens the list; pick from it | `choice` |

All: at least 24px tall, disabled at 40% opacity, on-text at least 4.5:1 against the fill (`--uw-on-accent`, Swift `UiTheme.onAccent`). A choice of only two is a toggle or radio.
Icons: the self-drawn set in `packages/ui-web/icons.js` (15px, 1px line, round caps and joins, `currentColor`; no third-party icon files copied). Values: `tokens.md`, 0.15.0.
Tests: `scripts/ui-web-controls.mjs` (frameless, hover fill, no movement, focus ring, 24px, ON 4.5:1, list; real Chromium, light + dark), `scripts/ui-web-rerun.mjs` (values, surfaces, icon spec), `packages/ui-web/test-widgets.mjs`, Swift `testThemesAndDensity`. Swift's Alt+↓ is not implemented (macOS 13 limit); tap is.
