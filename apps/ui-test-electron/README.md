# ui-core Test (Electron shell) / ui-core テストアプリ（Electron の殻）

[日本語](#日本語) | [English](#english)

## 日本語
`apps/ui-test`（UI テスト用アプリ）を Mac・Windows のアプリとして包む殻。核（`crates/`）と ui-web には Electron を入れない（基盤とアプリの境界）。ページ本体は `apps/ui-test/index.html` の 1 つだけで、`npm run prepare-app` が `app/` にコピーする（git には入れない）。
- 起動: `npm install && npm start`（Dock・タスクバーに出る）。
- 窓なしの自動確認: `npm run smoke`（窓を出さず、実際の入力で上下・左右の分割線とログ高さのドラッグを確かめ、`SMOKE {...}` を 1 行出して終了コード 0/1）。
- 配布物: `npm run dist`（Mac は zip・dmg、Windows は zip・portable）。CI（`.github/workflows/ui-test-app.yml`）が作る。署名はしていない（試験用）。

## English
An Electron shell that wraps `apps/ui-test` as a Mac / Windows app. The core (`crates/`) and ui-web never depend on Electron (base/app boundary). The page itself is the single `apps/ui-test/index.html`; `npm run prepare-app` copies it into `app/` (not committed).
- Run: `npm install && npm start` (shows in the Dock / taskbar).
- Windowless check: `npm run smoke` (hidden window, real input events drag the vertical and horizontal dividers and the log height; prints one `SMOKE {...}` line; exit code 0/1).
- Builds: `npm run dist` (Mac zip + dmg, Windows zip + portable), made by CI (`.github/workflows/ui-test-app.yml`). Unsigned (test builds).
