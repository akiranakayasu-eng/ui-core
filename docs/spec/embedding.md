# Embedding in apps and connecting nodebase panels / アプリへの組み込みと nodebase パネルの接続

[日本語](#日本語) | [English](#english)

## 日本語

方針（2026-12-11 Akira さん決定）: ui-core は各アプリに**パッケージとして組み込み**、アプリごとの違いは**プラグイン**で足す。核にアプリ名・アプリ固有の処理を入れない。AGENTS.md の絶対ルールが先。

### 1. 役割分担
- **ui-core（核）**: 配置の木（split／join／タブ／サイズ）、パネルの登録表、操作と Undo、キーマップ、プロパティ記述。画面を持たない。パネルの**中身は知らない**。
- **アプリ（ホスト）**: 描画（SwiftUI／ブラウザ／egui など）。パネルの種類（`kind`）を登録し、各 Area の本体領域に中身を出す。
- **nodebase（別パッケージ）**: ノードキャンバスなどの画面部品を `PanelDef { id, title, slot, mount(container, api) → dispose }` として出す。ui-core を import しない。ui-core も nodebase を import しない。

### 2. 接続（アプリ側の薄い橋）
橋はアプリ（または独立した橋パッケージ）に置く。核にも nodebase にも置かない。
1. nodebase の各 `PanelDef` を ui-core の登録（panels.md 1 節）に写す: `kind = PanelDef.id`、`title = PanelDef.title`、`regions = ["body"]`（必要なら `header`）。`slot` は初期配置の目安で、配置の木の標準配置を作るときにだけ使う。`minSize`・`min/maxInstances`・`poll` は橋が決める（ノードキャンバスは `maxInstances` を決めてから）。
2. Area が表示するタブの `kind` が変わるたびに、橋が前の `mount` の戻り値 `dispose` を呼び、新しい kind の `mount(container, api)` を呼ぶ。`container` は Area の `body` 領域。同じ kind が複数あるときは別の `container`・別の `api` を渡す。
3. パネルの状態（折りたたみ、スクロール、選択）は**アプリが種類ごとに持つ**（panels.md 3 節）。`dispose` で捨てられても、グラフ側の状態は nodebase のグラフ JSON にある。
4. 配置の木は**アプリの保存欄**に入れる。nodebase のグラフ JSON の最上位 `app: { "<appId>": { "layout": <ui-core の配置 JSON>, ... } }`。nodebase は `app` の中身を解釈せず往復する（nodebase の `docs/integration-spec-v0.md` 3 節）。読み込みは必ず `loadLayout`（wasm の `ui_migrate` → `ui_validate`）を通す。新しすぎる版は `tooNew` になり、アプリは**標準配置を表示するだけで、保存した配置を上書きしない**。壊れた配置は検証が標準配置に戻す（panels.md 2 節）。
5. 操作・キーマップ・Undo は ui-core の登録表に登録する。nodebase 内部の Undo（グラフ編集）と**別の履歴**で、橋が「どちらに送るか」をフォーカスで決める（フォーカス中のパネルの `kind` が登録した操作を優先）。

### 3. 版と互換
- ui-core・nodebase とも semver。アプリは**両方の版を固定**して取り込む。どちらかを上げるときはアプリの CI（橋の試験）が通ってから。
- ui-core の配置 JSON の版（`version`）を上げるときは migrate を付ける。アプリ設定の `app.<appId>` 側の版（`app.<appId>.version`）はアプリが持つ。

### 4. 試験の分担
- ui-core: `vectors/`（共通の試験データ）と `cargo test`、wasm 経由の同じ試験。
- nodebase: 画面部品の見た目・操作の試験。
- アプリ: 橋（kind の写し、mount／dispose の呼び出し順、配置の保存・読み込み）と、自分のプラグインの試験。

### 5. 未実装・次
- 橋の実例（Electron + wasm の ui-test に nodebase のキャンバスを 1 枚差す）はアプリ側または独立パッケージで作る。核には入れない。
- 操作登録・キーマップ・Undo の wasm 化は未実施（`ui_layout_op`・`ui_prop` のみ）。

## English

Policy (2026-12-11, Akira): ui-core is **embedded as a package** in each app; app differences are added by **plugins**; the core contains no app names or app-specific logic. AGENTS.md hard rule comes first.

### 1. Roles
- **ui-core**: layout tree (split/join/tabs/sizes), panel registry, operators and undo, keymap, property descriptors. No rendering; it **does not know panel contents**.
- **App (host)**: renders (SwiftUI / browser / egui, ...), registers panel kinds, and draws contents in each Area's body.
- **nodebase** (separate package): exposes screen parts such as the node canvas as `PanelDef { id, title, slot, mount(container, api) → dispose }`. It does not import ui-core, and ui-core does not import nodebase.

### 2. Connection (a thin bridge, app-side)
The bridge lives in the app (or a separate bridge package), never in the core or in nodebase.
1. Map each nodebase `PanelDef` to a ui-core registration (panels.md §1): `kind = PanelDef.id`, `title = PanelDef.title`, `regions = ["body"]` (add `header` if needed). `slot` is only a hint for building the standard layout. The bridge decides `minSize`, `min/maxInstances`, `poll` (decide the node canvas's `maxInstances` explicitly).
2. When an Area's visible tab changes kind, the bridge calls the previous `dispose`, then the new kind's `mount(container, api)` with that Area's body as `container`. Several instances of one kind get separate containers and separate `api` objects.
3. Per-kind panel state (folds, scroll, selection) is **kept by the app** (panels.md §3). Graph state lives in nodebase's graph JSON, so `dispose` loses nothing.
4. The layout tree is stored in the **app's own field**: top-level `app: { "<appId>": { "layout": <ui-core layout JSON>, ... } }` of the nodebase graph JSON. nodebase round-trips `app` without interpreting it (nodebase `docs/integration-spec-v0.md` §3). Always load through `loadLayout` (wasm `ui_migrate` → `ui_validate`). A layout from a newer version comes back as `tooNew`: the app shows the standard layout but **must not overwrite the stored one**. A broken layout is reset to the standard one by validation (panels.md §2).
5. Operators, keymap and undo are registered in ui-core's registry. This history is **separate from nodebase's internal graph undo**; the bridge routes by focus (the focused panel's kind decides which one receives it).

### 3. Versions and compatibility
- Both are semver. The app **pins both versions** and upgrades either one only after its own CI (bridge tests) passes.
- Bumping the layout JSON `version` ships a migration. `app.<appId>.version` belongs to the app.

### 4. Who tests what
- ui-core: `vectors/`, `cargo test`, the same vectors through wasm.
- nodebase: look and interaction of its screen parts.
- App: the bridge (kind mapping, mount/dispose order, layout save/load) and its own plugins.

### 5. Not yet / next
- A working bridge example (put one nodebase canvas into the Electron + wasm `ui-test`) belongs in an app or a separate package, not in the core.
- wasm entries: `ui_layout_op` `ui_prop` `ui_expr` `ui_keymap` `ui_history` `ui_validate` `ui_migrate` `ui_kinds`. The reference renderer (ui-web) keeps panel contents per (area path, kind) and does not remount them on divider drags or tab switches (only areas whose path changes by split/join/move are rebuilt).
