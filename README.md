<h1 align="center"><img src="docs/images/readme-banner.svg" alt="Graphait" width="100%"></h1>

<p align="center"><strong>あの回答から、もう一案。</strong></p>

<p align="center">Graphait は Codex や Claude Code との会話をグラフにするデスクトップアプリです。<br>
前の回答に戻って別の質問をしたり、気に入った回答を選んで一緒に使ったりできます。</p>

<p align="center">
  <a href="https://github.com/kotek-7/graphait/releases"><img src="https://img.shields.io/github/v/release/kotek-7/graphait?label=release&amp;color=6847dc" alt="最新リリース"></a>
  <a href="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml"><img src="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml/badge.svg?branch=main" alt="デスクトップ版のビルドとテスト"></a>
</p>

<p align="center"><a href="docs/registries.md"><b>インストール</b></a>　·　<a href="docs/usage.md">使い方</a>　·　<a href="docs/images/conversation.png">実際の画面を見る</a></p>

## たとえば、部室のドリルを貸し出すとき

<p align="center"><img src="docs/images/conversation-example.svg" width="560" alt="「ドリルの返し忘れを減らしたい」から「2台をどう見分ける？」「誰にいつ知らせる？」に分岐し、両方の回答を使って貸出手順にまとめる例"></p>

ラベルの貼り方をもう少し考えたいときは、左の回答から質問を続けます。右の枝で話した返却時刻は、その質問には入りません。貸出手順を作るときは両方の回答を選びます。決まった手順は設計文書にまとめて Markdown で保存できます。

## 試してみる

[macOS](docs/registries.md#macos)　·　[Windows](docs/registries.md#windows)　·　[Linux](docs/registries.md#linux)

インストールして起動すると、上の例の「ロボ研の工具貸出」が開きます。サンプルはそのまま読めます。

自分で質問するには、使いたい Codex CLI または Claude Code にログインします。左上の Space 名を押して新しい相談を作り、右上の「設定」でエージェントを選んだら、最初のカードに質問を書いて <kbd>Enter</kbd>。会話や下書きは端末に保存され、次回も同じ Space から続けられます。[グラフの使い方](docs/usage.md)

## 開発

ソースからの起動、テスト、リリースの手順は[開発者ガイド](docs/development.md)にあります。コーディングエージェント向けの作業指示は `AGENTS.md` にあります。
