# Operators and undo / 操作の登録と Undo

[日本語](#日本語) | [English](#english)

## 日本語

UI のすべての操作（メニュー、ボタン、キー、自動試験）は、登録された**操作（Operator）**を呼ぶ。キーマップ・メニュー・Undo・試験が 1 つの登録表から揃うようにするため。（設計の考え方は Blender の Operator、キーの扱いは ArtCraft の ActionDef を参考にした。コードは取り込まない。）

### 1. 登録の形
```json
{
  "id": "layout.area.split",
  "label": "Split area",
  "group": "Layout",
  "flags": { "undo": true, "internal": false, "blocking": false, "grouped": false },
  "poll": { "not": "encoding" },
  "args": [ { "name": "axis", "type": "enum", "items": ["h", "v"], "default": "h" } ]
}
```
- `id`: `<名前空間>.<対象>.<動詞>`（小文字、ドット区切り）。全体で一意。
- `flags.undo`: 成功したら Undo の 1 段を積む。`grouped`: 直前の同じ `id` の段とまとめる（つまみのドラッグなど）。`internal`: メニューやキーに出さない。`blocking`: 実行中は他の操作を受けない。
- `poll`: 今この操作ができるかを、**条件式**（keymap.md の 3 節）で書く。文脈（context）のフラグだけを見る。
- `args`: プロパティ記述（properties.md）の並び。

### 2. 実行の段階
`poll` → `invoke`（引数が足りなければ対話で集める。ドラッグなどは `modal` に入る）→ `exec`（実行）。結果は次のどれか:
`finished`（成功。`undo` なら履歴に積む）／`cancelled`（何も変えない）／`running_modal`（対話中）／`pass_through`（受け取らず、次の候補へ）。
`poll` が偽の操作は呼べない（呼ぶと `cancelled`、状態は変わらない）。

### 3. Undo の履歴
- 履歴は「段（step）」の並びと位置（cursor）。段は `label`、`group`（まとめる印）を持つ。中身（元に戻す情報）はアプリが持ち、核は並びと位置だけを扱う。
- `push`: 位置より先（Redo できる段）を捨てて末尾に積む。`grouped` で、直前の段の `group` が同じなら**新しい段を作らず**、直前の段を置き換える。
- 容量（既定 64）を超えたら、いちばん古い段から捨てる。
- `undo`: 位置を 1 つ戻す（位置 0 なら何もしない）。`redo`: 1 つ進める（末尾なら何もしない）。
- `clear`: 空にする（ファイルを開いた直後など）。保存しない操作（見た目だけの切り替え）は積まない。

### 4. 1 本の Undo と持ち主（0.3.0）
- Undo の並びは**アプリ全体で 1 本**。段は `owner`（持ち主。ドキュメントなどのホスト側 id）を持つ。核は持ち主を運ぶだけで、元に戻す処理は持ち主が行う。
- `undo` / `redo` は取り出した段（`label`・`owner`）を返す。ホストはその持ち主に実行を頼む。持ち主ができなかったら `fail`（`dir: undo|redo`）でその段を履歴から外す。持ち主が閉じられたら `remove_owner`。
- `push` は、Redo できた段を捨てたとき・グループで置き換えたとき・容量であふれたときに、**捨てた段の一覧（dropped）**を返す。ホストは各持ち主に「その段の保持をやめてよい」と伝える。`grouped` でまとめるのは、`group` と `owner` が両方同じときだけ。
- 状態を持つ入口: `ui_history_new / push / undo / redo / fail / remove_owner / state / free`（`id` で履歴を指す）。従来の `ui_history`（操作列の再生）はそのまま使える。
- `ui_operator_available`（登録・文脈 → 今呼べる id の一覧。`menus: true` で `internal` を除く）、`ui_operator_finish`（結果が `finished` で `undo` 付きの操作だけ段を積む。`cancelled` / `running_modal` / `pass_through` は積まない）。
- 文脈の共通名は `contract/schema/context.schema.json`（`activeArea`、`activeTab`、`activeDocument`、`time`、`playback`）。`time` と `playback` は**ホストが唯一の時計**として書く。画面はそれを読むだけで、核は時計を持たない。
- タブへのキー振り分け: `surfaces` に `tab:<タブ id>`、`kind:<種類>`、`global` のような文字列を狭い順に渡す（核は文字列の意味を知らない）。

## English

Every UI action (menu, button, key, automated test) calls a registered **operator**, so keymap, menus, undo and tests all come from one registry. (Design inspired by Blender's operators and ArtCraft's ActionDef; no code is copied.)

**1. Registration.** See the JSON above: `id` is `<namespace>.<object>.<verb>`, globally unique; `flags.undo` pushes an undo step on success, `grouped` merges with the previous step of the same group (e.g. slider drags), `internal` hides it from menus/keys, `blocking` rejects other operators while it runs; `poll` is a condition expression over context flags; `args` are property descriptors.

**2. Phases.** `poll` → `invoke` (gathers missing args; drags enter `modal`) → `exec`. Results: `finished` (pushes history if `undo`), `cancelled` (no change), `running_modal`, `pass_through` (not handled, try the next candidate). An operator whose `poll` is false cannot run (`cancelled`, no state change).

**3. Undo history.** A list of steps plus a cursor; each step has a `label` and an optional `group`. The core owns only order and cursor; the app owns the undo data. `push` drops redoable steps, then appends; with `grouped`, if the previous step has the same `group`, it is replaced instead of adding a step. Capacity (default 64) evicts the oldest. `undo` moves the cursor back by one (no-op at 0); `redo` forward by one (no-op at end); `clear` empties it. Non-persistent actions (view-only toggles) push nothing.

**4. One Undo and owners (0.3.0).** There is ONE undo sequence for the whole app. A step carries an `owner` (a host-side id such as a document). The core only carries it; the owner performs the undo. `undo`/`redo` return the step (`label`, `owner`) and the host asks that owner to act; if the owner cannot, call `fail` (`dir: undo|redo`) to forget the step; when an owner closes, call `remove_owner`. `push` returns the steps it **dropped** (cut-off redo steps, a replaced grouped step, capacity overflow) so the host can tell each owner to release them; grouped steps merge only when both `group` and `owner` match. Stateful entries: `ui_history_new/push/undo/redo/fail/remove_owner/state/free` (a history is addressed by `id`); the old replay `ui_history` still works. `ui_operator_available` (registry + context → ids that may run now; `menus: true` hides `internal`) and `ui_operator_finish` (leaves a step only for `finished` + `undo`-flagged operators). Common context names are in `contract/schema/context.schema.json` (`activeArea`, `activeTab`, `activeDocument`, `time`, `playback`); `time` and `playback` are written by the host, which owns the single clock; the core has none. Key routing to a tab: pass surfaces such as `tab:<tabId>`, `kind:<kind>`, `global`, narrowest first (the core does not interpret the strings).
