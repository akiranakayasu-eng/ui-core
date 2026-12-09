# Property descriptors / プロパティ記述

[日本語](#日本語) | [English](#english)

## 日本語

設定値を「型・範囲・単位・既定値」を持つ記述として書く。つまみ、数字の入力、Undo、保存、操作の引数が、同じ記述から動く。nodebase の `ParamDef`（範囲・単位・既定値）と同じ形にそろえる。（Blender の RNA の考え方を参考にした。コードは取り込まない。）

### 1. 記述
```json
{ "name": "opacity", "type": "number", "default": 1, "min": 0, "max": 1,
  "softMin": 0, "softMax": 1, "step": 0.01, "precision": 2, "unit": "%", "scale": 100 }
```
- `type`: `number` / `int` / `bool` / `enum`（`items`）/ `string` / `vec`（`size` と成分名）/ `color`。
- `min`・`max`: **ハードな上下限**（超えられない）。`softMin`・`softMax`: つまみの範囲（数字を打てば超えてよい）。
- `step`: つまみ・矢印キーの刻み。`precision`: 表示の小数桁。
- `unit` と `scale`: 画面の表示値 = 内部値 × `scale`（例: 内部 0〜1 を % で見せる）。単位の文字は `%`、`s`、`ms`、`px`、`°`、`dB` など。`altUnits`（例 `{"ms": 1000}`）は、入力で受け付ける別の単位と、その単位での表示倍率（内部値 × 倍率）。

### 2. 関数（核が持つ）
- `clamp(desc, value) → value`: ハードな上下限に収める。`int` は丸める。`enum` は `items` に無ければ既定値。
- `format(desc, value) → text`: `scale` を掛け、`precision` 桁で表し、単位を付ける。
- `parse(desc, text) → { ok, value } | { ok:false, error }`: **数字は押して打てる**入力のため。前後の空白を除く。単位が付いていれば（例 `50%`、`2s`、`120ms`）その単位の倍率（主単位は `scale`、別単位は `altUnits`）で割って内部値に戻す。知らない単位は `error`。単位なしは表示値として扱う。数式は評価しない。解釈できなければ `error`（値は変えない）。結果は `clamp` を通す（ただしソフトな範囲は超えてよい）。
- `reset(desc) → default`: つまみのダブルクリックで既定値に戻す（Akira さんの決まり）。

### 3. 保存
値は内部値（`scale` を掛ける前）で、記述の `name` をキーにして保存する。記述に無いキーは捨てず保持する（古い版・新しい版の行き来で消えない）。

## English

Settings are described by type, range, unit and default, so sliders, typed numbers, undo, persistence and operator arguments all work from one descriptor (same shape as nodebase's `ParamDef`). (Inspired by Blender's RNA; no code copied.)

**1. Descriptor.** Fields: `type` (`number`, `int`, `bool`, `enum` with `items`, `string`, `vec`, `color`); hard bounds `min`/`max` and soft bounds `softMin`/`softMax` (typing may exceed soft bounds); `step`; `altUnits` (extra accepted input units and their display multipliers, e.g. `{"ms": 1000}`); `precision`; `unit` and `scale` (shown value = internal value × scale).

**2. Functions.** `clamp` (hard bounds; round ints; unknown enum → default); `format` (scale, precision, unit); `parse(text)` for click-to-edit numbers: trim, honour a trailing unit (`50%`, `2s`, `120ms`) by dividing by that unit's scale, no expressions, return `error` and leave the value unchanged on failure, then clamp to hard bounds; `reset` returns the default (double-click on a slider).

**3. Persistence.** Store internal values keyed by `name`; keep unknown keys so files survive version round-trips.
