<h1 align="center"><img src="docs/images/readme-banner.svg" alt="Graphait" width="100%"></h1>

<h3 align="center">「もう一案！」は、気になる回答から。</h3>

<p align="center">Graphait は Codex や Claude Code と相談するためのデスクトップアプリです。<br>
一つの質問から会話を枝分かれさせて、気に入った案を次の質問で合流させられます。</p>

<p align="center">
  <a href="https://github.com/kotek-7/graphait/releases"><img src="https://img.shields.io/github/v/release/kotek-7/graphait?label=release&amp;color=6847dc" alt="最新リリース"></a>
  <a href="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml"><img src="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml/badge.svg?branch=main" alt="デスクトップ版のビルドとテスト"></a>
</p>

<p align="center"><b><a href="docs/registries.md">ダウンロード・インストール</a></b>　·　<a href="docs/usage.md">使い方</a>　·　<a href="docs/development.md">開発に参加する</a></p>

## 🌱 一つの相談から、二つの「どうする？」

たとえば「部室のドリル、返し忘れを減らすには？」。左の枝では **同じ型の2台をどう見分けるか**、右の枝では **返却前に誰に声をかけるか** を相談します。最後に両方の回答を選んで「貸出から返却までを3ステップでまとめて」と頼むと、二つの線がつながります。

[![工具貸出の相談を二つの枝で進め、最後に両方を引き継いだ実画面。クリックで原寸表示](docs/images/conversation.png)](docs/images/conversation.png)

別の案も試したくなったら、前のカードに戻ってもう一度質問してみてください。最初の案も、その続きの会話も残ります。

## 🚀 まずはサンプルを開こう

[インストールガイド](docs/registries.md)から Windows・macOS・Linux の手順を選んでください。起動すると、上の「ロボ研の工具貸出」が開きます。CLI の設定前でも、回答や作成済みの設計文書を読めます。

自分の相談を始めるには、使いたい **Codex CLI** または **Claude Code** にログインして、左上の Space 名から新しい Space を作りましょう。右上の設定でエージェントを選び、最初の質問を <kbd>Enter</kbd> で送信します。

**次はどこから続ける？**　[回答を選んで、次の質問を送る](docs/usage.md)

## 🛠 開発する人へ

ローカルで起動して画面を変えてみたい人は[開発者ガイド](docs/development.md)へ。テストとリリースの手順も載せています。コーディングエージェント向けの作業指示は `AGENTS.md` にあります。
