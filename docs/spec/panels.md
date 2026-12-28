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

### 1b. パネルの操作ボタン（ui-web、0.10.0）
パネル登録に `actions(ctx)` を足せる（`ctx = {kind, area, tabId}`）。返す配列の各要素は `{id, icon, ja, en, run(ctx), disabled?, why?, pressed?}`。ui-web は表示中のタブの右にボタンとして並べる。核は関与しない（描画側の約束）。幅が足りないときはボタンだけが横にスライドする。タブ見出しの空きをドラッグしてタブのまとまりを動かす機能はない（動かすのはタブのドラッグだけ）。

### 1c. 言語（ui-web、0.12.0）
既定は英語。`data-uw-lang="en|ja|both"`（祖先）か `createRenderer({ lang })` / `setLang()`。パネル登録の `titleJa` / `titleEn` は言語ごとの名前（無ければ `title`）。`actions(ctx)` の `ja` / `en` も同じ。

### 2. 検証と直し方
`validate(layout, registry, context) → { layout, issues[] }`。SyncPlayer の読み込みの決まり（元資料の「決まり」）に合わせ、**壊れた配置は部分的に直さず、登録表の標準配置に戻す**（`issues` に理由を残す）。標準配置に戻す場合:
- JSON の形が違う、知らない版・軸、未登録の `kind` を含む。
- 深さが 32 を超える。Area のタブが 0 個。
- いずれかの `kind` が `maxInstances` を超える、または `minInstances` に満たない（SyncPlayer の `preview` は min 1・max 1）。
直して続けるもの: `ratio` が 0.05〜0.95 の外なら収める。`active` が範囲外ならタブの範囲内に直す。`poll` が偽の kind は表示しないだけで、木からは消さない（文脈が変わると戻る）。`minSize` を割る分割は、描画側が比率を調整する（核は `issues` に警告として記す）。

### 3. 種類の入れ替えと状態
パネルの種類を切り替えても、種類ごとの状態（折りたたみ、スクロール）は**捨てない**。状態はアプリが持ち、核は種類 id と並びだけを扱う。ノードキャンバスなど、ほかのライブラリ（nodebase）が出すパネルも、同じ登録で差し込める。

### 4. 配置の版 2（タブの id と未知の kind）
- 配置の `version` は 2。タブは `{ "id": "t1", "kind": "layers" }` で、`id` は配置の中で一意、**どの操作でも変わらない**（split・join・moveTab・swap・close・activate）。アプリはタブごとの状態（視点・選択・折りたたみなど）を `app.<appId>.spaces[タブ id]` に持つ。核はその中身を読まない。
- 版 1（タブが kind の文字列だけ）は読み込み時に `t1`、`t2` … を描画順に振って版 2 にする（`migrate`）。`split` の新しいタブの id は、呼び出しが `id` で渡せる。無ければ空いている `t<数>` を核が振る。同じ id は拒否する（`split` は不可、読み込みは標準配置に戻す）。
- 登録に無い kind のタブは**捨てず残す**（アプリやプラグインが無いだけかもしれない）。`validate` は `unknown-kind:<kind>` を `issues` に 1 回記す。数える対象（`min/maxInstances`）は登録済みの kind だけ。
- 版 1 で呼ぶ wasm の入口は版 1 で答える（ID は付かない）。

## English

The layout tree (Layout/Workspace shape and operations) comes from SyncPlayer's `docs/design/layout-schema.md` and `layout-vectors.json` (#454); this spec adopts it as-is (version 1) and adds the missing **panel registry**. If they differ, the SyncPlayer document wins until synchronised.

**1. Registration** (JSON above): `kind` id (starts with a lowercase letter or digit, then lowercase letters, digits, `-`, `.`, `_`; checked on load) supplied by the app, the core knows nothing about contents; `title`/`icon` for display (icon first, text as tooltip); `minSize`; `minInstances`/`maxInstances` (e.g. at most 1 for heavy renderers; null = unlimited); `regions` among `header`, `toolbar`, `body`, `sidebar` (every panel is built from the same ordered region convention); `poll` condition (false hides it from the kind menu).

**2. Validation.** `validate(layout, registry, context) → {layout, issues[]}`. Following SyncPlayer's load rules, a broken layout is **not repaired piecemeal; it resets to the registry's standard layout** (with an issue): wrong JSON shape, unknown version/axis, an unregistered kind, depth over 32, an area with no tabs, or a kind exceeding `maxInstances` / below `minInstances` (SyncPlayer's `preview` is min 1, max 1). Repaired in place: out-of-range `ratio` is clamped to 0.05–0.95; out-of-range `active` is clamped; a kind whose `poll` is false is only hidden (kept in the tree); splits that violate `minSize` are adjusted by the renderer (the core reports a warning issue).

**3. Switching kinds** keeps per-kind state (folds, scroll); the app owns the state, the core owns only kinds and order. Panels supplied by other libraries (e.g. nodebase's node canvas) plug in through the same registry.

**7. split side and splitTab (0.5.0).** `split` takes an optional `side`: `"after"` (default; the new area is the second child: right / below) or `"before"` (the new area is the first child: left / above; `ratio` is then the new area's share); any other value is refused. `splitTab {area, index, axis, ratio, side?}` moves the tab at `index` out of an area with two or more tabs into a new neighbouring area, keeping its id (the reverse of `join`); refused for a one-tab area or a bad index. 日本語: `split` の `side`（`before` で左・上）と `splitTab`（タブ id を保って分けて出す。`join` の逆）。

**8. dropTab (0.6.0).** `dropTab {from, tab, to, axis, ratio, side?}` drags a tab (id kept) out of area `from` into a new area beside area `to` (`side` "before" = left / above; any other side value is refused); an area left with no tab goes away; within one area it is `splitTab`. ui-web uses it for dropping a tab on an area edge (translucent drop band: half of the area), on the centre (`moveTab`, band = whole area) and on a divider (a new area between the two neighbours). 日本語: タブを領域の縁・中央・境目へドラッグして落とす（縁は新しい領域、中央はタブとして入る、境目は 2 つの間に新しい領域）。

**9. dropTabWindow (0.7.0).** `dropTabWindow {from, tab, axis, ratio, side}` moves a tab (id kept) out of area `from` into a new area along a whole edge of the window: the new area is the first (`side` "before": left / top) or last child of a new root split that wraps the whole layout; `ratio` is the share of the first child. An emptied source area is removed. `null` (refused) when the only area holds only this tab, for a bad index / axis / side, or if the tree would get too deep.

**10. closeTab (0.8.0).** `closeTab {area, index}` closes one tab of an area, keeping the shown tab shown when it can (index shifts; closing the shown tab shows its neighbour). The last tab of an area closes the area like `close`. `null` (refused) for a bad index, a required single kind (min 1 and max 1), or when fewer than `minInstances` of the kind would be left.

**11. addTab (0.9.0).** `addTab {area, kind, id?}` appends a tab of `kind` to the area and shows it; `id` (optional) must be unused, else a fresh id is made. `null` (refused) for an unknown area or kind, a required single kind (min 1 and max 1), a kind already at `maxInstances`, or a used id. Used for "duplicate tab" and "reopen closed tab". **Panel Undo** is not a core op: the renderer keeps its own history of layouts (separate from the app's Undo).

**6. Display data.** A registered panel may carry `title`, `icon`, `minSize {w,h}` (≥ 0). The core reads and keeps them but never uses them; a renderer does. A negative or missing-side `minSize` is refused. 日本語: 表示用の情報（title・icon・minSize）を登録に持てる。核は使わず、描画側が読む。

**5. setKind (0.4.0).** Layout op `{type:"setKind", area, index, kind}` changes an open tab's kind in place; the tab id is kept (so per-tab app state stays addressable). Refused (null) when the new or old kind is single-instance, the new kind is unregistered, or the new kind is at its `maxInstances`. Same kind = no change. 日本語: 開いたパネルの種類をタブ id を保ったまま入れ替える。単一の種類・未登録・最大数到達は拒否。 Hosts key contents by tab id **and** kind: a changed kind means dispose the old contents, then mount the new (0.28.1). 描画側は id と種類の両方で中身を持ち、種類が変わったら前の中身を片づけて作り直す。

**4. Layout version 2 (tab ids and unknown kinds).** `version` is 2; a tab is `{ "id", "kind" }`. The id is unique in the layout and **no operation changes it** (split, join, moveTab, swap, close, activate). Apps keep per-tab state under `app.<appId>.spaces[tabId]`; the core never reads it. Version 1 (plain kind names) is converted on load by `migrate`, ids `t1`, `t2`, ... in drawing order. A `split` call may pass the new tab's `id`; otherwise the core picks a free `t<number>`; duplicate ids are refused (split) or reset to the standard layout (load). A tab whose kind is not registered is **kept** (an app or plugin may just be missing); `validate` records `unknown-kind:<kind>` once; instance limits count registered kinds only. wasm entries called with version 1 answer in version 1 (without ids).


## 畳み方の向き（0.17.0）/ Fold direction (0.17.0)
横に並ぶ（分割軸 `h` の子の）エリアを畳むと縦の細い帯になり、タイトルを 90 度回して縦書きで出す。縦に積んだ・幅いっぱいのエリアは見出しの帯に畳む。保存形式の `collapsed` はそのまま（向きは配置から決まる）。`foldDir: 'horizontal'` で常に見出しの帯。 / An area that is a child of an `h` split folds to a narrow vertical strip with its title turned 90 degrees; stacked or full-width areas fold to their header bar. The saved `collapsed` flag is unchanged (direction follows from the layout). `foldDir: 'horizontal'` always folds to the header bar.
