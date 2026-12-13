# SwiftUI 版の取り込み手順 / Adopting UiCoreUI in a Swift app

[日本語](#日本語) | [English](#english)

## 日本語
対象: ui-core の `UiCoreUI`（SwiftUI の描画部品）を、配置を自前で持っている Swift アプリ（SyncPlayer）に取り込む手順。基盤（ui-core）にアプリ名は入れない。アプリの違いは `UiPanelRegistry` のパネルで足す（絶対ルール項 8）。

1. 取り込み: `packages/ui-swift` を版（コミット）固定でパス指定の依存にし、`./build.sh`（または CI の xcframework）で `UiCoreFFI.xcframework` を作る。アプリの中に複製を作らない。
2. 型名: 公開型はすべて `Ui` で始まる（`UiLayout`、`UiLayoutStore`、`UiLayoutView`、`UiPanelRegistry`、`UiPanelDefinition`、`UiPanelContext`、`UiPanelAction`、`UiTheme`、`UiLang`）。アプリ側の同名の型（`LayoutNode`、`LayoutStore`、`PanelContext` など）とぶつからない。
3. パネル: アプリの `panelView(kind, context)` の各 case を `UiPanelDefinition(kind:, titleJa:, titleEn:, minInstances:, maxInstances:, actions:, body:)` に 1 つずつ移す。`preview` のように「領域自身が描く」種類は、まず `body` で `AnyView(EmptyView())` にして別に移す。
4. 配置: アプリの保存形式（`ui.workspaces`、`PanelLayout` の JSON）を `UiLayout`（version 2、タブは `{id, kind}`）に変換する一度きりの移行を書く。保存は `uiMigrate` → `uiValidate` を通す。ワークスペース（名前つきの配置の組）はアプリ側のまま持ち、1 つの配置だけを `UiLayoutStore` に渡す。
5. 読み込みの厳しさ: SyncPlayer の `text` の試験 23 件は、比率が範囲外のときに「既定に戻す」厳しい読み込みで、ui-core のパネル仕様（範囲に収める）と違う。取り込み前に、どちらに揃えるかを決める（Akira さんの判断）。
6. 試験: 既存の SyncPlayer の配置の試験（`layout-vectors.json` の 36 件）は ui-core 側でも通っている。アプリ側は、移行（旧→新）の試験と、パネルが全種類出ることの試験を足す。
7. 順序: (a) パネルの移植と移行を別ブランチで、(b) 同じ画面が出ることを Mac（Pro）で目で確認、(c) 切り替え。公開版（Mac v0.5.x / Win 0.4.x）は維持し、切り替えは次の版から。

## English
For adopting ui-core's `UiCoreUI` (the SwiftUI renderer) in a Swift app that has its own layout code (SyncPlayer). The base has no app names; the app's differences are panels in a `UiPanelRegistry` (hard rule, item 8).

1. Take `packages/ui-swift` as a path dependency pinned to a commit, build `UiCoreFFI.xcframework` with `./build.sh` (or CI's xcframework). Never copy the base into the app.
2. All public types start with `Ui` (`UiLayout`, `UiLayoutStore`, `UiLayoutView`, `UiPanelRegistry`, `UiPanelDefinition`, `UiPanelContext`, `UiPanelAction`, `UiTheme`, `UiLang`), so they do not clash with the app's `LayoutNode`, `LayoutStore`, `PanelContext`, …
3. Panels: move each case of the app's `panelView(kind, context)` into a `UiPanelDefinition(kind:, titleJa:, titleEn:, minInstances:, maxInstances:, actions:, body:)`. A kind the area draws itself (like `preview`) gets an empty `body` first and is moved separately.
4. Layout: write a one-time migration from the app's saved form (`ui.workspaces`, the `PanelLayout` JSON) to `UiLayout` (version 2, tabs `{id, kind}`); run saved layouts through `uiMigrate` → `uiValidate`. Workspaces (named sets of layouts) stay in the app; only one layout is handed to `UiLayoutStore`.
5. Strictness of loading: SyncPlayer's 23 `text` cases reset an out-of-range ratio to the default, while ui-core's panel spec clamps it. Decide which one wins before adopting (Akira's call).
6. Tests: SyncPlayer's layout vectors (36 cases in `layout-vectors.json`) already pass in ui-core. The app adds a migration test (old → new) and a test that every panel kind shows.
7. Order: (a) port panels and migration on a branch, (b) see the same screen on a Mac (the Pro), (c) switch. Keep the published versions (Mac v0.5.x / Win 0.4.x); switch from the next version.
