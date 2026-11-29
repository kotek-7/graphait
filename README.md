# Graphait
Graph + AI + イト = 𝑮𝒓𝒂𝒑𝒉𝒂𝒊𝒕
(ﾄﾞﾔｧ)

![Graphait](docs/images/readme-banner.svg)

Graphait は、Codex CLI や Claude Code に**どの作業履歴を渡すか**を、グラフ上で選べる AI コーディングアプリです。

[コア](#コア) · [哲学](#哲学) · [インストール](#インストール) · [最初の作業](#最初の作業)

## コア

### 1. チャット UI に替わる新しい AI コーディング UI

一枚のカードに一つの指示とその回答が入ります。
チャットの分岐は枝分かれで表現されます。

![ログイン要件から二つの方式に分岐し、採用方針へ合流するグラフ](docs/images/diagrams/branch.png)

### 2. 注入コンテクストをマニュアル制御できる

AI はグラフで繋がっている作業履歴 (コンテクスト) だけを見ることができます。

![B だけなら A → B、C だけなら A → C、B と C なら A → B → C。](docs/images/diagrams/select-context.png)

### 3. 確率論的な AI コーディングを、イミュータブルなモデルで決定論的に扱う

生成された回答は "そのコンテクストから生成した回答" として固定されます。
AI の回答や成果物がどんなコンテクストから生成されたのかがすぐに分かります。

![同じ要件と指示から生まれる二つの回答](docs/images/diagrams/regenerate.png)

## 哲学

Graphait は、強力で Robust な哲学モデルによって構成されています。

### 1. ノードは `(Node(X), Result)` の tuple である

`Node(X)` はコンテクストを受け取り、コンテクストを出力する関数です。
例えば、「主要なデスクトップアプリケーションのフレームワークを教えて」が引数 `X`、そのときに得た回答が `Result` です。

![親の履歴と今回の指示から次のコンテクストを生成する流れ](docs/images/diagrams/node-result.png)

### 2. ノードに至る root-to-node path はコンテクストである

root-to-node path とは、コンテクストツリーのルートからそのノードまでの経路です。
B の回答を開いたとき、そこに至る経路をルートまでさかのぼれば、なぜその回答が出たかを読み返せます。

![ルートから A のログイン要件を通り、対象ノード B のセッション方式に至る経路](docs/images/diagrams/root-to-node.png)

### 3. ノード自体と、そこに注入されたコンテクストはイミュータブルである

**生成後の書き換え**

![A → B の生成後に A の指示を変える操作に ❌](docs/images/diagrams/immutable-node.png)

**生成後の接続**

![C から生成済みの B にあとから注入する操作に ❌](docs/images/diagrams/immutable-context.png)

## ちょっと特別な操作と挙動

### 2つの別のコンテクストを注入する

それらのコンテクストがマージされて注入される。

![B と C を D に注入](docs/images/diagrams/merge.png)

### 同じ親と引数で再生成

同じ親を持つ並列ノードが生まれる。

![同じ親から生まれる B と B′](docs/images/diagrams/siblings.png)

### root-to-node path 上のノードを注入する

コンテクスト上でそのノードについて再言及し、AI に想起させる。

![C の生成時に祖先 A に再言及](docs/images/diagrams/mention.png)

## インストール

[最新リリース](https://github.com/kotek-7/graphait/releases/latest)の **Assets** から、お使いの OS に合うインストーラーをダウンロードできます。

### macOS

`universal.dmg` を開き、Graphait を「アプリケーション」にドラッグします。Apple Silicon と Intel Mac の両方で使えます。

Homebrew を使う場合：

```sh
brew install --cask kotek-7/tap/graphait
```

### Windows

通常の Windows PC では `x64-setup.exe`、Arm 版 Windows では `arm64-setup.exe` をダウンロードして実行します。

Scoop を使う場合：

```powershell
scoop bucket add kotek-7 https://github.com/kotek-7/scoop-bucket
scoop install kotek-7/graphait
```

### Linux

**Debian / Ubuntu（amd64・arm64）**

初回のみ、Graphait の公開鍵と APT リポジトリを登録します。

```sh
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSLo /etc/apt/keyrings/graphait.gpg https://kotek-7.github.io/graphait/apt/graphait.gpg
sudo curl -fsSLo /etc/apt/sources.list.d/graphait.sources https://kotek-7.github.io/graphait/apt/graphait.sources
sudo apt update
sudo apt install graphait
```

以降は通常の `apt update` と `apt upgrade` で更新できます。単体の `.deb` も [GitHub Releases](https://github.com/kotek-7/graphait/releases/latest) からダウンロードできます。

**Fedora**：お使いのアーキテクチャの `.rpm` をダウンロードし、そのファイルだけを置いたディレクトリで実行してください。

```sh
sudo dnf install ./graphait-*.rpm
```

Fedora で更新するときは、新しいパッケージをダウンロードして同じ手順でインストールします。

## 最初の作業

### 1. 空のカードから始める

[Codex CLI](https://github.com/openai/codex) または [Claude Code](https://docs.anthropic.com/en/docs/claude-code) をインストールしてログインします。Graphait を初めて起動すると、空のカードが一枚ある Space が開きます。右上の「設定」でエージェントを選んでください。初期値は Codex です。

![最初の Space に空の入力欄が一つある画面](docs/images/graphait.png)

### 2. 最初の指示を送る

空のカードに「ログイン機能を追加したい。実装前に確認する要件を整理して」と書き、`Enter` を押します。回答が届いたカードが図の **A** です。長い回答は、末尾の「…」か右上の拡大ボタンで全文を読めます。

### 3. 同じ回答から二つの案を試す

1. **A** の下の入力欄に「セッション方式の実装案を出して」と書き、`Enter` を押します。**B** ができます。
2. **A** の入力欄に戻り、「JWT 方式の実装案を出して」と送ります。**B** の内容を引き継がない、別の枝 **C** ができます。

同じ条件でもう一案ほしいときは、同じ親の入力欄から同じ指示を再送します。元の回答を残したまま、新しい回答が隣に並びます。

### 4. 二つの案を引き継ぐ

1. **B** の下に「両案を要件に照らして比較し、採用する方式と理由をまとめて」と入力します。
2. 送信する前に、入力欄の横の「ほかの回答を選んで引き継ぐ」を押し、**C** を選びます。
3. 「選んだ回答を引き継ぐ」で確定します。**B** と **C** から線が伸び、新しいカード **D** に回答が届きます。

別の回答を加えた結果は、新しいカードに残ります。すでにある回答の参照元は変わりません。先に参照元だけ選びたいときは、入力欄を空にして確定すると下書きになります。

### 5. 決定までの経緯を設計文書に残す

**D** の「設計文書を作成」を押すと、実装方針を決めるまでの履歴をもとに文書ができます。次に「設計文書を開く」を押すと、作成済みの本文を元の回答と並べて読めます。「Markdown を保存」でファイルに書き出せます。文書の本文は次の回答の履歴には加わりません。

### 作業を再開する

| やりたいこと | 操作と保存先 |
| --- | --- |
| 前回の続きから始める | 起動すると前回の Space が開きます。会話、下書き、カードの配置、設計文書は端末に保存されます。 |
| 別の作業を始める | 左上の Space 名から新しい Space を作ります。生成中に切り替えても、回答は元の Space に届きます。 |
| 別のエージェントを使う | 新しい Space の「設定」で選びます。最初に回答か設計文書を生成すると、その Space のエージェントが決まります。 |
| キー操作を調べる | 画面下の「キーの一覧」を開きます。 |

## 開発に参加する

ソースからの起動、テスト、リリースの手順は[開発者ガイド](docs/development.md)にあります。コーディングエージェント向けの作業指示は [AGENTS.md](AGENTS.md) にあります。

## ライセンス

[MIT License](LICENSE)
