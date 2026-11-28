<p align="center">
  <img src="docs/images/readme-banner.svg" alt="Graphait" width="720">
</p>

Graphait は、Codex CLI や Claude Code との会話を、枝分かれするカードで進めるデスクトップアプリです。

[インストール](#インストール) · [使い方](#使い方) · [開発者ガイド](docs/development.md)

AI エージェントと長く話していると、脇道でした質問の話が、そのあとの回答にまで混ざってしまうことがあります。Graphait では、質問とその回答が一枚のカードになります。次の質問をどの回答の下で出すかによって、引き継がれる会話が決まります。

![「ロボ研の工具貸出」の会話グラフ。最初の回答から二つの枝が伸び、最後のカードで合流している](docs/images/conversation.png)

初めて起動すると、この「ロボ研の工具貸出」のサンプルが開きます。ドリルの貸出ルールを相談した回答の下で、「2 台をどう見分ける？」と「誰にいつ知らせる？」を別々に聞いています。そのため、片方の枝で話した内容はもう片方の回答に入りません。最後のカードでは両方の回答を選んで引き継ぎ、貸出手順を一つにまとめています。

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

サンプルの回答や作成済みの設計文書は、そのまま読めます。回答の末尾の「…」か右上の拡大ボタンを押すと、グラフが 100% のときの文字サイズで全文が開きます。ショートカットは画面下の「キーの一覧」で確認できます。

### 自分の相談を始める

1. [Codex CLI](https://github.com/openai/codex) または [Claude Code](https://docs.anthropic.com/en/docs/claude-code) をインストールしてログインします。
2. 左上の Space 名を押して、新しい相談に名前を付けます。Space は一つの相談のグラフを保存する場所です。
3. 右上の「設定」でエージェントを選び、空のカードに質問を書いて <kbd>Enter</kbd> を押します。初期値は Codex です。

最初に回答か設計文書を生成すると、その Space で使うエージェントが決まります。生成中に別の Space に移っても、回答は元の Space に届きます。会話、下書き、カードの配置、設計文書は端末に保存され、次回は前回の Space が開きます。

### 回答を引き継ぐ

同じ回答の下でもう一度質問すると、前の案を残したまま、別の案が横に並びます。生成済みの質問と回答は書き換わりません。

![ドリルの見分け方と連絡方法を別々に検討し、両方の回答から貸出手順をまとめる例](docs/images/conversation-example.svg)

両方の枝を使うには、一方の回答の下に次の質問を書き、「ほかの回答を選んで引き継ぐ」でもう一方の回答を選びます。「選んだ回答を引き継ぐ」で確定すると、両方の枝につながるカードに回答が届きます。共通する会話は一度だけ引き継がれます。質問をあとで書くときは、入力欄を空にして確定すると下書きになります。

### 設計文書を保存する

回答カードの「設計文書を作成」を押すと、その回答までの会話をまとめた文書ができます。作成済みの文書は「設計文書を開く」で元の回答と並べて読めます。「Markdown を保存」でファイルに書き出せます。

## 開発に参加する

ソースからの起動、テスト、リリースの手順は[開発者ガイド](docs/development.md)にあります。コーディングエージェント向けの作業指示は [AGENTS.md](AGENTS.md) にあります。

## ライセンス

[MIT License](LICENSE)
