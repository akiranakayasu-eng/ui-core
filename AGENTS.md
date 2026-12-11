# AGENTS.md (ui-core)

[日本語](#日本語) | [English](#english)

## 日本語
### 絶対ルール: 基盤とアプリの境界（2026-12-11 Akira さん決定、例外なし）
ui-core は今後つくる各アプリに**パッケージとして組み込む**共通 UI の核。
1. アプリごとの違いは**プラグイン**（パネル、操作、プロパティ記述の登録）で足す。核に**アプリ名・アプリ固有の処理を入れない**。`tools/check-core-neutral.sh`（CI）が `crates/` と `vectors/` の禁止語を検査する。
2. 開発途中に核を改良したくなったら、**この核自体を直す**。版番号を上げ、アプリは版を固定して取り込む。互換が切れる変更は保存形式の移行（migrate）つき。アプリの中に核の複製や上書き修正を作らない。
3. アプリ固有の設定は**アプリ側で別に保持**する。核は中身を知らなくても保存・読み込みできる形にする（グラフ／配置の形式と、アプリ設定の別の欄）。
4. 試験: 見た目・操作・核の試験（`vectors/`、`cargo test`）はここ、プラグインの試験はアプリ側。
5. 禁止語を回避するための言い換え・難読化・検査の削除はしない。禁止語が必要に見えたら、それはアプリ側に置くべきものとして設計を直す。
- 作業前にこの節を読み返すこと。この節を引用して指示を出すこと。
- コマンド: `cargo test --workspace`、`cargo clippy --workspace --all-targets -- -D warnings`、`tools/check-core-neutral.sh`。
- 公開向けでない文書は日本語のみで可。

## English
### Hard rule: base vs. apps (Akira, 2026-12-11, no exceptions)
ui-core is the shared UI core that every future app **embeds as a package**.
1. App differences are added through **plugins** (panel, operator and property registrations). The core never contains an **app name or app-specific logic**. `tools/check-core-neutral.sh` (CI) greps `crates/` and `vectors/` for forbidden words.
2. When the core needs improving mid-project, **fix the core itself**: bump the version; apps pin a version. Breaking changes ship a migration. Never copy or patch the core inside an app.
3. App-specific settings are **kept by the app, separately**; the core must save/load them without understanding them.
4. Tests: look, interaction and core tests (`vectors/`, `cargo test`) live here; plugin tests live in the app.
5. Never evade the check by renaming, obfuscating or deleting it. If a forbidden word seems necessary, the design belongs in the app.
- Re-read this section before working, and quote it when instructing others.
- Commands: `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `tools/check-core-neutral.sh`.
