<p align="center">
  <img src="docs/images/readme-banner.svg" alt="Graphait" width="720">
</p>

Graphait は、Codex CLI や Claude Code に**どの作業履歴を渡すか**を、グラフ上で選べる AI コーディングアプリです。

[コア](#コア) · [哲学](#哲学) · [インストール](#インストール) · [最初の作業](#最初の作業)

## コア

### 1. チャット UI に替わる新しい AI コーディング UI

一枚のカードに一つの指示とその回答が入ります。
チャットの分岐は枝分かれで表現されます。たとえばログイン機能なら、一つの要件から二つの方式を検討できます。

```mermaid
flowchart TD
  A["A　ログインの要件を整理"] --> B["B　セッション方式を検討"]
  A --> C["C　JWT 方式を検討"]
  B --> D["D　両案から採用方針を決定"]
  C --> D
```

### 2. 注入コンテクストをマニュアル制御できる

AI はグラフで繋がっている作業履歴 (コンテクスト) だけを見ることができます。

```mermaid
flowchart LR
  Q["次の指示に渡す履歴"] -->|"B だけ"| B["A → B"]
  Q -->|"C だけ"| C["A → C"]
  Q -->|"B と C"| BC["A → B → C"]
```

### 3. 確率論的な AI コーディングを、イミュータブルなモデルで決定論的に扱う

生成された回答は "そのコンテクストから生成した回答" として固定されます。
AI の回答や成果物がどんなコンテクストから生成されたのかがすぐに分かります。

```mermaid
flowchart LR
  A["A　同じ要件"] -->|"セッション方式の案を出して"| B["B　最初の回答"]
  A -->|"セッション方式の案を出して"| B2["B′　もう一度生成した回答"]
```

## 哲学

Graphait は、強力で Robust な哲学モデルによって構成されています。

### 1. ノードは `(Node(X), Result)` の tuple である

`Node(X)` はコンテクストを受け取り、コンテクストを出力する関数です。ログインの例では、「セッション方式の案を出して」が引数 `X`、そのときに得た回答が `Result` です。

```mermaid
flowchart LR
  A["親から引き継いだ履歴"] --> F["Node(X)　指示を実行"]
  X["X　今回の指示"] --> F
  F --> O["次へ渡すコンテクスト<br/>入力したコンテクスト ＋ 今回の Result"]
```

### 2. ノードに至る root-to-node path はコンテクストである

B の回答を開いたとき、そこに至る経路を上にたどれば、なぜその回答が出たかを読み返せます。

```mermaid
flowchart LR
  A["A　ログインの要件"] --> B["B　セッション方式"]
  B --> AB["B の履歴：A → B"]
  A --> C["C　JWT 方式"]
  C --> AC["C の履歴：A → C"]
```

枝ごとに分かれるのは会話の履歴です。エージェントが編集する作業ファイルは共有されます。

### 3. ノード自体と、そこに注入されたコンテクストはイミュータブルである

B の生成後に C の案も使いたくなったら、B と C を親に持つ D を作ります。B の指示・回答・参照元は、生成時のまま残ります。

```mermaid
flowchart TD
  A["A　要件"] --> B["B　確定済みの回答"]
  A --> C["C　別の案"]
  B -->|"B を引き継ぐ"| D["D　両案を踏まえた新しい回答"]
  C -->|"C も選ぶ"| D
```

## ノードと接続

矢印は、親の出力コンテクストを子に渡す操作です。引数も、指定した値を `Result` とする定数ノードとして扱います。たとえば B が受け取るのは、A の履歴と「セッション方式の案を出して」という指示です。

```mermaid
flowchart LR
  M["B と C を選ぶ"] -->|"合流"| MH["A → B → C → 今回の指示"]
  R["A から同じ指示を送る"] -->|"再生成"| RH["A → 同じ指示 → 新しい回答 B′"]
  P["B と祖先 A を選ぶ"] -->|"再言及"| PH["A → B → A を再掲 → 今回の指示"]
```

## グラフ上での操作

回答を読む場所と、次の操作をする場所は同じカードです。どの回答が対象かは入力欄やボタンの位置で、何を引き継いだかは接続線で分かります。

```mermaid
flowchart LR
  D["D　回答カード"] -->|"Node(X)"| Q["新しい指示を入力"]
  Q -->|"Enter"| N["D に続く回答"]
  D -->|"Node()"| F["設計文書を作成"]
  F -->|"経路が光る"| O["D の履歴から作った設計文書"]
```

設計文書は、その回答までの確定した履歴と一対一に対応します。同じ回答から開けば、いつでも作成時の本文を読めます。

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

空のカードに「ログイン機能を追加したい。実装前に確認する要件を整理して」と書き、<kbd>Enter</kbd> を押します。回答が届いたカードが図の **A** です。長い回答は、末尾の「…」か右上の拡大ボタンで全文を読めます。

### 3. 同じ回答から二つの案を試す

1. **A** の下の入力欄に「セッション方式の実装案を出して」と書き、<kbd>Enter</kbd> を押します。**B** ができます。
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
