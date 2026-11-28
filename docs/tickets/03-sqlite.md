# 03 SQLite の接続

状態: 未着手　大きさ: 中〜大　依存: 02

## 目的

グラフを SQLite に保存し、アプリを閉じても残るようにする。

## 現状

- 書き込みキュー、差分の計算、`GraphRepository` のインターフェースは実装済み（PR #7）。
- 保存先は、`persistence/index.ts` の仮のメモリ実装で、**何もつながっていない**。アプリを閉じると、デモに戻る。

## やること

- [ ] 置き場所を決める（Electron の main を想定）。
- [ ] テーブルを設計する（Space、ノード、参照元（順序つき）、設計文書）。スキーマの版も持つ。
- [ ] main に、SQLite の実装を作る。
- [ ] preload で、IPC の窓口を公開する（`load`・`apply`）。型は shared に置く。
- [ ] main 側で、受け取った変更を検証する。
- [ ] renderer に、IPC 経由の `GraphRepository` を作り、`persistence/index.ts` で差し替える。
- [ ] テストを書く（メモリ上の DB で、main の実装を確かめる）。

## 完了条件

- 閉じて開くと、グラフが残っている。
- 保存のために、操作が重くならない。
- 保存済みのデータが読めないときは、初期状態で上書きしない（`startPersistence` で対応済み）。

## メモ

- main と preload を触る、最初の作業。`contextIsolation`・`sandbox` などの標準設定は保つ。
- Codex CLI の生成（`feat/codex-cli-generation`）が、IPC の窓口を作っている。形を揃える。
- 同じブランチで、ノードに `codex`（`threadId`・`turnId`）が加わる。表に含める。
- 書き込みは、画面の操作を待たせない作り（`docs/tickets/README.md` の完了欄の PR #7）。この方針を保つ。
