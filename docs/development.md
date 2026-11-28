# 開発者ガイド

Graphait のデスクトップアプリは `desktop/` にあります。Electron、React、TypeScript、Tailwind CSS を使っています。

## 手元で起動する

Git、Make、[mise](https://mise.jdx.dev/) を用意します。macOS では Homebrew の `brew install mise` で mise をインストールできます。初めて手元にコードを用意するときは、次のコマンドでリポジトリを取得してください。

```sh
git clone https://github.com/kotek-7/graphait.git
cd graphait
```

リポジトリのルートで依存パッケージをインストールし、アプリを起動します。

```sh
make setup
make dev
```

`make setup` が Node.js と pnpm を用意し、アプリの依存パッケージをインストールします。`make dev` で開発用のウィンドウが開きます。

### Ubuntu 24.04 で SUID sandbox エラーが出たとき

`make setup` を済ませてから次のコマンドを実行します。

```sh
make setup-sandbox
make dev
```

最初のコマンドは、このチェックアウトの Electron 実行ファイルにユーザー名前空間の利用を許可する AppArmor プロファイルを登録します。登録には sudo が必要です。Electron の更新などで実行パスが変わった場合は再登録してください。[Ubuntu のユーザー名前空間制限](https://documentation.ubuntu.com/release-notes/24.04/#unprivileged-user-namespace-restrictions)

## 生成を試す

使いたい CLI をインストールしてログインします。アプリの「設定」でエージェントを選べます。起動コマンドで指定する場合は、次のどちらかを使います。

```sh
GRAPHAIT_AGENT=codex make dev
GRAPHAIT_AGENT=claude make dev
```

いずれも、まだ回答や設計文書を生成していない Space では画面の設定より優先されます。生成済みの Space は最初に使ったエージェントを引き継ぎます。Claude Code の実行ファイルが PATH にない場合は、`GRAPHAIT_CLAUDE_PATH` に絶対パスを指定してください。

動作確認に使ったバージョンは Codex CLI 0.171.0、Claude Code 2.1.331、Claude Agent SDK 0.3.331 です。

## 変更を確認する

| コマンド | 用途 |
| --- | --- |
| `make format` | コードの書式を整える |
| `make lint` | Lint を実行する |
| `make test` | テストを実行する |
| `make build` | 型を検査し、アプリをビルドする |

`main` 向けの PR と `main` への push では、CI がロックファイルに従って依存パッケージをインストールし、Lint・テスト・型検査・ビルドを実行します。

## 新しいバージョンを配布する

初回はリポジトリの Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にしてください。

1. `desktop/` の変更を `feat:` や `fix:` などの Conventional Commits で `main` に取り込みます。CI が通ると Release Please がリリース PR を作成または更新します。
2. リリース担当者がバージョンと `desktop/CHANGELOG.md` を確認して PR をマージします。Release Please が `vX.Y.Z` タグと GitHub Release を作成します。
3. 同じワークフローがタグのコードから配布ファイルをビルドし、すべてそろったら Release に添付します。失敗した場合は、その Actions 実行で **Re-run failed jobs** を選びます。

| OS | CPU | 配布形式 |
| --- | --- | --- |
| Windows | x64、Arm64 | インストーラー（.exe） |
| macOS | Intel、Apple Silicon、Universal（両対応） | .dmg |
| Linux | x64、Arm64 | .deb、.rpm |

初回はリポジトリの Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にします。リリース PR の内容を確認してマージすると、GitHub Actions が組み込みの `GITHUB_TOKEN` を使って配布ファイルを GitHub Release に添付します。署名、公証、Homebrew・Scoop の設定は[デスクトップ版の配布ガイド](registries.md)を参照してください。
