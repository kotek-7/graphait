<h1 align="center"><img src="docs/images/readme-banner.svg" alt="Graphait" width="100%"></h1>

<p align="center"><strong>次の質問に、どの回答を使う？</strong></p>

<p align="center">Graphait は Codex や Claude Code との会話をグラフで進めるデスクトップアプリです。<br>
前の回答から別案を試したり、二つの枝で考えた案を一つの設計文書にまとめたりできます。</p>

<p align="center">
  <a href="https://github.com/kotek-7/graphait/releases"><img src="https://img.shields.io/github/v/release/kotek-7/graphait?label=release&amp;color=6847dc" alt="最新リリース"></a>
  <a href="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml"><img src="https://github.com/kotek-7/graphait/actions/workflows/desktop.yml/badge.svg?branch=main" alt="デスクトップ版のビルドとテスト"></a>
</p>

<p align="center"><a href="docs/registries.md"><b>インストール</b></a>　·　<a href="docs/usage.md">使い方</a>　·　<a href="docs/development.md">ソースから起動</a></p>

## 会話を分けて、最後にまとめる

「電動ドリル2台の返し忘れを減らしたい」。初回起動時のサンプル「ロボ研の工具貸出」は、この相談から始まります。一枚のカードに質問と回答が入り、線をたどると、どの回答が次の質問に使われたかが分かります。

| グラフ上の位置 | サンプルで相談したこと |
| --- | --- |
| 左の枝 | 同じ型の2台をどう見分ける？　本体に番号を貼り、借りた番号を記録します。 |
| 右の枝 | 返却前に誰に知らせる？　当番が貸出ノートを確認し、借りた本人にだけ連絡します。 |
| 合流したカード | 両方の回答を選び、貸出から返却までを3ステップにまとめます。 |
| 青緑の文書カード | 合流した回答から作った設計文書です。元の回答と並べて読んだり、Markdown で保存したりできます。 |

<p align="center"><a href="docs/images/tool-loan-document.png"><img src="docs/images/tool-loan-document.png" alt="二つに分かれた会話が貸出手順の回答で合流し、その下に青緑の設計文書がつながる開発版の画面" width="760"></a><br><sub>開発版の画面。クリックすると原寸で開きます。</sub></p>

## 自分の相談を始める

[インストールガイド](docs/registries.md)からお使いの OS を選んでください。macOS は Homebrew または DMG、Windows は Scoop またはインストーラー、Linux は DEB・RPM に対応しています。サンプルの回答と作成済みの文書は、エージェントの設定前でも読めます。

1. 使いたい Codex CLI または Claude Code をインストールしてログインします。
2. 左上の Space 名を押し、新しい相談に名前を付けます。右上の「設定」でエージェントを選びます。
3. 空のカードに質問を書き、<kbd>Enter</kbd> で送信します。別案を試したくなったら、元の回答の下からもう一度質問してみてください。

会話や下書き、カードの配置、設計文書は Space ごとに端末に保存されます。次に起動すると前回の Space が開きます。[回答の選び方と設計文書の保存方法](docs/usage.md)

## 開発

手元で起動してコードを変更する人は[開発者ガイド](docs/development.md)を参照してください。テストとリリースの手順も載せています。コーディングエージェント向けの作業指示は `AGENTS.md` にあります。
