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

## エージェントを選ぶ

右上の「設定」を開き、「エージェント」で Codex または Claude Code を選びます。初期値は Codex です。使いたいエージェントの CLI を端末にインストールし、ログインしておいてください。

最初の回答や設計文書を作る前は、選択がすぐに反映されます。一度生成に成功した Space は、再起動後も同じエージェントを使います。設定の変更はまだ生成していない Space に適用されます。

起動時に指定する場合は `GRAPHAIT_AGENT=codex make dev` または `GRAPHAIT_AGENT=claude make dev` を使います。まだ生成していない Space では、この指定が画面の設定より優先されます。Claude Code の実行ファイルが PATH にない場合は、絶対パスを `GRAPHAIT_CLAUDE_PATH` に指定してください。

動作確認済みのバージョンは Codex CLI 0.171.0、Claude Code 2.1.331（Claude Agent SDK 0.3.331）です。

## 会話の進め方

- **続きを聞く**　回答の下に次の指示を書き、Enter キーで送信します。
- **複数の枝を引き継ぐ**　入力欄の横の選択ボタンを押し、使いたい回答を選んで確定します。
- **設計文書を読む**　ノードの文書アイコンを押すと、そのノードまでの会話から設計文書を作成します。もう一度押すと回答に戻ります。次に開くと、作成済みの文書が表示されます。

左上の Space 名から、Space の作成と切り替えができます。新しい Space は空の下書きから始まります。生成中に切り替えても、回答は元の Space に届きます。

会話、下書き、ノードの配置、設計文書は、この端末の Electron ユーザーデータディレクトリにある `spaces.sqlite` に保存されます。再起動すると最後に開いた Space が表示されます。

同じ条件で別の回答を作る操作と、設計文書の Markdown ダウンロードは今後の移植対象です。ブラウザー版の実装は Git の履歴から参照できます。

## 設計資料

- [会話履歴と設計文書](docs/conversation.md)
- [会話グラフの UI 設計と Blender の操作体系](docs/interface.md)
- [チケット](docs/tickets/README.md)

## CI とリリース

`main` 向けの PR と `main` への push で、依存関係をロックファイルからインストールし、Lint・テスト・型検査・ビルドを実行します。

1. `desktop/` の変更を Conventional Commits（例：`feat:`、`fix:`）として `main` に取り込みます。CI が通ると Release Please がリリース PR を作成・更新します。
2. バージョンと `desktop/CHANGELOG.md` を確認してリリース PR をマージすると、Release Please が `vX.Y.Z` タグと GitHub Release を作成します。
3. 同じワークフローがそのタグから以下の配布ファイルをビルドし、すべてそろった時点で Release に添付します。失敗した場合は該当する Actions 実行の「Re-run failed jobs」から再開できます。

| OS | CPU | 配布形式 |
| --- | --- | --- |
| Windows | x64、Arm64 | インストーラー（.exe） |
| macOS | Intel、Apple Silicon、Universal（両対応） | .dmg |
| Linux | x64、Arm64 | .deb、.rpm |

初回はリポジトリの Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にします。ワークフローは組み込みの `GITHUB_TOKEN` を使い、PR の承認とマージは人が行います。配布ファイルへのコード署名と macOS の公証は設定していません。
