# Register everything, show a few by default (policy REG1) / 全部入りで登録し、既定は少数

[日本語](#日本語) | [English](#english)

## 日本語
Akira さん決定（2026-12-15。「おすすめで OK」）。アプリは**機能（ボタン・部品）を登録するだけ**にする。配置や数を想定して悩まない。

1. アプリは、使える機能（操作・ボタン・欄・表示部品）をすべて**登録**する。「このパネルに何個まで」を気にしない。
2. **既定の配置は少数の「よく使うもの」だけ**。残りはライブラリ（ボタンのライブラリ）に置き、使う人がパネルの設定（⋯ メニュー）や UI 調整モードで足す・外す。外すのは一時的で、ライブラリからいつでも戻せ、Reset で既定に戻る。
3. 登録の必須項目: **群**（実行・ファイル・表示など）、**名前**（日英）、**アイコン**、**説明**（日英。ツールチップと検索に使う）。1 つでも欠ければ登録は失敗する（基盤が検査する）。ライブラリは名前・群・説明で**検索**できる。
4. 登録された部品には、基盤が**自動で試験**をかける: 位置ルール（STAB1: 押す・状態が変わる・選択が変わる前後で他の部品の座標が不変）、保存・読み込み（配置の保存形式に入れて戻して同じ）、無効状態の見た目、日英の表示。アプリ側はプラグインの試験（機能そのもの）だけ書く。
5. 基盤にアプリ名・アプリ固有の処理を入れない（絶対ルール 項 8）。部品の定義はプラグインとして宣言する。配置の保存は、基盤が中身を知らなくても保存・読み込みできる別の欄に入れ、古い保存データは移行つきで読む。

## English
Decided by Akira (2026-12-15, "recommended is OK"). An app **only registers its features (buttons, parts)**; it does not agonise over placement or count.

1. An app **registers** every feature it has (actions, buttons, fields, display parts). It does not worry about "how many fit in this panel".
2. **The default layout holds only a few "most used" parts.** The rest sit in the library (button library); the user adds or removes them in the panel settings (⋯ menu) or UI-adjust mode. Removal is temporary, always reversible from the library, and Reset restores the default.
3. Required fields for a registration: **group** (run, file, view …), **name** (ja/en), **icon**, **description** (ja/en; used for the tooltip and search). A registration missing any of them fails (the base checks). The library is **searchable** by name, group and description.
4. The base **tests every registered part automatically**: position rule (STAB1: other parts keep their coordinates before and after pressing, a state change or a selection change), save/load (put into the layout format and read back unchanged), disabled look, ja/en display. The app writes only plugin tests (the feature itself).
5. No app names or app-specific logic in the base (hard rule, item 8). Part definitions are declared as plugins. Layout is saved in a separate field the base can round-trip without understanding it; old saved data is read through a migration.
