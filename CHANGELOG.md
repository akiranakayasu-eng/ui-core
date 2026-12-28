# Changelog

[日本語](#日本語) | [English](#english)

## 日本語
### 0.28.1
- ui-web: パネルの種類を変えたとき（見出しのアイコンの一覧、タブの右クリック、元に戻す）、見出しだけが替わって中身が前の種類のまま残っていたのを直した。中身をタブの id だけで覚えていて、`setKind` は id を変えないため。種類が違えば前の中身を片づけて（dispose）新しい中身を作る。試験 `test-render.mjs` と `scripts/ui-web-setkind.mjs`（見出しと中身が替わる、座標は不変）。コアの変更なし。
### 0.28.0
- ui-web: 「Add panel」のパネル一覧を、システムの選択ポップアップでなく自前の一覧にした。各項目の左にパネル見出しと同じ白黒アイコン（登録情報の `icon`）を付け、文字の書体・大きさ・太さ・色もパネル見出しのタイトルと同じ。「すでに開いています」の項目は、文字もアイコンも同じ薄い灰色のまま選べない。項目の高さはそろい、押す前後で他は動かない。元の `<select class="uw-add">` は値の受け渡し用に残し、表示しない（試験 `scripts/ui-web-addpick.mjs`）。コアの変更なし。
### 0.27.1
- CI: GitHub Actions の分を減らした（予算 $0）。PR は Linux のみ、macOS・Windows のジョブ（xcframework、ui-test-app の build）は main とタグへの push だけ、docs・画像だけの変更では動かさない、同じブランチの古い実行は止める、cargo キャッシュ。中立検査（`tools/check-core-neutral.sh`）は Linux の test ジョブに残した。コードの変更なし。
### 0.27.0
- ui-web: パネルを畳むとき、畳まれる向きへ縮みながら薄くなる残像（180ms）を出す。重ね表示だけで、ほかのパネルは動かず、畳んだあとの配置は今まで通り（試験 `scripts/ui-web-foldtrail.mjs`）。OS の「視差効果を減らす」、祖先の `data-uw-motion="off"`、`createRenderer({ foldTrail: false })` / `setFoldTrail(false)` で切れる。
- ui-web: パネル・操作のアイコンをモノクロ（グレースケール）にした。絵文字アイコンの色相は出ない（階調は残る）。ライト・ダークとも、大きさと位置は変わらない。コアの変更なし。
### 0.26.0
- ui-web: 開いたパネルの折りたたみは、タブ列の先頭の「▾」を囲む 24px 角の箱だけにした。選んでいるタブの名前を押しても畳まない（誤操作で閉じるのを防ぐ。Akira さん依頼）。Ctrl/Cmd+クリックは▾の箱で他をすべて畳む。畳んだ帯は今まで通りどこを押しても開く。箱の位置・大きさはホバー・押下で動かない。狭いエリアでは先頭のタブが先に省略表示になる。コアの変更なし。
### 0.25.0
- ui-web: 閉じた選択欄（choice）が横に広がったとき、文字を先頭（左）に、▾ を末尾（右）に置く（中央寄りで左が空く問題を直す）。コアの変更なし。
### 0.24.0
- ui-web: 選択肢の一覧（choice の pull-down）は、✓ を選ばれた行の右側だけに出す。全行の左にあった ✓ 用の空き列をなくした（Akira さん指摘「左がこんなに空いているのか」）。
### 0.23.0
- ui-web: パネルが `tabNote(ctx)`（文字列）と `tabNoteChars`（幅、ch）を渡すと、そのパネルのタブのすぐ右（タブ列の中）に、等幅・1 行の短い文字を出す（アプリの版・リビジョン表示などの用途）。幅は `tabNoteChars` で確保され、文字が変わってもタブは動かない。空文字なら消える。`refreshPanelActions()` で更新。試験 `scripts/ui-web-tabnote.mjs`（1280 / 700 / 420px）。コアの変更なし。（Bubble Display / nodebase の依頼）
### 0.22.3
- ui-web: 選択中のタブの中に、領域が開いている（▾）か畳まれている（▸、縦の帯では ▴ を回して ▸ に見える）かの印を出す（Akira さん 2026-12-17「タブが閉じたときに閉じたことがわかるように。> とかつけてよいが、タブの中かな」）。印は幅を固定した箱なので、畳んでもタブの長さは変わらない。分割線（境界）には、マウスを載せる前から薄いつまみを出す（hover・ドラッグで濃くなる。既存の隙間の中なので何も動かない）。保存形式は変わらない。
### 0.22.2
- ui-web: ⋯ メニューに「すべて開く」（畳んだ領域があるときだけ）。Ctrl+クリックで他をすべて畳んだあと、1 回で全部を開き直せる（第三者の点検 A12）。保存形式は変わらない。
### 0.22.1
- ui-web: 畳んだ帯へのドロップ（Akira さん 2026-12-17「縦に閉じたあと、timeline や header をその縦並びに追加できない」）。畳んだ帯は全体がタブ行で、落としてもその帯のタブになるだけだった。帯の両端 40%（縦の帯なら左右、横の帯なら上下）に落とすと、運んだタブが隣に畳んだ新しい帯として並ぶ。中央 20% は従来どおりその帯のタブになる。保存形式は変わらない。
### 0.22.0
- ui-web: 登録の `pin: true`（Library・Inspector など）。ほかの領域を畳んでも、この領域は畳む前の幅・高さのままで、空いた場所は固定でない隣（Canvas）が取る。開き直す（または配置を変える）と比率に戻り、元の位置に戻る（第三者の点検 A4）。
- ui-web: タブを領域の端へドロップするとき、領域と運ぶパネルがそれぞれ登録の最小の大きさを保てないなら、その端はドロップ先にならない（Header が潰れる、幅の要る Timeline が細い欄に入る、を防ぐ。中央はそのまま、A7・A8）。保存形式は変わらない。
### 0.21.1
- ui-web: パネルの種類のメニュー（タブ行の左の ▾）は、選べる別の種類があるときだけ出す。1 つしか開けない種類がすべて開いていて選べるものが無いときは出さない（以前は「すでに開いています」が並ぶだけの飾りだった、第三者の点検 A9）。保存形式は変わらない。
### 0.21.0
- ui-web: 畳む操作を 1 つにした（Akira さん 2026-12-16「タブクリックで閉じるのでは？そうすると < とかいらなくなるか」）。選択中のタブをクリックすると領域が畳まれ（Ctrl/Cmd+クリックは他をすべて畳む）、畳んだ帯はどこをクリックしても開く。別のタブをクリックしたときは選ぶだけ。タブ行の畳むボタン（< >）と、空白のダブルクリックで畳む操作は廃止（⋯ メニューの「折りたたむ」は残る）。タブのダブルクリック（最大化）と衝突しないよう、畳みはクリックの 250ms 後に行う（Ctrl+クリックは即時）。タブの行の高さはボタンの有無によらず 25px で同じ。保存形式は変わらない。
### 0.20.1
- ui-web: 0.20.0 で 20px にしたタブの行のボタンを 24px に戻す（押せる高さ 24px 以上の規則と両立）。行の高さは 1 つの値のまま、以前の約 29px から約 25px。保存形式は変わらない。
### 0.20.0
- ui-web: パネル登録の `fixed: true`（上のメニューなど）: 隣の領域がすべて畳まれても、空いた場所を取らず元の大きさのまま、畳んだ帯はその直下に上から詰まる（以前は全部畳むと伸びて帯が下に寄った）。
- ui-web: タブの行の高さを狭くし、1 か所の値で決める（Akira さん 2026-12-16「タブのバーの高さはすべてもっと狭く」）。`--uw-header-h` を 24px から 22px（行の高さは約 29px から 22px）、行の中のボタン（畳む・パネルの操作・⋯）は新しい `--uw-tab-btn`（20px）。densityの compact / roomy も同じ 2 つの値で決まる。
- ui-web: 領域の最小の高さの下限を 96px から 48px（幅は 96px のまま）にし、パネルの登録（`minSize`）で決める。以前は下限が高く、いったん大きくした小さな領域（上のメニューなど）を元の大きさまで戻せなかった。保存形式は変わらない。
### 0.19.0
- ui-web: 横に畳んだ領域（上下に並ぶ領域）を、縦に畳んだ帯と同じ扱いにする（Akira さん 2026-12-16「縦も横も同じ扱い」）。畳んだ領域は `data-fold` が 'v'（横並び）か 'h'（上下並び）の細い帯になり、どちらも (1) 帯のどこをクリックしても 1 クリックで開く、(2) タイトルは先頭に寄せる、(3) カーソルは押せる形（横の帯は操作ボタンと ⋯ メニューを残す）。畳んだ帯のダブルクリックは、1 回開いたあとに畳み直さない。保存形式は変わらない。
### 0.18.2
- ui-web: 縦に畳んだ細い帯は、帯のどこをクリックしても開く（以前は文字の部分だけ、Akira さん 2026-12-16）。カーソルも押せる形になる。畳むボタン・タブは従来どおり。保存形式は変わらない。
### 0.18.1
- ui-web: 縦に畳んだ細い帯のタイトルを上合わせにする（Akira さん 2026-12-16）。回転をやめて上から下へ読む縦書きにし、畳むボタンのすぐ下から始まる。複数のタブは上から順に縦に並ぶ（以前は横に重なっていた）。保存形式は変わらない。
### 0.18.0
- ui-web: `extraItems` の各項目に `when(path, area)` を足せる（false を返す領域の ⋯ メニューには出ない）。ホストが「設定」など一部のパネルだけの項目を出すため。後方互換。
### 0.17.0
- ui-web: 横に並ぶパネルは、畳むと縦の細い帯（幅 `--uw-title`）になり、タイトルを 90 度回して縦書きで出す（Blender のサイドバー風）。帯のタイトルをクリックすると開く。縦に積んだ・幅いっぱいのパネルは今までどおり見出しの帯に畳む。`createRenderer({ foldDir: 'auto' | 'horizontal' })` と `renderer.setFoldDir()` で、いつでも見出しの帯に畳む（`horizontal`）にも切り替えられる。配置の保存形式は変わらない（畳みの向きは配置から決まる）。Akira さん 2026-12-14。
### 0.16.0
- ui-web / ui-swift: 枠なし B 案（Akira さん 2026-12-15、仕様 `Rerun取り込み仕様v0`）。(1) 枠の規則 F01〜F08: 操作部品は既定で枠なし・面なし（透明 1px 枠で位置不変）、ホバーで面（`--uw-control-hover`）、焦点は 2px リング、▾ ⋯ の記号を常に出す、トグルは ON で面、当たり判定 24px 以上。0.13.2 のボタンの枠と、0.14.0 の枠・影・OFF の枠線は廃止。(2) `--uw-*` の値: 文字 12.5/10.5/11px、アイコン 15px、操作 22/24px、行 24/20、上バー 36・ツールバー 28・見出し 24、余白 16/12/12/4、面を 3 段＋1px の区切りに（暗 #0d0d0d/#141414/#262626/#303030、明 #f2f2f2/#fafafa/#e6e6e6/#d0d0d0）。見出しの高さの既定は 24px（密度: 狭い 24、標準 24、広い 32。Swift も同じ）。(3) 自作の 15px アイコンセット `icons.js`（`createIcon`、19 種、線 1px・丸端・丸角・currentColor。外部のアイコンは複製しない）。折りたたみボタンがアイコンになる。Swift は `UiTheme.controlHover` を追加。選択式の「クリックで一覧」（0.14.1）は維持。試験 `scripts/ui-web-rerun.mjs`、`ui-web-controls.mjs` を枠なし用に更新。核の変更なし。
### 0.15.0
- 規則 STAB1（Akira さん 2026-12-15 の絶対ルール「ボタンを押して UI の場所が変わるのは失格」）を `docs/spec/stability.md` と AGENTS.md に追加。ui-web: 選択式（`createChoiceButton`）は最長の候補の幅を確保し、値を変えても幅が変わらない。画面試験への組み込みは次の版。方針 REG1（全部入りで登録し、既定は少数）を `docs/spec/registry.md` と AGENTS.md に追加（Akira さん承認）。
### 0.14.1
- ui-web / ui-swift: 選択式（3 種以上）は、クリックだけでは値が切り替わらない。クリック（または Alt+↓）で一覧が開き、そこから選ぶ（Akira さん 2026-12-14）。長押しの判定は廃止。フォーカス中の ↑↓ は順送りのまま。Swift の `UiChoiceButton` もタップで一覧を開く。AGENTS.md・`docs/spec/controls.md`・`scripts/ui-web-controls.mjs` を更新。核の変更なし。
### 0.14.0
- ui-web / ui-swift: 操作部品の 3 種（規則 BTN2）。`controls.js` に `createActionButton`（浮いた見た目・1 回動作）、`createToggleButton`（入で強調色の塗りとランプ、`aria-pressed`）、`createChoiceButton`（3 種以上。▾つき。クリックで順送り、長押し 0.45 秒か Alt+↓ で一覧）、`nextChoice`。すべて `data-kind` つき。新トークン `--uw-on-accent`（Swift は `UiTheme.onAccent`）。Swift は `UiToggleStyle`・`UiChoiceButton`（Alt+↓ は未対応）。試験アプリに 3 種の実例、試験 `scripts/ui-web-controls.mjs`、仕様 `docs/spec/controls.md`。核の変更なし。
### 0.13.2
- ui-web / ui-swift: パネルの操作ボタン（タブ行の ⤢・⇉・⌗ などの `.uw-pa`、⋯ とパネル種類のボタン、折りたたみ、⋯ メニューの各行 `.uw-act`）がボタンに見えるようにする。枠（`--uw-border-control`）と、周囲より明るい面（新トークン `--uw-button-bg`、Swift は `UiTheme.buttonFill`）、高さ 24px 以上、ホバー（枠がアクセント色）と押下（面が変わり 1px 沈む）の変化。Swift は `UiButtonStyle` を追加。核の変更なし。
### 0.13.1
- ui-web: 折りたたみボタンを足したことで、幅 768px の 4 タブの領域でタブ名が 4〜8px 切れた退行を直す。タブ名が切れるときは折りたたみボタンを隠す（⋯ メニューには残る）。十分に広がれば戻る。
### 0.13.0
- ui-web: 画面試験の指摘 5 点。(1) タブ列が窓の上端に近くても、タブをほかのタブの上へ落とすと並べ替えになる（窓の縁の「新しい領域」にならない）。(2) パネルの見出しの左端に、いつも見える折りたたみボタン ▾/▸。Ctrl/Cmd+クリックで他の領域をすべて畳む（すでに畳んでいれば全部開く）。(3) 操作部品（ボタン・選択・入力）の枠の色トークン `--uw-border-control`（面に対して 3:1 以上、コントラストテーマでは白／黒）。プリセットのボタンと選択に使う。(4) コマンドパレットの各項目に割り当てキー（`keys`）を表示し、キー名でも検索できる。(5) 試験アプリ: ` キー（Backquote）でポインタ下のパネルを最大化／元へ戻す、ボタンの枠を 3:1 に。
### 未リリース（Swift 描画部品・核の変更なし）
- ui-swift: SwiftUI の描画部品 `UiCoreUI`（第 1 段〜第 2 段）。配置の型、`UiLayoutStore`（全変更は `uiLayoutOp` 経由、パネルの Undo/Redo、閉じたタブの開き直し、最大化）、`UiLayoutView`（分割と区切りのドラッグ、タブ、タブのメニュー、タブのドラッグ移動と縁へのドロップ、操作ボタン列、言語、`UiTheme`）。共通の配置試験データ全件を Swift の Store でも通す。
### 0.12.1
- ui-web: 画面試験の指摘（コントラストと押す大きさ）。パネルの操作ボタンは最小 24px 四方（以前は 18px のことがあった）。使用中のプリセットの文字色をトークンの「選択中」の組（`--uw-accent-soft` 上に `--uw-active-text`）にし、ダークでも 4.5:1 を保つ。試験アプリの色（Clear ボタン、ヒント文字、履歴の現在行）も 4.5:1 以上に直し、明暗 2 テーマで「文字 4.5:1・ボタン 20px 以上」を CI で確認する。
### 0.12.0
- ui-web: 言語の切り替え。既定は英語。`data-uw-lang="en" | "ja" | "both"` を祖先に付けるか、`createRenderer({ lang })` / `renderer.setLang()` で切り替える（CSS が `.uw-ja` / `.uw-en` の片方を隠す。アプリ側 CSS の隠し規則は不要）。ツールチップ・aria-label・選択肢の文字は 1 言語だけ（以前は「日本語 / English」を連結）。「すでに開いています」の選択肢は言語ごとに正しく出る。パネル登録に `titleJa` / `titleEn`（無ければ `title`）。「パネルの種類」メニューの英語側は id でなくパネルの英語名。パレットとプリセットの既定の文言も言語に従う（標準プリセットの名前は `Standard`）。
- THIRD-PARTY.md: Swift 版（xcframework）が使う Rust クレートの一覧と、uniffi（MPL-2.0）の配布時の義務。CI の `scripts/third-party.mjs` が許可リストと照合。
### 0.11.0
- ui-web: デザイントークンを拡張（見た目の持ち主は ui-core 1 か所）。間隔 `--uw-space-1..5`（4・8・12・16・24px）、文字 `--uw-font-1..5`（11・12・13・15・18px）と行の高さ `--uw-line` / `--uw-line-tight`、角丸 `--uw-radius-lg`、影 `--uw-shadow-soft` / `--uw-shadow-deep`、枠 `--uw-border-w` / `--uw-border-w-strong` / `--uw-focus-w`、動き `--uw-dur-fast`(100ms) / `--uw-dur`(150ms) / `--uw-dur-slow`(250ms)（reduced-motion で 0ms）、状態色 `--uw-state-*`（hover・pressed・focus・selected・selected-text・disabled-opacity・error・error-bg）。既存の名前は変えていない。
- ui-web: 密度 `data-uw-density="compact" | "roomy"`（既定は標準）。テーマに高コントラスト `data-uw-theme="contrast"`（暗）/ `"contrast-light"` を追加。OS が「コントラストを上げる」のとき（`prefers-contrast: more`）でテーマ未指定なら自動で高コントラスト。
- 試験 `scripts/ui-web-tokens.mjs`（CI）: 4 テーマで文字 4.5:1・焦点 3:1（高コントラストは枠 7:1）、トークンの存在、3 密度で切れ・はみ出し無し、reduced-motion で動き 0、prefers-contrast。
### 0.10.2
- ui-web: 領域が狭いとき、操作ボタンよりタブ名を先に守る（ボタンが先に縮み、横スライドで届く。最低 1 個分は残す）。幅 768〜1600px でタブ名が省略される領域が減った。約 165px 未満の領域では、タブ名は省略記号になり、マウスを載せると全文が出る（仕様）。
### 0.10.1
- ui-web: 0.10.0 で、操作ボタンの無いパネルでも狭い領域（幅 153px）で見出しがはみ出した不具合を修正。操作ボタンが無いとき、その欄を丸ごと出さない（余白もすき間も無し）。タブ名の最小幅 4rem はボタンがあるときだけ。
### 0.10.0
- ui-web: パネルごとの操作ボタン。パネル登録に `actions(ctx)`（`{id, icon, ja, en, run, disabled?, why?, pressed?}` の配列）を足すと、表示中のタブの右（⋯ の左）にボタンが並ぶ。できない操作は灰色にして理由を出し、切り替えは `aria-pressed` で状態を示す。幅が足りないときはボタンだけが横にスライドする（ホイール、Shift+ホイール、Ctrl+ホイール。隠れた側に薄いフェード）。タブ名は動かない。`refreshPanelActions()` で再計算。
- ui-web: タブ見出しの空きをドラッグして、タブのまとまりごと動かす機能をやめた（動かすのはタブのドラッグだけ）。空きのダブルクリックで折りたたむ動作は残す。
- 試験アプリ: Viewport に Fit view / 四角を足す / 選択を消す / ヒント表示の切り替え。
### 0.9.0
- 配置の操作 `addTab {area, kind, id?}`: 領域の末尾にタブを足して表示（タブの複製・閉じたタブの開き直しに使う。必要な単独の種類、最大数に達した種類、使用済みの id は拒否）。試験データ 7 件、仕様 11。
- ui-web: パネルの Undo / Redo（`undoLayout()` / `redoLayout()` / `canUndoLayout` / `canRedoLayout`）。物体などのアプリ側の Undo とは別の履歴で、レンダラー経由とホストの `setLayout` の配置変更が対象（タブの切り替えは対象外、100 件まで）。`reopenClosedTab()` と、タブメニューの「このタブを複製」「閉じたタブを開き直す」。
- 試験アプリ: Edit メニューに Undo / Redo panel change（Ctrl+Alt+Z / Ctrl+Alt+Shift+Z）と Reopen closed tab。
### 0.8.0
- 配置の操作 `closeTab {area, index}`: タブを 1 枚だけ閉じる（最後の 1 枚ならパネルごと。必要な種類は拒否）。ui-web: タブの右クリック（メニューキー・Shift+F10 でも）メニュー（このタブを閉じる／ほかを閉じる／右側を閉じる／種類を変える／このタブを分けて表示／最大化）、タブの中ボタンで閉じる、タブのダブルクリックで最大化と元に戻す。できない項目は灰色にして理由を出す。
- 試験アプリ: Viewport が複数あるとき、数値欄のドラッグと四角のドラッグが全部の Viewport に逐次反映される。
### 0.7.0
- ui-web: 幅 640px 未満で一番外側の分割が中身の幅に広がり、Widgets のスライダーが右にはみ出す不具合を修正（全体の幅に収める）。
- ui-web（画面で確かめた不具合の修正）: 最大化（`setMaximized` / `maximized` / `onMaximize`、⋯ メニューの「最大化」。ほかの領域は隠すだけで中身は残る）。幅 640px 未満では領域を縦に並べて各領域を読める高さにし、ウィンドウをスクロール（以前は細い帯に潰れた）。コマンド検索 `createCommandPalette`（Ctrl/Cmd+Shift+P・Ctrl/Cmd+K・Ctrl/Cmd+P・F3、絞り込み・↑↓・Enter・Esc）。配置の自動復元 `createAutosave`。`prefers-reduced-motion` で動きを止める。境界ドラッグ: Ctrl/Cmd で 1/4・1/3・1/2・2/3・3/4 に吸着、Shift で揃った隣の境界も一緒に動く。試験アプリはこれらを使い、Ctrl+Space の最大化が画面に出る。
- ui-web: 配置のプリセット（`createPresets` / `createPresetBar`）。今の配置を名前を付けて保存、切り替え、上書き、名前変更、削除、ファイルへの書き出し・読み込み。標準の配置は常にあり、消せない。保存するのは配置だけ。試験アプリの上部に表示。
- 配置の操作 `dropTabWindow`: タブを、ウィンドウ全体の上下左右の端に沿った新しい領域として落とす（幅いっぱい／高さいっぱい。元の領域が空になれば消える）。ui-web: ドラッグ中に外周 16px 以内へ持っていくと、全体の 4 分の 1 の帯で落ち先を見せる。タブが 1 つの領域でも、見出しの空きをドラッグして動かせる。
- 試験アプリ: 数値欄のドラッグ中にビューポートの四角へ即反映。ビューポートの表示をホイールで拡大縮小、中ボタン／Space+ドラッグで移動、ダブルクリックで元に戻す。
### 0.6.0
- 配置の操作 `dropTab`: タブを（id を保ったまま）別の領域の縁に落として新しい領域にする。ui-web: タブのドラッグで領域の縁（新しい領域）・中央（タブとして入る）・境目（2 つの間に新しい領域）に落とせる。半透明の帯で落ち先を見せる。
- ui-web のメニュー: 見出しの種類ボタンは種類の一覧だけ（追加は「…」に 1 行 + 矢印 4 つ）。できない操作は灰色にして理由を文字で出す。横スクロールバーを出さない。
### 未リリース
- ui-web: 「パネルを追加」の向きの印を、新しいパネルが入る側を塗った四角（CSS 描画）にそろえた（右=右半分、左=左半分、下=下半分、上=上半分。以前は塗りの側が逆だった）。
- ui-web: 種類ボタンのメニューで、1 つしか持てない種類がすでに表示されているときは選べない（灰色＋理由）。場所の入れ替えはしない。どこかを閉じると選べる。パネルの移動はタブのドラッグ＆ドロップだけ。
- 数値欄を After Effects 準拠に: 数値（か名前）を左右ドラッグで変更（Shift=10 倍、Ctrl/Cmd/Alt=細かく。1 回のドラッグは Undo 1 回）、クリックで入力（Enter 確定、↑↓で増減）。`scrubValue` の Ctrl は「刻みに吸着」から「細かく」に変更。試験アプリの position は x・y の数値欄になった。
- 試験アプリ: History の「(initial)」を押すと最初の状態に戻る（ほかの行と同じ）。
- ui-web: スクロールの下限に余白（`--uw-scroll-end`、既定 1.5rem）。内容が領域より高いとき、最後の部品が枠に接しない。
- ui-web: 複数タブの領域は、見出し（タブ行）の空いた所をドラッグすると、タブの組ごと移動できる。他の領域の縁（新しい領域）・中央やタブ行（合流）・境目に落とせる。順番とタブ id は保たれる（1 タブずつの移動の連鎖）。
- ui-web: 折りたたんだ領域の隣の分割線をドラッグしても、領域が勝手に開かない（何も起きない）。
- ui-web: タブ行の空いた所をダブルクリックで折りたたみ／開くを切り替え。折りたたんだ領域だけの列は、隙間を残さず縮み、開いている隣が広がる。
- ui-web: 選択中の領域の青い枠を、見出しと本体の上に描く（以前は下になり、隣の領域との境で隠れた）。
- ui-web `widgets.js`: 数値欄の共通部品 `scrubValue`（ラベルの左右ドラッグ。Shift=10 倍、Alt=細かく、Ctrl=刻みに吸着）と `keyValue`（↑↓キーで増減）。試験アプリの Properties で使用（離したら 1 回の Undo）。
- ui-web: 分割線のダブルクリックで 50:50 に戻す。領域の右下の角をドラッグ: 内側へ＝その位置で分割、隣の領域へ＝結合。
- ui-web: 折りたたんだ領域はタブ行の大きさまで縮む。分割線のドラッグは、領域の最小の大きさ（登録の `minSize`、無ければ 96px）を守って止まる。
- ui-web: 狭い領域ではタブの文字を「…」で省略して領域内に収める（見出しの種類ボタンの分、行が詰まるため）。`scripts/ui-web-tab-fit.mjs` で確認。
- Swift: `UNIVERSAL=1 ./build.sh` と CI（`ui-swift.yml`）で Apple Silicon + Intel のユニバース版 xcframework（zip とチェックサム）を作る。
- `PanelDef` が任意の `title`・`icon`・`minSize` を読んで持つ（核は使わず、描画側が読む）。不正な `minSize` は拒否。
- 共通の試験データ `layout-vectors.json` の `text` 23 件を核の `validate` で流す。元の期待と核の規則が違う 5 件は `CORE_RULE` に核の答えを記録。
- Swift の束縛に持ち主つき履歴（`ui_history_*`）と操作（`ui_operator_*`）の 10 呼び出しを追加し、0.3.0 の試験データを通す。
- 履歴の置き場をスレッドごとから全スレッド共有に変更（Swift の別スレッドから呼んでも id が使える）。

### 0.5.0（追加のみ）
- 配置の操作 `split` に任意の `side`（`"before"` で新しい領域を左・上に、既定は右・下）。`splitTab`: 複数タブの領域から 1 つのタブを、タブ id を保ったまま隣の新しい領域へ分けて出す（`join` の逆）。
- ui-web: 見た目を作り直し（設計値 `--uw-*` に集約、ダーク・ライトを `data-uw-theme` で切り替え、ホバー・選択・分割線の掴みやすさ、タブの下線、ヘッダーのアイコン）。見出しの「種類ボタン」でパネルの種類をその場で切り替え。「パネルを追加」を右・下に加えて左・上にも。「このタブを分けて出す」。`core.canLayoutOp`（試しに通して許可を調べる）。パネルは任意の `icon` を渡せる。

### 0.4.1（修正）
- `close` が、領域を閉じると `minInstances` を下回る種類を持つときは拒否する（これまでは「最小 1・最大 1」の種類だけ）。
- `split` が、登録の `maxInstances` に達した種類の追加も拒否する（これまでは「最小 1・最大 1」の種類だけ拒否し、`setKind` と食い違っていた）。

### 0.4.0（追加のみ）
- 配置の操作 `setKind`: 開いたパネルの種類を、タブ id を保ったまま入れ替える（Blender のエディタ種類の切り替え）。単一の種類・未登録の種類・最大数に達した種類は拒否（null）。

### 0.3.0（追加のみ）
- 1 本の Undo: 段に持ち主（`owner`）。捨てた段を返す `push`、`fail`、`remove_owner`。状態を持つ wasm 入口 `ui_history_*`。
- 操作の登録: `ui_operator_available`、`ui_operator_finish`。
- `ui_validate` に任意の `context`。poll が偽の種類のタブを `hidden:<タブ id>` として報告（配置は変えない）。
- キーのタブ振り分けの試験データ（`tab:`・`kind:`・`global`）。文脈の `time`・`playback`（ホストが書く唯一の時計）の試験データ。
### 0.2.0（破壊的: 配置の版 2）
- タブに安定 id（`{id, kind}`）。配置の版を 2 に。`migrate` が版 1 を版 2 にする（id は描画順に t1, t2 …）。すべての操作が id を保つ。`split` は `id` を受け取れる（無ければ核が振る。重複は拒否）。
- 登録に無い kind のタブを捨てずに残す（`unknown-kind:<kind>` を記す）。これまでは配置全体を標準に戻していた。
- 版 1 で呼ぶ wasm の入口は版 1 で答える。`contract/schema/` に JSON Schema（配置 v2・パネル定義・プロパティ記述・context）を置いた。
- 取り込み側: 配置を版 2 として保存する。タブごとの状態は `app.<appId>.spaces[タブ id]` に。

### 未リリース
- ライセンスを MIT または Apache-2.0 に決め、LICENSE-MIT・LICENSE-APACHE を追加（Cargo.toml の `UNLICENSED` を置き換え）。
- Swift 用の UniFFI 束縛（`crates/ui-core-uniffi`）と Swift パッケージ（`packages/ui-swift`）を追加。wasm と同じ 9 つの呼び出し（JSON 入出力）。

### 0.1.1（確認の指摘を反映）
- 新しすぎる版の配置を黙って上書きしない: `ui_migrate` を wasm と ui-web（`loadLayout`、`tooNew`）に出した。
- `split` は未登録の kind を拒否。`join` は a/b 以外の path を拒否（panic の修正）。wasm の入口は数値・文字の欠け・型違い・負数・小数を拒否する。
- 核の操作に `activate`（タブの切り替え）を追加。`ui_kinds`（poll が真の種類）を追加。kind の id を検査する。
- ui-web は分割線・タブ切り替えでパネルの中身を作り直さない。試験データに `layout-extra-vectors.json`（activate、拒否、migrate、入力の誤り）。試験データのパネル名を中立の語に。禁止語検査を packages・scripts にも。
- 未対応（0.2 以降）: `minSize` 違反の警告、`validate` の context、`maximize`、`text` 読み込み 23 件の厳しい読み込み、分割・結合・移動・swap の画面。

### 0.1.0
- 核: 配置の木の操作、パネル登録と検証、キーマップ、条件式、プロパティ記述、Undo 履歴。共通の試験データ 6 種を Rust と wasm の両方で通す。
- wasm 入口: `ui_layout_op` `ui_prop` `ui_expr` `ui_keymap` `ui_history` `ui_validate` `ui_version`。
- 配置 JSON の版は 1。`migrate` が新しすぎる版を `too-new` で拒否する（移行する旧版はまだ無い）。
- 境界ルール（AGENTS.md、禁止語検査）と組み込み仕様（docs/spec/embedding.md）。
- アプリは版を固定して取り込む。互換が切れる変更は major を上げ、ここに移行手順を書く。

## English
### 0.28.1
- ui-web: changing a panel's kind (header icon list, tab context menu, undo) renamed the header but left the previous kind's contents in place, because contents were keyed by the tab id only and `setKind` keeps the id. Contents of another kind are now disposed and the new kind is mounted. Tests: `test-render.mjs` and `scripts/ui-web-setkind.mjs` (header and contents both change, positions do not). No core change.
### 0.28.0
- ui-web: the "Add panel" list is now drawn by ui-web instead of the system popup. Each row has the same monochrome icon as the panel header (the registered `icon`) and the header title's type (family, size, weight, colour). Rows for panels that are "already open" keep the same faint grey, icon included, and cannot be chosen. Row heights are equal and nothing else moves. The native `<select class="uw-add">` stays as the hidden value carrier (test `scripts/ui-web-addpick.mjs`). No core change.
### 0.27.1
- CI: fewer paid GitHub Actions minutes (budget $0). PRs run on Linux only; the macOS / Windows jobs (xcframework, ui-test-app build) run only on pushes to main and tags; docs/picture-only changes start nothing; older runs of the same branch are cancelled; cargo is cached. The neutrality check (`tools/check-core-neutral.sh`) stays in the Linux test job. No code change.
### 0.27.0
- ui-web: when an area folds, a faint afterimage (180ms) shrinks toward the strip it became, showing which way it went. Overlay only: no other panel moves and the layout afterwards is unchanged (test `scripts/ui-web-foldtrail.mjs`). Off for the OS reduced-motion setting, an ancestor `data-uw-motion="off"`, `createRenderer({ foldTrail: false })` / `setFoldTrail(false)`.
- ui-web: panel and action icons are monochrome (greyscale): colour emoji icons keep their shading but show no hue, in light and dark; size and position are unchanged. No core change.
### 0.26.0
- ui-web: an open area now folds only from a 24px box around ▾ at the start of its tab row. Clicking the selected tab's title no longer folds (prevents accidental closing; requested by Akira). Ctrl/Cmd+click on the ▾ box folds all other areas. A folded strip still opens on any click. The box never moves on hover or press. In very narrow areas the first tab ellipsizes first. No core change.
### 0.25.0
- ui-web: when a closed choice control is wider than its text, the label sits at the start and ▾ at the end (it drifted to the middle and left a gap). No core change.
### 0.24.0
- ui-web: the choice list shows its ✓ only on the chosen row, after the label. The empty tick column on the left of every row is gone.
### 0.23.0
- ui-web: a panel may give `tabNote(ctx)` (a string) and `tabNoteChars` (width in ch): a short one-line monospaced text drawn right after that panel's tabs, inside the tab list (for an app's version / revision). The width is reserved by `tabNoteChars`, so changing text never moves the tabs; an empty string hides it. Refresh with `refreshPanelActions()`. Test `scripts/ui-web-tabnote.mjs` (1280 / 700 / 420px). No core change. (Requested by Bubble Display / nodebase.)
### 0.22.3
- ui-web: the selected tab now shows inside itself whether its area is open (▾) or folded (▸; in a vertical strip ▴, which reads as ▸ once rotated) (Akira, 2026-12-17: show that a tab has folded, with > or similar, inside the tab). The mark is a fixed-size box, so the tab keeps its length when it folds. Dividers show a faint grip before the pointer arrives (stronger on hover / drag); it lives in the existing gap, so nothing moves. Storage format unchanged.
### 0.22.2
- ui-web: "Expand all" in the ⋯ menu (shown only while some area is folded): after Ctrl+click folded everything else, one click opens them all again (third-party check A12). Storage format unchanged.
### 0.22.1
- ui-web: dropping on a folded strip (Akira, 2026-12-17: after folding vertically, Timeline / Header could not be added to the lineup). A folded strip is all tab row, so a drop only made the tab one more tab of that strip. Dropping on the outer 40% of either side (left/right of a column, top/bottom of a row) now puts the dragged tab beside it as a new folded strip; the middle 20% still joins the strip as a tab. Storage format unchanged.
### 0.22.0
- ui-web: registry `pin: true` (Library, Inspector, ...). When another area folds, a pinned area keeps the width / height it had before the fold and the freed room goes to the unpinned neighbour (Canvas); unfolding (or any other layout change) lets the ratios decide again, so everything returns to its place (third-party check A4).
- ui-web: dropping a tab on an area edge is only a target when the area and the dragged panel can both keep their registry minimum size (stops the Header being squashed and a wide Timeline entering a narrow column); the centre is unchanged (A7, A8). The saved format is unchanged.
### 0.21.1
- ui-web: the panel-type menu (the ▾ at the left of the tab row) shows only when another type can be picked; when every single-instance type is already open and nothing is choosable it is hidden (before it was a list of "already open" entries only; third-party check A9). The saved format is unchanged.
### 0.21.0
- ui-web: one way to fold (Akira 2026-12-16: "click the tab to close? then the < is not needed"). Clicking the selected tab folds its area (Ctrl/Cmd+click folds all others); a folded strip opens on a click anywhere; clicking another tab only selects. The fold button (< >) in the tab row and the double-click on the empty row are gone (the ⋯ menu entry "Collapse" stays). The fold waits 250ms so it does not clash with double-click-to-maximize on a tab (Ctrl+click is immediate). Every tab row is 25px whether or not it has buttons. The saved format is unchanged.
### 0.20.1
- ui-web: the tab-row buttons are 24px again (they were 20px in 0.20.0), keeping the 24px hit-target rule; the row stays one value, ~25px instead of ~29px. The saved format is unchanged.
### 0.20.0
- ui-web: registry `fixed: true` (a top menu): when its neighbours are all folded it keeps its size instead of taking the freed space, and the folded strips pack right under it from the top (before, folding everything stretched it and pushed the strips to the bottom).
- ui-web: the tab row is narrower and set in one place (Akira 2026-12-16): `--uw-header-h` 24px → 22px (the row itself ~29px → 22px); the buttons in the row (fold, panel actions, ⋯) use the new `--uw-tab-btn` (20px). compact / roomy density set the same two values.
- ui-web: the floor for an area's minimum height is 48px instead of 96px (width stays 96px); the registry `minSize` decides. Before, a small area (a top menu) that was made larger could not be shrunk back to its original size. The saved format is unchanged.
### 0.19.0
- ui-web: an area folded in a row (above / below another one) is now treated exactly like one folded in a column (Akira 2026-12-16: "vertical and horizontal behave the same"). A folded area is a thin strip with `data-fold` 'v' (side by side) or 'h' (stacked), and both (1) open on a single click anywhere on the strip, (2) start the title at the front, (3) show a pointer cursor (a folded row keeps its action buttons and ⋯ menu). A double click on a folded strip no longer folds it again after opening it. The saved layout format is unchanged.
### 0.18.2
- ui-web: a vertically folded strip now opens on a click anywhere on it (it used to be the title text only; Akira 2026-12-16). The cursor shows it is clickable. The fold button and tabs work as before. The saved layout format is unchanged.
### 0.18.1
- ui-web: the title in a vertically folded strip is now top-aligned (Akira 2026-12-16). The 180-degree rotation is gone: the text reads top to bottom and starts right under the fold button. Several tabs now stack vertically from the top (they used to overlap side by side). The saved layout format is unchanged.
### 0.18.0
- ui-web: each `extraItems` entry can carry `when(path, area)`; areas for which it returns false do not show the item in their ⋯ menu (host actions for only some panels, e.g. a panel-settings entry). Backward compatible.
### 0.17.0
- ui-web: an area beside another one now folds to a narrow vertical strip (width `--uw-title`) with its title turned 90 degrees (Blender-sidebar style); clicking the title in the strip opens it. Stacked or full-width areas fold to their header bar as before. `createRenderer({ foldDir: 'auto' | 'horizontal' })` and `renderer.setFoldDir()` switch to always folding to the header bar (`horizontal`). The saved layout format is unchanged (the fold direction follows from the layout). Akira 2026-12-14.
### 0.16.0
- ui-web / ui-swift: frameless policy B (Akira 2026-12-15, spec `Rerun取り込み仕様v0`). (1) Frame rules F01–F08: controls are frameless and fill-less at rest (a transparent 1px border keeps them still), a hover fill (`--uw-control-hover`), a 2px focus ring, always-visible ▾ / ⋯ glyphs, a toggle fills when ON, hit target 24px+. The 0.13.2 button outlines and the 0.14.0 outline, shadow and OFF outline are gone. (2) `--uw-*` values: type 12.5/10.5/11px, icon 15px, control 22/24px, rows 24/20, bar 36, toolbar 28, heading 24, padding 16/12/12/4, three surfaces plus a 1px divider (dark #0d0d0d/#141414/#262626/#303030, light #f2f2f2/#fafafa/#e6e6e6/#d0d0d0). The default heading height is 24px (density: compact 24, standard 24, roomy 32; Swift too). (3) A self-drawn 15px icon set `icons.js` (`createIcon`, 19 icons, 1px line, round caps and joins, currentColor; no third-party icons copied); the fold button now uses icons. Swift adds `UiTheme.controlHover`. The 0.14.1 "a click opens the list" rule is kept. Tests: `scripts/ui-web-rerun.mjs`; `ui-web-controls.mjs` updated for frameless. No core change.
### 0.15.0
- Rule STAB1 (Akira, 2026-12-15, hard rule: "a UI whose places change when you press a button is a failed UI") added to `docs/spec/stability.md` and AGENTS.md. ui-web: `createChoiceButton` reserves the width of the longest option so changing the value never changes its width. The browser-test check comes in the next version. Policy REG1 (register everything, show a few by default) added to `docs/spec/registry.md` and AGENTS.md (approved by Akira).
### 0.14.1
- ui-web / ui-swift: a choice (three or more) no longer switches its value on a click. A click (or Alt+↓) opens the list and you pick from it (Akira, 2026-12-14); the hold timer is gone. ↑/↓ on the focused button still step. Swift's `UiChoiceButton` opens its list on tap too. AGENTS.md, `docs/spec/controls.md` and `scripts/ui-web-controls.mjs` updated. No core change.
### 0.14.0
- ui-web / ui-swift: the three small controls (rule BTN2). `controls.js` adds `createActionButton` (raised, acts once), `createToggleButton` (accent fill and a lit dot when on, `aria-pressed`), `createChoiceButton` (three or more; ▾ tab; a click steps, holding 0.45 s or Alt+↓ opens the list) and `nextChoice`; all carry `data-kind`. New token `--uw-on-accent` (Swift `UiTheme.onAccent`). Swift adds `UiToggleStyle` and `UiChoiceButton` (no Alt+↓ yet). The test app shows all three, tested by `scripts/ui-web-controls.mjs`; spec in `docs/spec/controls.md`. No core change.
### 0.13.2
- ui-web / ui-swift: panel buttons now look like buttons: the tab-row actions (`.uw-pa`, e.g. ⤢ ⇉ ⌗), the ⋯ and panel-type buttons, the fold button and every row of the ⋯ menu (`.uw-act`) get an outline (`--uw-border-control`), a face lighter than its surroundings (new token `--uw-button-bg`; Swift `UiTheme.buttonFill`), a height of at least 24px, and visible hover (accent outline) and press (face changes, sinks 1px) states. Swift adds `UiButtonStyle`. No core change.
### 0.13.1
- ui-web: fixes a regression from the fold button where four tab names were clipped by 4-8px at 768px. The fold button now yields (it stays in the ⋯ menu) as soon as a tab name would be clipped, and returns once there is clear room.
### 0.13.0
- ui-web: five fixes from screen tests. (1) Dropping a tab on another tab reorders even when the tab row sits near the window's top edge (it no longer becomes a new window-edge area). (2) An always-visible fold button ▾/▸ at the start of each panel header; Ctrl/Cmd+click folds all other areas (or unfolds them all when already folded). (3) A control-outline token `--uw-border-control` (at least 3:1 against the surface; white/black in the contrast themes), used by preset buttons and selects. (4) The command palette shows each command's keys (`keys`) and can search by them. (5) Test app: the ` key (Backquote) maximizes / restores the panel under the pointer; button outlines at 3:1.
### Unreleased (Swift renderer; no core change)
- ui-swift: the SwiftUI renderer `UiCoreUI` (stages 1-2): layout types, `UiLayoutStore` (every change through `uiLayoutOp`, panel Undo/Redo, reopen closed tab, maximize), `UiLayoutView` (splits with draggable dividers, tabs, tab menu, drag a tab to another area or an edge, action buttons, language, `UiTheme`). Every shared layout vector also passes through the Swift store.
### 0.12.1
- ui-web: fixes from the screen test (contrast and target size). Panel action buttons are at least 24px square (they could be 18px). The active preset uses the token pair for "selected" (`--uw-active-text` on `--uw-accent-soft`), keeping 4.5:1 in dark too. The test app's colours (Clear button, hint text, current history row) now meet 4.5:1, and CI checks "text 4.5:1, buttons at least 20px" in both light and dark.
### 0.12.0
- ui-web: language switch, English by default. Set `data-uw-lang="en" | "ja" | "both"` on an ancestor, or use `createRenderer({ lang })` / `renderer.setLang()` (the CSS hides one of `.uw-ja` / `.uw-en`; apps no longer need their own hiding rule). Tooltips, aria-labels and `<option>` texts are one language only (they used to join "日本語 / English"). The "already open" option reads correctly per language. Panels may provide `titleJa` / `titleEn` (falling back to `title`). The English side of the "Panel type" menu shows the panel's English name, not its id. Palette and preset defaults follow the language (the standard preset is named `Standard`).
- THIRD-PARTY.md: the Rust crates behind the Swift build (xcframework) and the obligations of uniffi (MPL-2.0) when distributing. CI's `scripts/third-party.mjs` checks them against an allow list.
### 0.11.0
- ui-web: extended design tokens (ui-core is the single owner of the look). Spacing `--uw-space-1..5` (4/8/12/16/24px), type `--uw-font-1..5` (11/12/13/15/18px) with `--uw-line` / `--uw-line-tight`, `--uw-radius-lg`, `--uw-shadow-soft` / `--uw-shadow-deep`, borders `--uw-border-w` / `--uw-border-w-strong` / `--uw-focus-w`, motion `--uw-dur-fast` (100ms) / `--uw-dur` (150ms) / `--uw-dur-slow` (250ms) (0ms under reduced motion), state colours `--uw-state-*` (hover, pressed, focus, selected, selected-text, disabled-opacity, error, error-bg). Existing names are unchanged.
- ui-web: density `data-uw-density="compact" | "roomy"` (default is standard). High-contrast themes `data-uw-theme="contrast"` (dark) / `"contrast-light"`; with `prefers-contrast: more` and no forced theme the high-contrast set applies automatically.
- Test `scripts/ui-web-tokens.mjs` (CI): 4 themes keep text 4.5:1 and focus 3:1 (contrast themes also borders 7:1), tokens exist, 3 densities without clipping or overflow, motion 0 under reduced motion, prefers-contrast.
### 0.10.2
- ui-web: in narrow areas the tab names are protected before the action buttons (buttons shrink first and stay reachable by sideways scroll; at least one button width remains). Fewer ellipsized tab names at 768-1600px. Below about 165px an area still shortens names with an ellipsis (tooltip shows the full name; by design).
### 0.10.1
- ui-web: fixed 0.10.0 making headers of panels without actions overflow in narrow areas (153px). With no actions the column is not rendered at all (no margin, no gap); the 4rem tab-list minimum applies only when buttons exist.
### 0.10.0
- ui-web: per-panel action buttons. A panel registration may provide `actions(ctx)` (array of `{id, icon, ja, en, run, disabled?, why?, pressed?}`); the buttons sit to the right of the shown tab, left of ⋯. Unavailable actions are greyed with a reason; toggles show state via `aria-pressed`. When there is not enough width only the buttons slide sideways (wheel, Shift+wheel, Ctrl+wheel, with a faint fade at the hidden side); tab names stay put. `refreshPanelActions()` recomputes them.
- ui-web: removed dragging the empty part of the tab row to move the whole tab set (only tabs drag now). Double-clicking the empty part still folds the area.
- Test app: Viewport actions Fit view / Add rectangle / Delete selected / Show hints toggle.
### 0.9.0
- New layout op `addTab {area, kind, id?}`: append a tab to an area and show it (duplicate a tab, reopen a closed one; refused for required single kinds, kinds at their maximum, used ids). 7 vectors, spec item 11.
- ui-web: panel Undo / Redo (`undoLayout()` / `redoLayout()` / `canUndoLayout` / `canRedoLayout`), a history separate from the app's own Undo, covering layout changes made through the renderer and the host's `setLayout` (switching the shown tab is not recorded; 100 steps). `reopenClosedTab()` and the tab menu items "Duplicate tab" / "Reopen closed tab".
- Test app: Edit menu gets Undo / Redo panel change (Ctrl+Alt+Z / Ctrl+Alt+Shift+Z) and Reopen closed tab.
### 0.8.0
- New layout op `closeTab {area, index}`: close a single tab (the whole area when it was the last one; required kinds are refused). ui-web: tab right-click menu (also the menu key / Shift+F10): close tab, close others, close tabs to the right, change type, move this tab out beside, maximize; middle click closes a tab; double click on a tab maximizes / restores its area. Refused items are greyed with the reason.
- Test app: with several Viewports, number-field scrubbing and square dragging update every Viewport live.
### 0.7.0
- ui-web: fixed the outermost split growing to its content width below 640px (Widgets sliders stuck out on the right); it now fits the window.
- ui-web (fixes found by operating it on screen): maximize (`setMaximized` / `maximized` / `onMaximize`, "Maximize" in the ⋯ menu; the other areas are only hidden, their contents stay). Below 640px wide the areas stack in one column, each a readable height, and the window scrolls (they used to collapse into thin strips). Command palette `createCommandPalette` (Ctrl/Cmd+Shift+P, Ctrl/Cmd+K, Ctrl/Cmd+P, F3; filter, ↑↓, Enter, Esc). Layout auto-restore `createAutosave`. `prefers-reduced-motion` stops transitions. Divider drag: Ctrl/Cmd snaps to 1/4, 1/3, 1/2, 2/3, 3/4; Shift moves the aligned neighbouring dividers too. The test app uses all of these; Ctrl+Space now shows on screen.
- ui-web: layout presets (`createPresets` / `createPresetBar`): save the current layout under a name, switch, overwrite, rename, delete, export to / import from a file. The standard layout is always there and cannot be deleted. Only layouts are stored. Shown at the top of the test app.
- New layout op `dropTabWindow`: drop a tab as a new area along a whole window edge (full width / full height; the source area disappears if emptied). ui-web: while dragging, within 16px of the outer border a quarter-window band shows the target. A one-tab area can also be moved by dragging the empty part of its tab bar.
- Test app: the viewport rectangle follows number scrubbing live; viewport zoom (wheel), pan (middle button / Space+drag), double-click to reset.
### 0.6.0
- New layout op `dropTab`: drop a tab (id kept) on the edge of another area to make a new area. ui-web: drag a tab onto an area edge (new area), the centre (joins as a tab) or a divider (new area between the neighbours); a translucent band shows the target.
- ui-web menus: the header type button only lists panel types (add lives in ⋯ as one row with four arrow buttons). Refused actions are greyed out with the reason in text. No horizontal scrollbar.
### Unreleased
- ui-web: the "add panel" direction icons are now a box with the side where the new panel goes filled (drawn in CSS: right = right half, left = left half, below = lower half, above = upper half; the filled side used to be reversed).
- ui-web: in the panel-type menu, a once-only kind that is already shown cannot be chosen (greyed out with a reason); no swapping of places. Close it somewhere first. Panels move only by dragging tabs.
- Number fields follow After Effects: drag the number (or its name) sideways to change it (Shift = 10x, Ctrl / Cmd / Alt = 0.1x; one drag = one undo step), click to type (Enter commits, Up / Down step). `scrubValue`'s Ctrl changed from "snap" to "fine". The test app's position is now x / y number fields.
- Test app: clicking "(initial)" in History goes back to the first state (like the other rows).
- ui-web: room at the end of the scroll (`--uw-scroll-end`, default 1.5rem) so the last control no longer touches the panel edge.
- ui-web: an area with several tabs can be dragged by the empty part of its tab bar to move the whole set of tabs: onto another area's edge (new area), centre or tab bar (merge) or onto a divider. Order and tab ids are kept (a chain of single-tab moves).
- ui-web: dragging a divider next to a folded area no longer opens it (nothing happens).
- ui-web: double-click on the empty part of the tab bar to fold / unfold. A column made only of folded areas shrinks (no empty gap) and the open neighbour grows.
- ui-web: the blue frame of the active area is drawn on top of its header and body (it used to sit underneath and was hidden at the border to neighbours).
- ui-web `widgets.js`: shared number-field helpers `scrubValue` (drag the label sideways; Shift = 10x, Alt = finer, Ctrl = snap to steps) and `keyValue` (Up / Down keys). Used by the test app's Properties (one undo step on release).
- ui-web: double-click a divider to reset it to 50:50. Drag an area's bottom-right corner: inward = split there, into the neighbouring area = join.
- ui-web: a folded area shrinks to its tab row. Dragging a divider stops at each side's minimum size (the registered `minSize`, else 96px).
- ui-web: in narrow areas tab labels shrink with an ellipsis so the tab row stays inside the area (the panel-type button took row space). Checked by `scripts/ui-web-tab-fit.mjs`.
- Swift: `UNIVERSAL=1 ./build.sh` and CI (`ui-swift.yml`) build a universal xcframework (Apple Silicon + Intel), zipped with a checksum.
- `PanelDef` reads optional `title`, `icon`, `minSize` (the core only carries them; a renderer reads them); a bad `minSize` is refused.
- The 23 `text` loading cases of the shared `layout-vectors.json` now run through the core's `validate`; the 5 cases where the original expectation differs from the core's rule are recorded in `CORE_RULE`.
- The Swift binding gained the ten `ui_history_*` / `ui_operator_*` calls and runs the 0.3.0 vectors.
- Histories are now shared by all threads instead of per thread, so ids stay valid for native hosts.

### 0.5.0 (additive)
- Layout op `split` takes an optional `side` (`"before"` puts the new area left of / above; default right / below). New `splitTab` moves one tab out of a multi-tab area into a new neighbouring area keeping its id (the reverse of `join`).
- ui-web: new look (design tokens `--uw-*`, dark/light via `data-uw-theme`, hover/selected states, easier-to-grab dividers, tab underline, header icons). A panel-type button in the header switches the kind in place. "Add panel" now also to the left and above. "Move this tab out". `core.canLayoutOp` (dry run). Panels may pass an `icon`.

### 0.4.1 (fix)
- `close` now refuses an area whose kinds would fall below their `minInstances` (before, only "min 1 / max 1" kinds were protected).
- `split` now also refuses a kind that is already at its registered `maxInstances` (before, only "min 1 / max 1" kinds were refused, which disagreed with `setKind`).

### 0.4.0 (additive)
- Layout op `setKind`: switches an open panel's kind in place, keeping the tab id (Blender-style editor-type switch). Refused (null) for single-instance kinds, unregistered kinds, and kinds already at their maximum.

### 0.3.0 (additive)
- One Undo: steps carry an `owner`; `push` returns dropped steps; `fail`, `remove_owner`; stateful wasm entries `ui_history_*`.
- Operator registry: `ui_operator_available`, `ui_operator_finish`.
- `ui_validate` takes an optional `context`; tabs whose kind's `poll` is false are reported as `hidden:<tabId>` (the layout is unchanged).
- Vectors for key routing to a tab (`tab:`, `kind:`, `global`) and for `time`/`playback` context (host-written single clock).
### 0.2.0 (breaking: layout version 2)
- Tabs have stable ids (`{id, kind}`); layout version is 2. `migrate` converts version 1 (ids `t1`, `t2`, ... in drawing order). Every operation keeps ids; `split` accepts an `id` (otherwise the core assigns one; duplicates are refused).
- Tabs of unregistered kinds are kept (`unknown-kind:<kind>` is recorded) instead of resetting the whole layout.
- wasm entries called with version 1 answer in version 1. `contract/schema/` holds JSON Schemas (layout v2, panel def, property descriptor, context).
- For adopters: store the layout as version 2; keep per-tab state under `app.<appId>.spaces[tabId]`.

### Unreleased
- Licensed under MIT or Apache-2.0: added LICENSE-MIT and LICENSE-APACHE (replaces `UNLICENSED` in Cargo.toml).
- Added a UniFFI binding for Swift (`crates/ui-core-uniffi`) and a Swift package (`packages/ui-swift`): the same nine JSON calls as wasm.

### 0.1.1 (review findings)
- A layout from a newer version is never silently overwritten: `ui_migrate` is exposed through wasm and ui-web (`loadLayout`, `tooNew`).
- `split` refuses unregistered kinds; `join` refuses paths other than a/b (panic fix). wasm entries reject missing, wrongly typed, negative or fractional fields.
- New core operation `activate` (tab switch) and `ui_kinds` (kinds whose poll is true); kind ids are checked.
- ui-web no longer remounts panel contents on divider drags or tab switches. New vectors `layout-extra-vectors.json`. Neutral panel names in vectors. The forbidden-word check now covers packages and scripts.
- Not yet (0.2+): `minSize` warnings, `validate` context, `maximize`, the strict loader for the 23 `text` cases, UI for split/join/move/swap.

### 0.1.0
- Core: layout-tree operations, panel registry and validation, keymap, expressions, property descriptors, undo history. All six shared vector files pass in both Rust and wasm.
- wasm entries: `ui_layout_op` `ui_prop` `ui_expr` `ui_keymap` `ui_history` `ui_validate` `ui_version`.
- Layout JSON version is 1. `migrate` refuses newer versions with `too-new` (no older version exists to convert yet).
- Boundary rules (AGENTS.md, forbidden-word check) and the embedding spec (docs/spec/embedding.md).
- Apps pin an exact version. Breaking changes bump major and carry migration notes here.
