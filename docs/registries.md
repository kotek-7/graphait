# デスクトップ版の配布

Release Please のリリース PR をマージすると、GitHub Actions が安定版のタグを作り、electron-builder で各 OS のインストーラーをビルドする。全ファイルを [GitHub Releases](https://github.com/kotek-7/graphait/releases/latest) に添付した後、同じワークフローが Homebrew Tap と Scoop Bucket のバージョンと SHA-256 を更新する。

## インストールと更新

| 環境 | インストール | 更新 |
| --- | --- | --- |
| macOS | `brew install --cask kotek-7/tap/graphait` | `brew upgrade --cask graphait` |
| Windows | 初回に `scoop bucket add kotek-7 https://github.com/kotek-7/scoop-bucket` を実行し、`scoop install kotek-7/graphait` | `scoop update graphait` |
| Linux | GitHub Releases から環境に合う deb または rpm を取得してインストール | 新しいバージョンのパッケージを同じ手順でインストール |

Debian・Ubuntu で GitHub CLI を使って最新版を取得する例を示す。空のディレクトリで実行する。

```sh
gh release download -R kotek-7/graphait --pattern "graphait_*_$(dpkg --print-architecture).deb"
sudo apt install ./graphait_*.deb
```

## 公開ジョブの設定

| 公開先 | Actions variable | Actions secret |
| --- | --- | --- |
| [Homebrew Tap](https://github.com/kotek-7/homebrew-tap) | `PUBLISH_HOMEBREW=true` | `HOMEBREW_TAP_KEY` |
| [Scoop Bucket](https://github.com/kotek-7/scoop-bucket) | `PUBLISH_SCOOP=true` | `SCOOP_BUCKET_KEY` |

各 secret には対応する配布先だけに書き込める SSH deploy key を設定する。Homebrew は Universal DMG、Scoop は x64・arm64 の Windows インストーラーを参照する。

macOS の Developer ID 署名には `MAC_CSC_LINK`（p12 の Base64）と `MAC_CSC_KEY_PASSWORD`、公証には `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID` を使う。Windows の署名には `WIN_CSC_LINK` と `WIN_CSC_KEY_PASSWORD` を使う。

失敗した配布先だけを再実行するときは、最新の安定版タグと `homebrew` または `scoop` を指定する。

```sh
gh workflow run registries.yml -f tag=v0.5.0 -f registry=homebrew
```
