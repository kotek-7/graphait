<p align="center">
  <img src="docs/images/readme-banner.svg" alt="Graphait" width="720">
</p>

Graphait は、Codex CLI や Claude Code との会話を、枝分かれするカードで進めるデスクトップアプリです。

[インストール](docs/registries.md) · [使い方](docs/usage.md)

AI エージェントと長く話していると、脇道でした質問の話が、そのあとの回答にまで混ざってしまうことがあります。Graphait では、質問とその回答が一枚のカードになります。次の質問をどの回答の下で出すかによって、引き継がれる会話が決まります。

![「ロボ研の工具貸出」の会話グラフ。最初の回答から二つの枝が伸び、最後のカードで合流している](docs/images/conversation.png)

初めて起動すると、この「ロボ研の工具貸出」のサンプルが開きます。ドリルの貸出ルールを相談した回答の下で、「2 台をどう見分ける？」と「誰にいつ知らせる？」を別々に聞いています。そのため、片方の枝で話した内容はもう片方の回答に入りません。最後のカードでは両方の回答を選んで引き継ぎ、貸出手順を一つにまとめています。

同じ回答の下でもう一度質問すると、前の案を残したまま、別の案が横に並びます。回答までの会話を設計文書にまとめて、Markdown で保存することもできます。生成済みの回答があとから書き換わることはありません。会話とカードの配置は端末に保存されるので、次に起動したときも続きから使えます。

## はじめる

サンプルを見るだけなら、ほかに準備はいりません。新しい回答を生成するには、[Codex CLI](https://github.com/openai/codex) か [Claude Code](https://docs.anthropic.com/en/docs/claude-code) をインストールしてログインしておく必要があります。

- [インストールと更新](docs/registries.md)：macOS、Windows、Linux 向けの配布ファイルと、Homebrew・Scoop でのインストール方法
- [会話グラフの使い方](docs/usage.md)：サンプルを使って、分岐・合流・設計文書を試す手順

## 開発に参加する

ソースからの起動、PR 前の確認、リリース手順は[開発者ガイド](docs/development.md)にまとめています。設計については、[会話履歴と設計文書](docs/conversation.md)と[会話グラフの表示と操作](docs/interface.md)を参照してください。

コーディングエージェント向けの指示は [AGENTS.md](AGENTS.md) にあります。

## ライセンス

[MIT License](LICENSE)
