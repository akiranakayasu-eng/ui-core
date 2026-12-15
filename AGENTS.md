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
### 方針 REG1: 全部入りで登録し、既定は少数（2026-12-15 Akira さん承認）
- アプリは機能（ボタン・部品）を**登録するだけ**。既定配置は少数の「よく使うもの」、残りはライブラリから使う人が足す（一時的、Reset で戻る）。登録は群・名前（日英）・アイコン・説明（日英）が必須で、ライブラリは検索できる。登録された部品には基盤が自動試験（位置 STAB1、保存・読み込み）をかける。詳細: `docs/spec/registry.md`。アプリのスレッドへの指示でこの節を引用すること。

### 【絶対】ボタンを押しても UI の場所は動かない（2026-12-15 Akira さん、STAB1）
- 変わる数字は等幅数字＋最小幅、状態で文字が変わるボタン・選択式は最も広い候補の幅に固定、使えない部品は消さず無効にして場所を空ける、長い文字は専用の枠で「…」、押して出る一覧は重ねて表示、段の折り返しはパネル幅だけで決める。詳細: `docs/spec/stability.md`。

### 操作部品は 3 種を見た目で分ける（2026-12-14 Akira さん決定、BTN2）
- ボタン（浮いた見た目・1 回動作）／切り替え（入で強調色の塗り＋ランプ）／選択式（3 種以上。▾つき。**クリックで一覧が開いて選ぶ。クリックだけで値は切り替わらない**）。部品は `packages/ui-web/controls.js`（Swift: `UiButtonStyle`・`UiToggleStyle`・`UiChoiceButton`）。素の `<button>` を新しく作らず、これを使う。**枠なし B 案（2026-12-15、F01〜F08）**: 操作部品は既定で枠なし・面なし（透明の 1px 枠で位置不変）、押せる手がかりは文字色の階層・ホバーの面・焦点の 2px リング・▾ ⋯ の記号、トグルは ON で面、当たり判定 24px 以上。アイコンは自作の 15px・線 1px（`icons.js`、外部の複製なし）。詳細と試験: `docs/spec/controls.md`、`scripts/ui-web-controls.mjs`。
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
### Policy REG1: register everything, show a few by default (Akira, 2026-12-15, approved)
- An app **only registers** its features (buttons, parts). The default layout holds a few "most used" parts; the rest come from the library, added by the user (temporary; Reset restores). A registration needs group, name (ja/en), icon and description (ja/en); the library is searchable. The base auto-tests every registered part (position STAB1, save/load). Details: `docs/spec/registry.md`. Quote this section when instructing app threads.

### Hard rule: pressing a button never moves the UI (Akira, 2026-12-15, STAB1)
- Changing numbers: tabular numerals + min-width; buttons whose text changes with state and choice controls are sized to the widest option; unavailable controls are disabled, not removed; long text in its own box with an ellipsis; lists opened by a press are overlaid; row wrapping depends on panel width only. Details: `docs/spec/stability.md`.

### The three small controls are told apart by look (Akira, 2026-12-14, BTN2)
- Action button (raised, acts once) / toggle (accent fill + lit dot when on) / choice (three or more; ▾ tab; **a click opens the list to pick from and never switches the value by itself**). Components: `packages/ui-web/controls.js` (Swift: `UiButtonStyle`, `UiToggleStyle`, `UiChoiceButton`). Do not write new bare `<button>`s; use these. **Frameless policy B (2026-12-15, F01–F08)**: controls are frameless and fill-less at rest (a transparent 1px border keeps them from moving); affordance = text-colour hierarchy, hover fill, a 2px focus ring, and ▾ / ⋯ glyphs; a toggle fills when ON; hit target 24px+. Icons are self-drawn 15px / 1px line (`icons.js`, nothing third-party copied). Details and tests: `docs/spec/controls.md`, `scripts/ui-web-controls.mjs`.
- Re-read this section before working, and quote it when instructing others.
- Commands: `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `tools/check-core-neutral.sh`.
