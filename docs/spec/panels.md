# Panel registry / パネルの登録

[日本語](#日本語) | [English](#english)

## 日本語

配置の木（Layout／Workspace の形と操作）は、SyncPlayer の `docs/design/layout-schema.md` と `layout-vectors.json` が元（#454）。この仕様はそれを**そのまま取り込み**、足りない「パネルの登録表」を決める。木の操作（split／join／swap／moveToTab／resize／close／maximize）と JSON の形は、元の資料の版 1 に従う。違いが出たらこのリポジトリではなく元の資料が先。

### 1. パネルの登録
```json
{
  "kind": "layers",
  "title": "Layers",
  "icon": "layers",
  "minSize": { "w": 160, "h": 120 },
  "minInstances": 0,
  "maxInstances": 1,
  "regions": ["header", "body"],
  "poll": null
}
```
- `kind`: 種類の id（小文字の英数字で始まり、小文字・数字・ハイフン・ドット・下線。読み込みで検査する）。アプリが登録する。核は種類の中身を知らない。
- `title`・`icon`: 表示用。画面ではアイコンを先に出し、文字はツールチップ（Akira さんの決まり）。
- `minSize`: これ以下に小さくしない。`minInstances`・`maxInstances`: 木の中に置く数の下限・上限（重い描画は最大 1。無制限は null）。
- `regions`: パネルの区画。`header`（上の細い帯）、`toolbar`（縦の道具列）、`body`（本体）、`sidebar`（右の補助）。どのパネルも同じ並びで作る約束。
- `poll`: 今そのパネルを出せるか（条件式、keymap.md の 3 節）。偽のときは種類メニューに出さない。

### 2. 検証と直し方
`validate(layout, registry, context) → { layout, issues[] }`。SyncPlayer の読み込みの決まり（元資料の「決まり」）に合わせ、**壊れた配置は部分的に直さず、登録表の標準配置に戻す**（`issues` に理由を残す）。標準配置に戻す場合:
- JSON の形が違う、知らない版・軸、未登録の `kind` を含む。
- 深さが 32 を超える。Area のタブが 0 個。
- いずれかの `kind` が `maxInstances` を超える、または `minInstances` に満たない（SyncPlayer の `preview` は min 1・max 1）。
直して続けるもの: `ratio` が 0.05〜0.95 の外なら収める。`active` が範囲外ならタブの範囲内に直す。`poll` が偽の kind は表示しないだけで、木からは消さない（文脈が変わると戻る）。`minSize` を割る分割は、描画側が比率を調整する（核は `issues` に警告として記す）。

### 3. 種類の入れ替えと状態
パネルの種類を切り替えても、種類ごとの状態（折りたたみ、スクロール）は**捨てない**。状態はアプリが持ち、核は種類 id と並びだけを扱う。ノードキャンバスなど、ほかのライブラリ（nodebase）が出すパネルも、同じ登録で差し込める。

## English

The layout tree (Layout/Workspace shape and operations) comes from SyncPlayer's `docs/design/layout-schema.md` and `layout-vectors.json` (#454); this spec adopts it as-is (version 1) and adds the missing **panel registry**. If they differ, the SyncPlayer document wins until synchronised.

**1. Registration** (JSON above): `kind` id (starts with a lowercase letter or digit, then lowercase letters, digits, `-`, `.`, `_`; checked on load) supplied by the app, the core knows nothing about contents; `title`/`icon` for display (icon first, text as tooltip); `minSize`; `minInstances`/`maxInstances` (e.g. at most 1 for heavy renderers; null = unlimited); `regions` among `header`, `toolbar`, `body`, `sidebar` (every panel is built from the same ordered region convention); `poll` condition (false hides it from the kind menu).

**2. Validation.** `validate(layout, registry, context) → {layout, issues[]}`. Following SyncPlayer's load rules, a broken layout is **not repaired piecemeal; it resets to the registry's standard layout** (with an issue): wrong JSON shape, unknown version/axis, an unregistered kind, depth over 32, an area with no tabs, or a kind exceeding `maxInstances` / below `minInstances` (SyncPlayer's `preview` is min 1, max 1). Repaired in place: out-of-range `ratio` is clamped to 0.05–0.95; out-of-range `active` is clamped; a kind whose `poll` is false is only hidden (kept in the tree); splits that violate `minSize` are adjusted by the renderer (the core reports a warning issue).

**3. Switching kinds** keeps per-kind state (folds, scroll); the app owns the state, the core owns only kinds and order. Panels supplied by other libraries (e.g. nodebase's node canvas) plug in through the same registry.
