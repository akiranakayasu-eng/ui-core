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

## English

Every UI action (menu, button, key, automated test) calls a registered **operator**, so keymap, menus, undo and tests all come from one registry. (Design inspired by Blender's operators and ArtCraft's ActionDef; no code is copied.)

**1. Registration.** See the JSON above: `id` is `<namespace>.<object>.<verb>`, globally unique; `flags.undo` pushes an undo step on success, `grouped` merges with the previous step of the same group (e.g. slider drags), `internal` hides it from menus/keys, `blocking` rejects other operators while it runs; `poll` is a condition expression over context flags; `args` are property descriptors.

**2. Phases.** `poll` → `invoke` (gathers missing args; drags enter `modal`) → `exec`. Results: `finished` (pushes history if `undo`), `cancelled` (no change), `running_modal`, `pass_through` (not handled, try the next candidate). An operator whose `poll` is false cannot run (`cancelled`, no state change).

**3. Undo history.** A list of steps plus a cursor; each step has a `label` and an optional `group`. The core owns only order and cursor; the app owns the undo data. `push` drops redoable steps, then appends; with `grouped`, if the previous step has the same `group`, it is replaced instead of adding a step. Capacity (default 64) evicts the oldest. `undo` moves the cursor back by one (no-op at 0); `redo` forward by one (no-op at end); `clear` empties it. Non-persistent actions (view-only toggles) push nothing.
