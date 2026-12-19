# 3D / plan view standard operation / 3D・平面 View の標準操作

[日本語](#日本語) | [English](#english)

## 日本語
（2026-12-19 Akira さん決定。ui-core の共通仕様。全アプリの全 3D View に例外なく適用する。）

**どの 3D View も、アプリの作りに関係なく次の操作が効く。アプリが個別に視点操作を作ってはならない**（作る前に、この部品に足す）。

| 操作 | 3D View | 平面図・側面図（2D） |
|---|---|---|
| ドラッグ | 回転（下へで見上げる、縦は ±89°） | パン |
| ホイール／ピンチ | ズーム（段ごとに同じ比率） | ズーム（カーソルの位置が動かない） |
| Shift＋ドラッグ／中・右ボタン／2 本指 | パン | — |
| ダブルクリック | Home（初期視点） | Home |
| 視点ボタン（Home/Top/Front/Side） | 持つ View はボタンで同じ初期化。ボタンの位置は動かさない | — |

- クリックで選ぶ View は、ドラッグの直後のクリックを無視する。
- 実装（基盤 nodebase）: `@nodebase/ui-model` の `attachView3D` / `attachView2D`。Swift や egui のアプリは同じ数式（下の試験データ）で実装し、版を合わせる。
- 試験: 各基盤の画面試験（nodebase は lighting の STAGE3D、apps/ui-test の 3D View）で、回転・見上げ・ズーム・パン・Home・ボタン不動が効くことを必須とする。効かない 3D View を持つアプリはマージしない。
- 数式: 回転 `yaw -= dx*0.4°, pitch += dy*0.4°（±89°）`、ズーム `distance *= exp(delta*0.0015)`、パン `target -= right*dx*k + up*dy*k（k = distance / (size*1.1)）`。

## English
(Decided by Akira on 2026-12-19. Common ui-core spec; applies to every 3D view of every app, no exceptions.)

**Every 3D view responds to the operations below whatever the app; an app must not write its own camera control** (extend this part first).

| Input | 3D view | Plan / side view (2D) |
|---|---|---|
| Drag | Orbit (drag down to look up; pitch ±89°) | Pan |
| Wheel / pinch | Zoom (same ratio per step) | Zoom (the point under the cursor stays) |
| Shift-drag / middle / right / two fingers | Pan | — |
| Double-click | Home (initial camera) | Home |
| View buttons (Home/Top/Front/Side) | A view that has them resets the same way; buttons never move | — |

- A view that selects on click ignores the click that ends a drag.
- Implementation (base nodebase): `attachView3D` / `attachView2D` in `@nodebase/ui-model`. Swift or egui apps implement the same formulas and keep versions in step.
- Tests: each base's screen test (nodebase: lighting STAGE3D; apps/ui-test 3D view) must show orbit, look-up, zoom, pan, Home and fixed buttons. An app with a 3D view that does not respond is not merged.
- Formulas: orbit `yaw -= dx*0.4°, pitch += dy*0.4° (±89°)`, zoom `distance *= exp(delta*0.0015)`, pan `target -= right*dx*k + up*dy*k (k = distance / (size*1.1))`.
