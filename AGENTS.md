# Graphait の開発指針

作業時は [共通のエージェント指針](.agents/AGENTS.md) を適用する。

## 実装の判断基準

- 生成済みの指示・回答・参照元と、対応する設計文書を固定する。分岐・合流・再生成を変更するときは、生成時に渡す履歴の順序と明示的な言及の扱いを確認する。[会話履歴と設計文書](docs/conversation.md)
- 回答の閲覧、指示の入力、参照元の選択はグラフ上で完結させる。表示や操作を変更するときは、作業位置と本文の読みやすさを保つ。[会話グラフの UI 設計](docs/interface.md)

## リポジトリ内のスキル

| 用途 | スキル |
| --- | --- |
| グラフ編集の操作設計 | [high-density](.agents/skills/high-density/SKILL.md) |
| ブラウザーでの操作確認・撮影 | [browser-use](.agents/skills/browser-use/SKILL.md) |
| 画面や成果物に載せる文章の見直し | [sanitize-artifacts](.agents/skills/sanitize-artifacts/SKILL.md) |
| コミットの整理 | [commit](.agents/skills/commit/SKILL.md) |
