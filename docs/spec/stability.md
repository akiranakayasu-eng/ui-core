# Pressing a button never moves the UI (rule STAB1) / ボタンを押しても UI の場所は動かない

[日本語](#日本語) | [English](#english)

## 日本語
Akira さんの絶対ルール（2026-12-15）:「ボタンを押すことで UI の場所がコロコロ変わるのは UI として失格」。押したボタン自体が逃げるのも失格。

1. 操作・状態・選択・時間の経過で、**ほかの部品の位置・大きさ・段の数**が変わってはならない。
2. 変わる数字は等幅数字（`font-variant-numeric: tabular-nums`）にし、最大の桁数ぶんの最小幅を確保する。
3. 状態で文字が変わるボタン（停止／再開 など）と選択式は、**最も広い候補の幅に固定**する（候補を重ねて見えない状態で置き、最大幅を取る）。`createChoiceButton` は最長の候補の幅を確保する（0.15.0）。
4. 状態やノードの種類で使えなくなる部品は、**消して詰めず、無効（薄く）にして場所を空ける**。出入りする部品は、専用の領域（端や別の段）に分け、ほかの部品の位置を動かさない。出入りしてよいかは部品ごとに決め、その領域を宣言する。
5. 長さの変わる文字（ノード名など）は専用の枠に入れ、あふれは「…」で省略し、ほかの部品を押しのけない。
6. 押して出る一覧・小窓は**重ねて表示**し、下を押し下げない。
7. 段の折り返しは**パネルの幅だけ**で決まり、操作や状態では決まらない。
8. 動いてよいのは、ユーザーが頼んだ変化だけ: パネルの開閉、ウィンドウ幅の変更、分割線のドラッグ、ズーム・パン、一覧（ログ・Recent）の末尾への追加（既存の部品は動かさない）。

試験: 操作の前後で、全部品の座標が変わらないこと（上の 8 を除く）。幅 900 と 1400 で確かめる。nodebase の `apps/shell/scripts/criteria.mjs` の STAB1・SEL3 が実装例。ui-core の画面試験にも同じ形で足す（次の版）。

## English
Hard rule by Akira (2026-12-15): "a UI whose places keep changing when you press a button is a failed UI." A pressed button that itself moves away also fails.

1. No action, state, selection or passing time may change the **position, size or row count of any other control**.
2. Changing numbers use tabular numerals (`font-variant-numeric: tabular-nums`) with a min-width for the largest digit count.
3. A button whose text changes with state (Pause / Run) and every choice control is sized to its **widest option** (stack the options invisibly and take the widest). `createChoiceButton` reserves the longest label (0.15.0).
4. A control that is unavailable in a state or for a node kind is **disabled (dimmed), not removed**, so its place stays. Controls that do come and go live in their own region (an end or a separate row) so that no other control moves; declare that region per control.
5. Variable-length text (node names) lives in its own box and is ellipsised; it never pushes other controls.
6. Lists and pop-ups opened by a press are **overlaid**, never pushing content down.
7. Row wrapping depends on the **panel width only**, never on an action or state.
8. Only changes the user asked for may move things: opening/closing a panel, resizing the window, dragging a divider, zoom/pan, appending to the end of a list (log, Recent; existing items stay).

Test: every control keeps its coordinates before and after each action (except 8), checked at widths 900 and 1400. STAB1 and SEL3 in nodebase's `apps/shell/scripts/criteria.mjs` are the reference implementation; the same check is added to ui-core's browser tests in the next version.
