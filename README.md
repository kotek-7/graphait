<p align="center">
  <img src="docs/images/readme-banner.svg" alt="Graphait" width="720">
</p>

Graphait は、Codex CLI や Claude Code への指示とその回答をグラフで管理する AI コーディングアプリです。どの回答から作業を続けるかを選ぶと、その回答までの履歴が次の指示に引き継がれます。同じ回答から別の実装案を検討したり、複数の枝の結果をまとめて次の作業を依頼したりできます。

[インストール](#インストール) · [使い方](#使い方) · [開発者ガイド](docs/development.md)

## インストール

[GitHub Releases](https://github.com/kotek-7/graphait/releases) の **Assets** から端末に合うファイルを選びます。更新するときも、新しいバージョンのファイルを同じ手順でインストールできます。

| OS | 配布ファイル |
| --- | --- |
| macOS | `.dmg` を開き、Graphait を「アプリケーション」に移します。`universal` は Apple Silicon と Intel Mac の両方で使えます。 |
| Windows | CPU に合う `x64-setup.exe` または `arm64-setup.exe` を開きます。 |
| Linux | Debian・Ubuntu 系は `.deb`、Fedora 系は `.rpm` をパッケージ管理ツールで開きます。 |

**Homebrew** でインストールする場合は `brew install --cask kotek-7/tap/graphait`、更新は `brew upgrade --cask graphait` を実行します。

**Scoop** を使う場合は、初回に配布元を登録してからインストールします。更新は `scoop update`、`scoop update graphait` の順に実行します。

```powershell
scoop bucket add kotek-7 https://github.com/kotek-7/scoop-bucket
scoop install kotek-7/graphait
```

**Debian・Ubuntu** で GitHub CLI を使う場合は、空のディレクトリで次を実行します。`TAG` には Assets にパッケージがあるリリースのタグを指定してください。

```sh
TAG=v0.5.0
gh release download "$TAG" -R kotek-7/graphait --pattern "graphait_*_$(dpkg --print-architecture).deb"
sudo apt install ./graphait_*.deb
```

## 使い方

初回起動時は、空のカードが一枚ある Space が開きます。Space ごとに作業のグラフが保存されます。

![空のカードに最初の指示を入力できる初期画面](docs/images/graphait.png)

1. [Codex CLI](https://github.com/openai/codex) または [Claude Code](https://docs.anthropic.com/en/docs/claude-code) をインストールしてログインします。
2. 右上の「設定」でエージェントを選びます。初期値は Codex です。
3. 空のカードに最初の指示を書いて <kbd>Enter</kbd> を押します。別の作業を始めるときは左上の Space 名から新しい Space を作れます。

最初に回答か設計文書を生成すると、その Space で使うエージェントが決まります。生成中に別の Space に移っても、回答は元の Space に届きます。会話、下書き、カードの配置、設計文書は端末に保存され、次回は前回の Space が開きます。

### 回答を引き継ぐ

同じ回答の下でもう一度質問すると、前の案を残したまま、別の案が横に並びます。生成済みの質問と回答は書き換わりません。

長い回答は末尾の「…」か右上の拡大ボタンで全文を開けます。ショートカットは画面下の「キーの一覧」で確認できます。

両方の枝を使うには、一方の回答の下に次の質問を書き、「ほかの回答を選んで引き継ぐ」でもう一方の回答を選びます。「選んだ回答を引き継ぐ」で確定すると、両方の枝につながるカードに回答が届きます。共通する会話は一度だけ引き継がれます。質問をあとで書くときは、入力欄を空にして確定すると下書きになります。

### 設計文書を保存する

回答カードの「設計文書を作成」を押すと、その回答までの会話をまとめた文書ができます。作成済みの文書は「設計文書を開く」で元の回答と並べて読めます。「Markdown を保存」でファイルに書き出せます。

## 開発に参加する

ソースからの起動、テスト、リリースの手順は[開発者ガイド](docs/development.md)にあります。コーディングエージェント向けの作業指示は [AGENTS.md](AGENTS.md) にあります。

## ライセンス

[MIT License](LICENSE)
