# Conformance vectors / 共通の試験データ

[日本語](#日本語) | [English](#english)

## 日本語
どの実装（Rust の核、移行期の Swift・TypeScript の実装）も、同じ JSON を読んで同じ結果になること。画面を使わない。`schema` は版。値は JSON のまま比べる（数値は 1e-9 までの誤差を許す）。

| ファイル | 試すもの | 入力 → 期待 |
|---|---|---|
| `expr-vectors.json` | 条件式（keymap.md 3 節） | `expr` と `context` → 真偽 |
| `keymap-vectors.json` | キーの解決（keymap.md 6 節） | `registry`（操作・割り当て・階層・`when`）に、`event`（`editable` は入力欄にいる）、`context`、`surfaces`（狭い順）、任意の `diff` → `{action, conflict}`。`conflict` は操作 id を登録順に並べる |
| `history-vectors.json` | Undo の履歴（operators.md 3 節） | `capacity` と `ops`（`push`／`undo`／`redo`／`clear`）を順に → `steps`（ラベルの並び）と `cursor` |
| `property-vectors.json` | プロパティ（properties.md 2 節） | `descriptors` の名前を `desc` で指し、`op`（`parse`／`format`／`clamp`／`reset`）と `input` → `expect` |
| `panel-vectors.json` | パネルの検証（panels.md 2 節） | `registry` と `standard`、`input`（配置）と `context` → 直した `layout` と `issues`（理由の語） |

配置の木の操作（split／join など）の試験データ `layout-vectors.json` は SyncPlayer の `docs/design/layout-vectors.json` の写し（`op` の 36 件を Rust が通す）。`text` の読み込み 23 件は、核の `validate`（`ratio` は丸める・未登録の種類は残す・`active` は 0 以上に戻す・版 2 は配置 v2 として読む）で流す。元の期待（既定の配置に戻す）と核の規則が違う 5 件（ratio ×2、unknown panel、another version、active が整数でない）は試験の中の表（`CORE_RULE`）に、核の答えを書いてある。厳しい読み込みは作らない（規則を 2 つにしない）。`issues` の語は `ratio-clamped`、`active-clamped`、`reset:<理由>`。

`layout-geometry-vectors.json`（領域と境目の矩形。窓を隙間なく埋め、境目は分割の比率の位置に中心を置く。Swift の `UiLayout.frames` が通す）は、利用側アプリの同じ規則の試験データの写しで、種類名だけ中立の名前に替えてある（出典はアプリ側のリポジトリの docs/design）。

## English
Every implementation (the Rust core, and any interim Swift/TypeScript port) must read the same JSON and produce the same results, with no screen involved. `schema` is the version; values compare as JSON (numbers within 1e-9).

Files: `expr-vectors.json` (expression → boolean), `keymap-vectors.json` (`registry`, `event` with `editable`, `context`, `surfaces` narrowest first, optional `diff` → `{action, conflict}` with conflict ids in registry order), `history-vectors.json` (`capacity`, `ops` → `steps` and `cursor`), `property-vectors.json` (`desc` names a descriptor; `op` is `parse`/`format`/`clamp`/`reset`), `panel-vectors.json` (`registry`, `standard`, `input` layout and `context` → repaired `layout` and `issues`).

Layout-tree operation vectors (split/join, ...) are `layout-vectors.json`, a copy of SyncPlayer's `docs/design/layout-vectors.json` (the 36 `op` cases run in Rust). The 23 `text` loading cases run through the core's `validate` (ratio clamped, unregistered kinds kept, `active` brought back, version 2 read as layout v2). Five cases where the original expectation (reset to default) differs from the core's rule (two out-of-range ratios, unknown panel, another version, non-integer active) are listed in the test table `CORE_RULE` with the core's answer. No strict loader is built (one rule only). Issue words: `ratio-clamped`, `active-clamped`, `reset:<reason>`.

`layout-geometry-vectors.json` (area and divider rectangles; they fill the window with no gap and each divider is centred on its split's ratio; run by Swift's `UiLayout.frames`) is a copy of a consuming app's test data for the same rule, with kind names replaced by neutral ones (the source is that app's `docs/design`).
