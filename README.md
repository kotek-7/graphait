# Graphait

https://github.com/user-attachments/assets/b67a429b-0044-4694-9528-97372bf65e6c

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

### 1. 空の Space でエージェントを選ぶ

[Codex CLI](https://github.com/openai/codex) または [Claude Code](https://docs.anthropic.com/en/docs/claude-code) にログインし、Graphait の右上にある「設定」を開きます。

![設定メニューのエージェント選択欄](docs/images/first-steps/settings.png)

### 2. 最初の指示を送る

![空のカードに「ログイン機能の要件を整理して」と入力し、Enter で送信](docs/images/first-steps/prompt.png)

### 3. 一つの回答から二案に分ける

A の下から「セッション方式の案を出して」と送ります。A に戻り、今度は「JWT 方式の案を出して」と送ります。

![要件を整理した A の入力欄と、そこから分岐した二つの回答 B・C](docs/images/first-steps/branch.png)

### 4. 二案を比較する

B に「両案を比較し、採用方式を決めて」と入力します。送信する前に、入力欄の右で参照元を選びます。

![B に比較の指示を入力し、「ほかの回答を選んで引き継ぐ」を押す](docs/images/first-steps/merge-start.png)

![参照元として C を選び、画面下のチェックで確定する](docs/images/first-steps/merge-select.png)

### 5. 決定を設計文書に残す

B と C を引き継いだ回答 D から設計文書を作れます。

![B と C が D に合流したグラフ。D の右下にある設計文書ボタンを押す](docs/images/first-steps/decision.png)

![設計書ノードを拡大した画面。Markdown を保存するボタンと設計書の本文](docs/images/first-steps/document.png)

作業は端末に保存され、次回は同じ Space から再開できます。別の作業を始めるときは、左上の Space 名から新しい Space を作ります。

## 開発に参加する

ソースからの起動、テスト、リリースの手順は[開発者ガイド](docs/development.md)にあります。コーディングエージェント向けの作業指示は [AGENTS.md](AGENTS.md) にあります。

## ライセンス

[MIT License](LICENSE)
