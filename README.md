# ui-core

[日本語](#日本語) | [English](#english)

## 日本語
Akira さんのアプリ（SyncPlayer、nodebase、組版ソフトなど）が共通で使う UI 土台。**画面を持たない純粋なロジックの核**（配置の木、操作の登録と Undo、キーマップ、パネルの登録、プロパティ記述）を、言語に依存しない**仕様**と**共通の試験データ**で定義する。実装は Rust の核 1 つ（SwiftUI へは UniFFI、Electron・ブラウザへは WebAssembly、egui へはそのまま）。描画は各アプリの技術に任せる。

現在は**仕様 v0 ＋ Rust の核の最初の版**（`crates/ui-core`、依存なし。共通の試験データ `vectors/` を `cargo test` で通す）。配置の木の操作（split／join など）はまだ無い。経緯と比較: claude-shared-docs 側の「共通UI土台案v0」（共有フォルダ ui-foundation）。

- [docs/spec/operators.md](docs/spec/operators.md) 操作の登録と Undo
- [docs/spec/keymap.md](docs/spec/keymap.md) キーマップ
- [docs/spec/panels.md](docs/spec/panels.md) パネルの登録（配置の木は SyncPlayer の layout-schema.md が元）
- [docs/spec/properties.md](docs/spec/properties.md) プロパティ記述
- [docs/spec/embedding.md](docs/spec/embedding.md) アプリへの組み込みと nodebase パネルの接続
- [vectors/](vectors/README.md) 共通の試験データ

**ライセンスの注意:** Blender（GPL）の**コードは一切複製しない**。設計の考え方だけを自分の言葉で書き直す。ArtCraft（MIT/Apache-2.0）のコードを流用するときは、著作権表示と出典を付け、素材（フォント・アイコン・名前・ロゴ）は持ち込まない。

## English
The shared UI foundation for Akira's apps (SyncPlayer, nodebase, the typesetting app, ...). It defines the **screen-less logic core** (layout tree, operator registry and undo, keymap, panel registry, property descriptors) as a language-neutral **specification** plus **shared conformance vectors**. The implementation is one Rust core (UniFFI for SwiftUI, WebAssembly for Electron/browser, native for egui); rendering stays with each app's own stack.

Currently **spec v0 plus a first Rust core** (`crates/ui-core`, dependency-free; `cargo test` runs the shared `vectors/`). Layout-tree operations (split/join, ...) are not implemented yet. See the specs linked above and [vectors/](vectors/README.md).

**License note:** no **code** from Blender (GPL) is copied; only design ideas, rewritten in our own words. Code reused from ArtCraft (MIT/Apache-2.0) carries its copyright notice and attribution; assets (fonts, icons, names, logos) are never brought in.
