<h1 align="center"><img src="docs/images/graphait.png" alt="Graphait — 次の質問に使う会話を選ぶ" width="100%"></h1>

<p align="center">
  <a href="https://github.com/kotek-7/graphait/releases"><img src="https://img.shields.io/github/v/release/kotek-7/graphait?label=release&amp;color=c88b60" alt="最新リリース"></a>
  <a href="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml"><img src="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml/badge.svg?branch=main" alt="デスクトップ版のビルドとテスト"></a>
</p>

Graphait は Codex や Claude Code との会話をグラフで進めるデスクトップアプリです。一つの質問とその回答が、画面上の一枚のカードになります。前の回答に戻って別の質問をしたり、別々に検討した案を選んで一つの回答にまとめたりできます。

<p align="center"><a href="#グラフを試す">グラフを試す</a>　·　<a href="#起動する">起動する</a>　·　<a href="https://github.com/kotek-7/graphait/releases">配布版を見る ↗</a></p>

## グラフを試す

初めて起動すると「ロボ研の工具貸出」というサンプルが開きます。最初の相談は電動ドリル2台の返却忘れを減らすこと。そこから左の枝ではドリルを見分ける方法を、右の枝では返却前に誰に声をかけるかを検討しています。一番下のカードは両方の回答を引き継いでまとめた貸出手順です。

[![工具貸出の相談が中央で二つに分かれ、下の貸出手順で再び合流する実画面](docs/images/conversation.png)](docs/images/conversation.png)

| やりたいこと | グラフでの操作 |
| --- | --- |
| 片方の案を掘り下げる | その回答の下にある入力欄に質問を書き、<kbd>Enter</kbd> を押します。選んだ回答までの会話を引き継いだ枝ができます。 |
| 二つの案を組み合わせる | 次の指示を書き、入力欄の横の「ほかの回答を選んで引き継ぐ」を押します。もう一方のカードを選んで確定します。 |
| 決まったことを文書で読む | カードの文書アイコンを押すと、そこまでの会話から設計文書を作成します。次に開いたときは同じ文書を読めます。 |

<details>
<summary>📄 サンプルの設計文書を読む</summary>

![電動ドリル2台の貸出・返却試行。目的、貸出から返却までの手順、試行後の判断、未決事項をまとめた文書](docs/images/design-document.png)

</details>

## 起動する

Windows・macOS・Linux の配布ファイルは [GitHub Releases](https://github.com/kotek-7/graphait/releases) の **Assets** に掲載されます。紹介した機能をソースから試すには、Git・Make・[mise](https://mise.jdx.dev/) を用意して次のコマンドを実行してください。

```sh
git clone https://github.com/kotek-7/graphait.git
cd graphait
make setup
make dev
```

サンプルの会話と作成済みの設計文書はそのまま読めます。新しい回答を作るには、使いたいエージェントの CLI をインストールしてログインしてください。右上の「設定」で Codex または Claude Code を選べます。初期値は Codex です。

## 自分の相談を始める

左上の「ロボ研の工具貸出」を押し、名前を入力して **Space** を作成します。新しい Space は空のカード一枚から始まります。生成中に別の Space を開いても、回答は質問した Space に届きます。

会話、下書き、カードの配置、設計文書は端末内に保存されます。アプリを開き直すと、前回の Space から続けられます。

---

[会話を引き継ぐ仕組み](docs/conversation.md) · [グラフの操作設計](docs/interface.md) · [開発環境・Ubuntu の起動設定・リリース手順](docs/development.md) · [開発チケット](docs/tickets/README.md)
