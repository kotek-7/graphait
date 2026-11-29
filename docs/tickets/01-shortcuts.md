# 01 ショートカットの実装

状態: 実装済み（PR 待ち）　大きさ: 中　依存: なし

## 目的

マウスやトラックパッドを使わなくても、グラフを読んで、移って、続きを書くところまで、ある程度操作できるようにする。操作とキーの対応は一か所（`desktop/src/renderer/src/commands/commands.ts`）で管理し、あとから機能を足しやすくする。

## 方針

[Codex CLI](https://developers.openai.com/codex/cli/slash-commands) のキー割り当てを参考にした。

- 全文を読む画面は、Codex のトランスクリプト（Ctrl+T）に倣い、`j` `k`・PageUp / PageDown・Space・Home / End・`q` で読み進める。
- `?` でキーの一覧を開く。
- Enter で入力欄に入り、Esc で出る。下書きの入力欄は、Enter で送信し、Shift+Enter で改行する。
- グラフの移動と選択は、Codex にない操作なので、同じ流儀（vim 風の `h` `j` `k` `l`）で独自に決めた。

Codex の既定のキーは、公式のソース（`codex-rs/tui/src/keymap.rs` の既定値）を要約して確認した。キーの表記までは原典で突き合わせていないので、厳密な再現ではなく、参考にとどめている。

## ショートカット一覧

表は、登録されたコマンドから作る。`pnpm docs:shortcuts`（`desktop/` で実行）で更新し、テストが、登録内容との一致を確かめる。

<!-- shortcuts:start -->

| グループ | 操作 | キー | 条件 | 参考（Codex CLI） |
| --- | --- | --- | --- | --- |
| 表示 | 下へ動かす | `j` |  | Codex pager: scroll_down（j） |
| 表示 | 上へ動かす | `k` |  | Codex pager: scroll_up（k） |
| 表示 | 左へ動かす | `h` |  | （Codex にない操作） |
| 表示 | 右へ動かす | `l` |  | （Codex にない操作） |
| 表示 | 下へ大きく動かす | `J` |  | （Codex にない操作） |
| 表示 | 上へ大きく動かす | `K` |  | （Codex にない操作） |
| 表示 | 左へ大きく動かす | `H` |  | （Codex にない操作） |
| 表示 | 右へ大きく動かす | `L` |  | （Codex にない操作） |
| 表示 | 一画面ぶん下へ動かす | `PageDown`、`Ctrl+f`、`Space` |  | Codex pager: page_down（page-down、space、ctrl-f） |
| 表示 | 一画面ぶん上へ動かす | `PageUp`、`Ctrl+b`、`Shift+Space` |  | Codex pager: page_up（page-up、shift-space、ctrl-b） |
| 表示 | 半画面ぶん下へ動かす | `Ctrl+d` |  | Codex pager: half_page_down（ctrl-d） |
| 表示 | 半画面ぶん上へ動かす | `Ctrl+u` |  | Codex pager: half_page_up（ctrl-u） |
| 表示 | 拡大する | `+`、`=` |  | （Codex にない操作） |
| 表示 | 縮小する | `-` |  | （Codex にない操作） |
| 表示 | 倍率を 100% に戻す | `0` |  | （Codex にない操作） |
| 表示 | グラフ全体を表示する | `Home` |  | Codex pager: jump_top（home）に近い |
| 表示 | 選んだノードを表示する | `.` | ノードを選んでいるとき | （Codex にない操作） |
| 選択 | 選択を外す | `Esc` |  | Codex: Esc |
| 選択 | 選んだつなぎ（線）を切る | `Delete`、`Backspace`、`x` | 回答のない下書きに入る線を選んでいるとき | （Codex にない操作） |
| 選択 | 参照元のノードへ移る | `↑` |  |  |
| 選択 | 子のノードへ移る | `↓` |  |  |
| 選択 | 同じ段の左のノードへ移る | `←` |  |  |
| 選択 | 同じ段の右のノードへ移る | `→` |  |  |
| ノード | 回答のない下書きを削除する | `Delete`、`Backspace`、`x` | 回答のない下書きを選んでいるとき | （Codex にない操作） |
| ノード | 続きの指示を書く（入力欄へ） | `Enter` | ノードを選んでいるとき | Codex: composer（Enter で入力、送信） |
| ノード | 拡大して読む・閉じる | `e`、`Ctrl+t` | 回答のあるノードを選んでいるとき | Codex: open_transcript（ctrl-t） |
| ノード | 新しい下書きのカードを、子として作る | `n` | 回答のあるノードを選んでいるとき | （Codex にない操作） |
| ノード | 合流を始める（参照元を選ぶ） | `m` | 回答のあるノードを選んでいるとき | （Codex にない操作） |
| 入力 | 入力欄から出る | `Esc` | 文字を入力している間 | Codex: Esc |
| 合流の選択中 | 選んだノードを参照元に加える・外す | `Space` | 合流の参照元を選んでいる間 |  |
| 合流の選択中 | 選んだ回答を引き継ぐ | `Enter` | 合流の参照元を選んでいる間 | Codex: composer submit（Enter） |
| 合流の選択中 | 選択を取り消す | `Esc` | 合流の参照元を選んでいる間 | Codex: list cancel（Esc） |
| 拡大表示 | 一行下へ | `j`、`↓` |  | Codex pager: scroll_down（j、down） |
| 拡大表示 | 一行上へ | `k`、`↑` |  | Codex pager: scroll_up（k、up） |
| 拡大表示 | 一画面下へ | `PageDown`、`Space`、`Ctrl+f` |  | Codex pager: page_down（page-down、space、ctrl-f） |
| 拡大表示 | 一画面上へ | `PageUp`、`Shift+Space`、`Ctrl+b` |  | Codex pager: page_up（page-up、shift-space、ctrl-b） |
| 拡大表示 | 半画面下へ | `Ctrl+d` |  | Codex pager: half_page_down（ctrl-d） |
| 拡大表示 | 半画面上へ | `Ctrl+u` |  | Codex pager: half_page_up（ctrl-u） |
| 拡大表示 | 先頭へ | `Home`、`g` |  | Codex pager: jump_top（home） |
| 拡大表示 | 末尾へ | `End`、`G` |  | Codex pager: jump_bottom（end） |
| 拡大表示 | 閉じてグラフに戻る | `q`、`e`、`Ctrl+t` |  | Codex pager: close（q）、close_transcript（ctrl-t） |
| ガイド | キーの一覧を開く | `?` |  | Codex: composer toggle_shortcuts（?） |
| ガイド | キーの一覧を閉じる | `?`、`q` |  | Codex: Esc / q で閉じる |

<!-- shortcuts:end -->

## 場面と、効かない場所

- 場面は三つ。通常の**グラフ**、**拡大表示**を開いている間、**キーの一覧**を開いている間。開いている間は、その場面のキーだけが効く。
- 入力欄に文字を入力している間は、キーを横取りしない（Esc だけが効き、入力欄から出る）。
- 日本語入力の変換中は、何もしない。
- ボタンやリンクにフォーカスがあるときは、Enter と Space を、そのボタンの操作に譲る。

## Codex と違う点

- 矢印キーは、グラフの上でノードの選択を移す（↑ 参照元、↓ 子、← → 同じ段の隣）。画面を動かすのは `h` `j` `k` `l`。
- macOS では Ctrl＋矢印をデスクトップの切り替えに使うため、画面の移動には割り当てていない。
- Codex の Ctrl+C（中断）、Ctrl+L、Ctrl+G などは対象外。生成の中断は、まだ機能がない。

## 設計

```
キー入力（window の keydown）
  → dispatchKey: 変換中・入力欄・ボタンを除外
  → registry.find: 場面・キー・条件が合う最初のコマンド
  → command.run(ctx)
```

- `keys.ts`: キーの書き方（`Ctrl+t`、`Shift+Space`）の解釈と照合。
- `registry.ts`: コマンドの登録と検索。同じ場面で同じキーを持てるのは、条件つきの特別扱いと、最後の既定の組だけ。条件のない二つが同じキーを持つと、登録時に失敗する。
- `commands.ts`: 操作とキーの対応の一覧（この表の元）。
- `context.ts`: コマンドが画面と状態に働きかける窓口。テストでは偽物に替える。
- `Shortcuts.tsx`: React Flow の視点の操作と、DOM の操作を、窓口として組み立てて、キー入力を受ける。

React Flow の標準のキー操作は、競合するので止めた（矢印キーによるノードの移動、Space を押しながらの画面の移動）。

## 後から機能を足すとき

`commands.ts` に、コマンドを一件足す。キーの一覧画面（`?`）には自動で載り、この表は `pnpm docs:shortcuts` で更新する。

## 完了条件

- [x] 登録したコマンドが、キーで動く。
- [x] 入力欄・拡大表示・日本語変換中の扱いが、テストで固定されている。
- [x] キーの重複と、条件による有効・無効がテストで固定されている。
- [x] この一覧が、登録内容と一致している（テストで確認）。
- [x] キーの一覧を、画面から開ける（`?`、フッターのボタン）。

## この次に

- 右クリックメニューとコマンド検索（F3）は、同じ一覧を使って作れる。
- 拡大表示の中で、前後のノードへ移る操作。
- 生成の中断（Codex の Ctrl+C に相当）。
