# Graphait

Graphait は、AI との設計相談をグラフで進めるツールです。指示と回答が一組でノードに残り、次の質問に使う会話を枝ごとに選べます。

## 開発を始める

フロントエンドは Electron + React + TypeScript + Tailwind CSS で作っています。ランタイムは [mise](https://mise.jdx.dev/) で管理します。

```sh
# macOS で mise が未導入の場合は brew install mise
make setup   # Node と pnpm を入れ、依存をインストールする
make dev     # Electron のウィンドウを開く
```

### Ubuntu 24.04 で SUID sandbox エラーが出る場合

`make setup` の後に、次のコマンドをリポジトリ直下で実行します。

```sh
make setup-sandbox
make dev
```

`setup-sandbox` はこのチェックアウトの Electron 実行パスに限り、ユーザー名前空間を許可する AppArmor プロファイルを登録します。登録時に sudo が必要です。Electron の更新などで実行パスが変わった場合は、同じコマンドで登録し直します。[Ubuntu のユーザー名前空間制限](https://documentation.ubuntu.com/release-notes/24.04/#unprivileged-user-namespace-restrictions)

| コマンド | 内容 |
| --- | --- |
| `make dev` | 開発モードで起動する |
| `make build` | 型を検査して、ビルドする |
| `make test` | テストを実行する |
| `make lint` | Lint を実行する |
| `make format` | コードを整形する |

新しい回答や設計文書の生成には、ログイン済みの Codex CLI を使います。

## 現在の状態

ブラウザー版から Electron 版への置き換えを進めています。

- 移植済み: 会話履歴の組み立て（`desktop/src/renderer/src/domain/`）
- 未移植: グラフの画面と操作、保存、生成の呼び出し

ブラウザー版の実装は Git の履歴から参照できます。

## 会話の進め方

次の操作を、置き換え後の画面で実現します。

- **続きを聞く**　回答の下に次の指示を書き、Enter キーで送信します。
- **複数の枝を引き継ぐ**　入力欄の横の選択ボタンを押し、使いたい回答を選んで確定します。
- **同じ条件で再生成する**　回答を右クリックし、「同じ条件で別の回答を生成」を選びます。元の回答を残し、同じ親から新しいノードを作ります。
- **設計文書を読む**　文書アイコンを押すとノードが裏返ります。初回はそこまでの会話から文書を作成し、以降は保存した文書を表示します。Markdown 形式でダウンロードできます。

## 設計資料

- [会話履歴と設計文書](docs/conversation.md)
- [会話グラフの UI 設計と Blender の操作体系](docs/interface.md)
- [チケット](docs/tickets/README.md)

## CI とリリース

`main` 向けの PR と `main` への push で、依存関係をロックファイルからインストールし、Lint・テスト・型検査・ビルドを実行します。

1. `desktop/` の変更を Conventional Commits（例：`feat:`、`fix:`）として `main` に取り込みます。CI が通ると Release Please がリリース PR を作成・更新します。
2. バージョンと `desktop/CHANGELOG.md` を確認してリリース PR をマージすると、Release Please が `vX.Y.Z` タグと GitHub Release を作成します。
3. 同じワークフローがそのタグから 以下の配布ファイルをビルドし、すべてそろった時点で Release に添付します。失敗した場合は該当する Actions 実行の「Re-run failed jobs」から再開できます。

| OS | CPU | 配布形式 |
| --- | --- | --- |
| Windows | x64、Arm64 | インストーラー（.exe） |
| macOS | Intel、Apple Silicon、Universal（両対応） | .dmg |
| Linux | x64、Arm64 | .deb、.rpm |

初回はリポジトリの Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にします。ワークフローは組み込みの `GITHUB_TOKEN` を使い、PR の承認とマージは人が行います。配布ファイルへのコード署名と macOS の公証は設定していません。
