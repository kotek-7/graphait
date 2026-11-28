<h1 align="center"><img src="docs/images/graphait.png" alt="Graphait — 次の質問に使う会話を選ぶ" width="100%"></h1>

<p align="center">
  <a href="https://github.com/kotek-7/graphait/releases"><img src="https://img.shields.io/github/v/release/kotek-7/graphait?label=release&amp;color=c88b60" alt="最新リリース"></a>
  <a href="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml"><img src="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml/badge.svg?branch=main" alt="デスクトップ版のビルドとテスト"></a>
</p>

Graphait は、Codex や Claude Code との会話をグラフで進めるデスクトップアプリです。質問と回答が一枚のカードになり、次の質問に使う回答を選べます。途中の回答から別案を試すことも、二つの枝で検討した案を一つにまとめることもできます。

<p align="center"><a href="https://github.com/kotek-7/graphait/releases/latest">ダウンロード</a>　·　<a href="docs/usage.md">利用ガイド</a>　·　<a href="docs/development.md">開発者ガイド</a></p>

[![工具貸出の相談を「ドリルの識別」と「返却の声かけ」に分け、両方の回答から貸出手順をまとめた画面](docs/images/conversation.png)](docs/images/conversation.png)

## インストール

[最新リリース](https://github.com/kotek-7/graphait/releases/latest)の **Assets** から、お使いの端末に合うファイルをダウンロードしてインストールしてください。

| OS | ファイル |
| --- | --- |
| Windows | `-setup.exe` |
| macOS | `.dmg`（`universal` は Intel と Apple Silicon の両方に対応） |
| Linux | Ubuntu・Debian 系は `.deb`、Fedora 系は `.rpm` |

## はじめて使う

起動すると、画面例の「ロボ研の工具貸出」が開きます。カードを線に沿ってたどると、最後の貸出手順にどの回答を使ったかが分かります。サンプルはそのまま読めます。

自分の質問で試すには、Codex CLI または Claude Code をインストールしてログインしておきます。

1. 左上の「ロボ研の工具貸出」を押し、自分の相談に名前を付けて Space を作成します。
2. 右上の「設定」で使いたいエージェントを選びます。初期値は Codex です。
3. 空のカードに質問を書き、<kbd>Enter</kbd> で送信します。回答が届いたら、その下から次の質問を続けられます。

複数の回答を引き継ぐ操作や、相談を設計文書にまとめる手順は[利用ガイド](docs/usage.md)にあります。

## 開発

ソースから起動する手順、テスト、リリース方法は[開発者ガイド](docs/development.md)にあります。コーディングエージェントがこのリポジトリを編集するときの指示は `AGENTS.md` にあります。
