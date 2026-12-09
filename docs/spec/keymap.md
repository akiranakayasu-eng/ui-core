# Keymap / キーマップ

[日本語](#日本語) | [English](#english)

## 日本語

### 1. 割り当ての形
```json
{ "code": "KeyZ", "ctrl": true, "shift": false, "alt": false }
```
- `code` は物理キー（ブラウザの `KeyboardEvent.code` と同じ名前: `KeyW`、`Space`、`Delete`、`ArrowLeft`）。キー配列が違っても同じ位置のキーが動く。Swift・egui は同じ名前の表に変換する。
- `ctrl` は Ctrl と Command を**同じ**として扱う（Mac の ⌘ と Windows の Ctrl）。`shift`・`alt` は**完全一致**（押していないのに押されていたら不一致）。修飾キーだけの押下は割り当てにできない。

### 2. 階層（文脈の優先順位）
キーマップは階層を持つ: **エリアの種類（panel kind）** ＞ **窓** ＞ **全体**。イベントが来たとき、いまの文脈でアクティブな階層を、狭い方から順に探し、**最初に 1 つ決まった階層で止める**（Blender の考え方。コードは取り込まない）。同じ階層に候補が 2 つ以上あれば**衝突**（`conflict`）で、何も実行せず、設定画面で警告する。

### 3. 条件式（`when` と `poll`）
データとして書く（関数ではない）ので、どの言語でも同じ結果になる:
```
"encoding"                         // 文脈のフラグが真
{ "not": expr }  { "all": [expr…] }  { "any": [expr…] }
{ "eq": ["sceneMode", "build"] }   // 文脈の値が等しい
```
未知のフラグは偽。式が無いときは「常に真」。

### 4. 入力欄にいるとき
入力欄（文字を打っている所）では、割り当てを**実行しない**。ただし `allowInEditable` が真の操作（修飾キー付きの全体操作など）は実行する。

### 5. プリセットと利用者の差分
- 最終の割り当て = **プリセット**（操作 id → 割り当ての並び）に、**利用者の差分**を重ねたもの。差分は `{ "set": {id: [割り当て]}, "clear": [id] }`（`set` は丸ごと置き換え、`clear` は割り当て無し）。
- 差分は元のプリセットと別に保存する。プリセットを替えても、利用者の変更は残る。
- 衝突検出: 同じ階層・同じ割り当て・`when` が同時に真になりうる 2 つの操作は衝突と報告する（`when` が排他なら共有してよい。排他かどうかは式の記号的な判定でなく、試験データの文脈で確かめる）。

### 6. 解決の関数
`resolve(registry, bindings, surfaces, context, event) → { "action": id | null, "conflict": [id…] }`。`surfaces` は狭い順の階層名の並び。手順: 入力欄のとき（かつ `allowInEditable` でない）は除外 → 割り当てが一致し `when` が真の操作を階層ごとに集める → 狭い階層から見て、候補が 1 つならそれ、2 つ以上なら conflict、0 なら次の階層へ → どこにも無ければ null。

## English

**1. Bindings.** `{code, ctrl, shift, alt}` with `code` a physical key name (same as `KeyboardEvent.code`); Swift and egui map native key codes to this table. `ctrl` means Ctrl-or-Command interchangeably; `shift`/`alt` must match exactly; a bare modifier press is not bindable.

**2. Hierarchy.** Panel-kind surface > window > global. On an event, search active surfaces from the narrowest and stop at the first surface that yields exactly one candidate; two or more in one surface is a `conflict` (nothing runs; settings warns). (Idea from Blender's keymap hierarchy; no code copied.)

**3. Condition expressions.** Data, not functions, so every language agrees: a flag name, `{not}`, `{all}`, `{any}`, `{eq:[flag,value]}`. Unknown flags are false; a missing expression is true.

**4. Editable fields.** While typing in an input, bindings do not fire unless the operator has `allowInEditable`.

**5. Presets and user diff.** Final bindings = preset (operator id → bindings) overlaid with the user's diff `{set, clear}`; the diff is stored separately so switching presets keeps the user's changes. Conflicts: same surface, same binding, `when` possibly true together (exclusive `when`s may share a key; checked with sample contexts in the vectors).

**6. Resolution.** `resolve(registry, bindings, surfaces, context, event) → {action | null, conflict[]}`: drop when in an editable field (unless `allowInEditable`); per surface collect operators whose binding matches and `when` is true; from the narrowest surface, one candidate wins, two or more conflict, none moves to the next surface; else null.
