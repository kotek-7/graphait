# Graphait デスクトップ版のインストールと更新

## macOS

Homebrew で Graphait をインストールする。Apple Silicon と Intel Mac は同じ Cask を使う。

```sh
brew install --cask kotek-7/tap/graphait
```

更新には `brew upgrade --cask graphait` を使う。

## Windows

初回は Scoop に Graphait の Bucket を登録してからインストールする。Scoop が x64・arm64 のうち端末に合うインストーラーを選ぶ。

```powershell
scoop bucket add kotek-7 https://github.com/kotek-7/scoop-bucket
scoop install kotek-7/graphait
```

更新には `scoop update graphait` を使う。

## Linux

[最新の安定版](https://github.com/kotek-7/graphait/releases/latest)から、ディストリビューションと CPU に合う `.deb` または `.rpm` を取得する。更新時も新しいパッケージを同じ手順でインストールする。

Debian・Ubuntu で GitHub CLI を使う場合は、空のディレクトリで次のコマンドを実行する。

```sh
gh release download -R kotek-7/graphait --pattern "graphait_*_$(dpkg --print-architecture).deb"
sudo apt install ./graphait_*.deb
```

## メンテナー向けの公開手順

Release Please が作成したリリース PR をマージすると、GitHub Actions が安定版のタグを作成し、electron-builder で各 OS のインストーラーをビルドする。すべてのファイルが GitHub Releases に揃うと、Homebrew Cask と Scoop マニフェストのバージョンと SHA-256 が自動で更新される。

| 配布先 | Actions 変数 | Actions シークレット |
| --- | --- | --- |
| [Homebrew Tap](https://github.com/kotek-7/homebrew-tap) | `PUBLISH_HOMEBREW=true` | `HOMEBREW_TAP_KEY` |
| [Scoop Bucket](https://github.com/kotek-7/scoop-bucket) | `PUBLISH_SCOOP=true` | `SCOOP_BUCKET_KEY` |

各シークレットには、対象の配布リポジトリに書き込める SSH デプロイキーの秘密鍵を設定する。

macOS の Developer ID 署名には `MAC_CSC_LINK`（Base64 形式の p12）と `MAC_CSC_KEY_PASSWORD`、公証には `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID` を設定する。Windows の署名には `WIN_CSC_LINK` と `WIN_CSC_KEY_PASSWORD` を使う。

配布先の更新に失敗した場合は、最新の安定版について該当のジョブを再実行する。Graphait のリポジトリで次のコマンドを実行し、Scoop の場合は `registry=scoop` を指定する。

```sh
tag=$(gh release view --json tagName --jq .tagName)
gh workflow run registries.yml -f tag="$tag" -f registry=homebrew
```
