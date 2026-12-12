# Changelog

[日本語](#日本語) | [English](#english)

## 日本語
### 0.1.0
- 核: 配置の木の操作、パネル登録と検証、キーマップ、条件式、プロパティ記述、Undo 履歴。共通の試験データ 6 種を Rust と wasm の両方で通す。
- wasm 入口: `ui_layout_op` `ui_prop` `ui_expr` `ui_keymap` `ui_history` `ui_validate` `ui_version`。
- 配置 JSON の版は 1。`migrate` が新しすぎる版を `too-new` で拒否する（移行する旧版はまだ無い）。
- 境界ルール（AGENTS.md、禁止語検査）と組み込み仕様（docs/spec/embedding.md）。
- アプリは版を固定して取り込む。互換が切れる変更は major を上げ、ここに移行手順を書く。

## English
### 0.1.0
- Core: layout-tree operations, panel registry and validation, keymap, expressions, property descriptors, undo history. All six shared vector files pass in both Rust and wasm.
- wasm entries: `ui_layout_op` `ui_prop` `ui_expr` `ui_keymap` `ui_history` `ui_validate` `ui_version`.
- Layout JSON version is 1. `migrate` refuses newer versions with `too-new` (no older version exists to convert yet).
- Boundary rules (AGENTS.md, forbidden-word check) and the embedding spec (docs/spec/embedding.md).
- Apps pin an exact version. Breaking changes bump major and carry migration notes here.
