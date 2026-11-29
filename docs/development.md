# Graphait の開発者ガイド

Graphait のデスクトップアプリは `desktop/` にあります。Electron、React、TypeScript、Tailwind CSS を使っています。

会話を引き継ぐ仕組みは[会話履歴と設計文書](conversation.md)、画面の仕様は[会話グラフの表示と操作](interface.md)を参照してください。

## ソースから起動する

Git、Make、[mise](https://mise.jdx.dev/) を用意します。macOS では Homebrew の `brew install mise` で mise をインストールできます。準備ができたら、リポジトリを取得して起動しましょう。

```sh
git clone https://github.com/kotek-7/graphait.git
cd graphait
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

## エージェントに最初の質問を送る

使いたい CLI をインストールしてログインします。アプリの「設定」でエージェントを選び、新しい Space の空のカードから質問できます。起動コマンドで指定する場合は、次のどちらかを使います。

```sh
GRAPHAIT_AGENT=codex make dev
GRAPHAIT_AGENT=claude make dev
```

いずれも、まだ回答や設計文書を生成していない Space では画面の設定より優先されます。生成済みの Space は最初に使ったエージェントを引き継ぎます。Claude Code の実行ファイルが PATH にない場合は、`GRAPHAIT_CLAUDE_PATH` に絶対パスを指定してください。

動作確認に使ったバージョンは Codex CLI 0.171.0、Claude Code 2.1.331、Claude Agent SDK 0.3.331 です。

## PR を出す前に

| コマンド | 用途 |
| --- | --- |
| `make format` | コードの書式を整える |
| `make lint` | Lint を実行する |
| `make test` | テストを実行する |
| `make build` | 型を検査し、アプリをビルドする |

`main` 向けの PR と `main` への push では、CI がロックファイルに従って依存パッケージをインストールし、Lint・テスト・型検査・ビルドを実行します。

## リリース担当者向けの公開手順

初回はリポジトリの Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にしてください。

1. `desktop/` の変更を `feat:` や `fix:` などの Conventional Commits で `main` に取り込みます。CI が通ると Release Please がリリース PR を作成または更新します。
2. リリース担当者がバージョンと `desktop/CHANGELOG.md` を確認して PR をマージします。Release Please が `vX.Y.Z` タグと GitHub Release を作成します。
3. 同じワークフローがタグのコードから配布ファイルをビルドし、すべてそろったら Release に添付します。失敗した場合は、その Actions 実行で **Re-run failed jobs** を選びます。

| OS | CPU | 配布形式 |
| --- | --- | --- |
| Windows | x64、Arm64 | インストーラー（.exe） |
| macOS | Intel、Apple Silicon、Universal（両対応） | .dmg |
| Linux | x64、Arm64 | .deb、.rpm |

### Debian / Ubuntu の APT リポジトリ

Release に添付した amd64・arm64 の両方の `.deb` を SHA-256 で照合し、`reprepro` で索引を作って GitHub Pages の `/apt/` に公開します。公開先は Settings → Pages → Source で **GitHub Actions** を選びます。

署名鍵は Actions シークレット `APT_SIGNING_KEY` に ASCII armor 形式で登録します。使う鍵のフィンガープリントは [distributions](../packaging/apt/distributions) の `SignWith` で指定します。公開する `graphait.sources` は `Signed-By` でこのリポジトリ専用の鍵を参照します。

初回は APT ワークフローの `main` へのマージ時に最新の安定版を公開します。以後は Release への添付完了後に自動公開します。最新の安定版を再公開する場合：

```sh
gh workflow run apt.yml --ref main
```

### Homebrew と Scoop の配布設定

GitHub Releases に配布ファイルがそろうと、有効にした配布先のバージョンと SHA-256 を Actions が更新します。

| 配布先 | Actions 変数 | Actions シークレット |
| --- | --- | --- |
| [Homebrew Tap](https://github.com/kotek-7/homebrew-tap) | `PUBLISH_HOMEBREW=true` | `HOMEBREW_TAP_KEY` |
| [Scoop Bucket](https://github.com/kotek-7/scoop-bucket) | `PUBLISH_SCOOP=true` | `SCOOP_BUCKET_KEY` |

各シークレットには、対象の配布リポジトリに書き込める SSH デプロイキーの秘密鍵を設定します。

macOS の Developer ID 署名には `MAC_CSC_LINK`（Base64 形式の p12）と `MAC_CSC_KEY_PASSWORD`、公証には `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID` を設定します。Windows の署名には `WIN_CSC_LINK` と `WIN_CSC_KEY_PASSWORD` を使います。

配布先の更新に失敗したら、最新の安定版について該当のジョブを再実行します。Graphait のリポジトリで次のコマンドを実行し、Scoop の場合は `registry=scoop` を指定します。

```sh
tag=$(gh release view --json tagName --jq .tagName)
gh workflow run registries.yml -f tag="$tag" -f registry=homebrew
```

[インストールと使い方](../README.md#インストール)
