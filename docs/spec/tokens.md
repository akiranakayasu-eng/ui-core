# デザイントークン / Design tokens (ui-web 0.11.0)

[日本語](#日本語) | [English](#english)

## 日本語
見た目の持ち主は ui-core の `--uw-*` 1 か所。アプリは `--uw-*` を上書きして見た目を変える（基盤にアプリ名・アプリ固有の値は入れない）。使う側（nodebase など）は、色・間隔・文字・角丸・動きを直書きせず、次の段階を使う。
- 間隔 `--uw-space-1..5` = 4・8・12・16・24px。文字 `--uw-font-1..5` = 11・12・13・15・18px、行の高さ `--uw-line`、`--uw-line-tight`。
- 角丸 `--uw-radius-sm` / `--uw-radius` / `--uw-radius-lg`。影 `--uw-shadow-soft` / `--uw-shadow` / `--uw-shadow-deep`。枠 `--uw-border-w` / `--uw-border-w-strong` / `--uw-focus-w`。
- 動き `--uw-dur-fast` 100ms / `--uw-dur` 150ms / `--uw-dur-slow` 250ms（`prefers-reduced-motion` で 0ms）。
- 状態色 `--uw-state-hover|pressed|focus|selected|selected-text|error|error-bg`、`--uw-state-disabled-opacity`。
- 色の基本 `--uw-bg|surface|toolbar|field|border|border-strong|border-control (control outline 3:1 / 操作部品の枠 3:1)|text|text-dim|accent|accent-soft|active-text|focus|close`。
- テーマ: 既定は OS に従う。`data-uw-theme="light|dark|contrast|contrast-light"` で固定。`prefers-contrast: more` でテーマ未指定なら高コントラスト。
- 密度: `data-uw-density="compact|roomy"`（既定は標準）。見出しの高さ・余白・文字が変わる。
- 試験: `scripts/ui-web-tokens.mjs`（文字 4.5:1、焦点 3:1、高コントラストの枠 7:1、密度で切れなし、reduced-motion で動き 0）。

## English
ui-core's `--uw-*` is the single owner of the look. Apps override `--uw-*` to restyle (no app names or app-specific values in the base). Consumers (nodebase etc.) use these steps instead of literal colours, sizes or durations.
- Spacing `--uw-space-1..5` = 4/8/12/16/24px. Type `--uw-font-1..5` = 11/12/13/15/18px, `--uw-line`, `--uw-line-tight`.
- Radius `--uw-radius-sm` / `--uw-radius` / `--uw-radius-lg`. Elevation `--uw-shadow-soft` / `--uw-shadow` / `--uw-shadow-deep`. Borders `--uw-border-w` / `--uw-border-w-strong` / `--uw-focus-w`.
- Motion `--uw-dur-fast` 100ms / `--uw-dur` 150ms / `--uw-dur-slow` 250ms (0ms under `prefers-reduced-motion`).
- State colours `--uw-state-hover|pressed|focus|selected|selected-text|error|error-bg`, `--uw-state-disabled-opacity`.
- Base colours `--uw-bg|surface|toolbar|field|border|border-strong|border-control (control outline 3:1 / 操作部品の枠 3:1)|text|text-dim|accent|accent-soft|active-text|focus|close`.
- Themes: follows the OS; force with `data-uw-theme="light|dark|contrast|contrast-light"`. `prefers-contrast: more` with no forced theme uses the high-contrast set.
- Density: `data-uw-density="compact|roomy"` (default standard) changes header height, padding and type.
- Test: `scripts/ui-web-tokens.mjs` (text 4.5:1, focus 3:1, contrast-theme borders 7:1, no clipping across densities, motion 0 under reduced motion).
