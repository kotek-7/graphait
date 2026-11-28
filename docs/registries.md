# デスクトップ版のパッケージ公開

Release Please が安定版のタグを作り、electron-builder が OS ごとのインストーラーを作る。GitHub Release に全ファイルが添付されると、登録済みの配布先を更新する。同名の添付ファイルは SHA-256 が一致すれば再利用し、異なる場合はジョブを停止する。配布済みのバイナリを修正する場合は新しいバージョンを発行する。

## 初回登録

`packaging/` の定義は v0.4.1 の実ファイルを参照する。提出時には公開中の安定版を使用する。Graphait は MIT ライセンスで配布する。

| 配布先 | 最初に行う作業 | 登録後の更新 |
| --- | --- | --- |
| Homebrew | Universal DMG の署名・公証と起動を確認し、`packaging/homebrew/graphait.rb` を専用 Tap の `kotek-7/homebrew-tap` に置く | Graphait のリリースジョブが専用の deploy key で Cask を更新 |
| Scoop | `packaging/scoop/graphait.json` を専用 Bucket の `kotek-7/scoop-bucket` に置く | Graphait のリリースジョブが両アーキテクチャの URL と SHA-256 を更新 |
| Flathub | 同梱の Flatpak 定義はローカル配布用。Flathub 掲載用のマニフェストは作者が手書きし、作者自身が初回提出・レビュー対応を行う。[Flathub の方針](https://github.com/flathub/flathub/blob/master/AGENTS.md) | Flathub 側で external-data-checker の更新を有効にし、両アーキテクチャの deb を追跡 |
| WinGet | Windows で `winget validate --manifest packaging/winget` とローカルインストールを確認し、定義を `microsoft/winget-pkgs` の `manifests/k/kotek-7/Graphait/0.4.1/` に提出する。次版の自動更新は初版の取り込み後に有効化する | Microsoft の WingetCreate が更新 PR を提出 |
| AUR | AUR アカウントに専用 SSH 公開鍵を登録し、`graphait-bin` の名前と公開権限を確認する。`packaging/aur/PKGBUILD` を使い初回も公開ジョブから登録できる | deploy-aur が PKGBUILD と .SRCINFO を公開 |
| Snap Store | `graphait` の名前を登録し、利用者の CLI を実行するための classic confinement 承認を取得する。ローカルで両アーキテクチャの起動を確認する | Release の deb にある Electron アプリを snap pack で包み、Snapcraft Publish で stable に登録 |

Homebrew Tap の deploy key は Tap にのみ書き込みを許可し、秘密鍵を Graphait の Actions secret に設定する。

## 登録後のインストール

各配布先に初版が掲載されると、次のコマンドを利用できる。

| 環境 | コマンド |
| --- | --- |
| Windows / WinGet | `winget install --id kotek-7.Graphait -e` |
| Windows / Scoop | `scoop bucket add kotek-7 https://github.com/kotek-7/scoop-bucket` の後に `scoop install kotek-7/graphait` |
| macOS / Homebrew | `brew install --cask kotek-7/tap/graphait` |
| Linux / Flathub | `flatpak install flathub io.github.kotek_7.Graphait` |
| Linux / Snap | `sudo snap install graphait --classic` |
| Arch Linux / AUR | AUR ヘルパーを使用する場合は `yay -S graphait-bin` |

## GitHub Actions の設定

リポジトリの Actions variables と secrets を設定する。自動公開は登録を済ませた経路ごとに有効にする。

| Variable（値は `true`） | Secret | 用途 |
| --- | --- | --- |
| `PUBLISH_SCOOP` | `SCOOP_BUCKET_KEY` | 専用 Bucket の SSH deploy key |
| `PUBLISH_HOMEBREW` | `HOMEBREW_TAP_KEY` | 専用 Tap を更新する SSH 秘密鍵 |
| `PUBLISH_WINGET` | `WINGET_TOKEN` | winget-pkgs の fork と更新 PR に使用する GitHub トークン |
| `PUBLISH_AUR` | `AUR_SSH_KEY` | AUR アカウントに対応する SSH 秘密鍵 |
| `PUBLISH_SNAP` | `SNAPCRAFT_STORE_CREDENTIALS` | `graphait` のアップロードと stable へのリリースに限定した Snapcraft の export-login 出力 |

Snap は公開済み deb を展開して作る。Electron 本体の再ビルドは不要で、v0.4.1 にも手動公開を適用できる。classic のランチャーはホストの CLI を参照し、Electron のサンドボックス設定を引き継ぐ。

macOS の Developer ID 署名には `MAC_CSC_LINK`（証明書と秘密鍵を含む p12 の Base64）と `MAC_CSC_KEY_PASSWORD`、公証には `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID` を使う。Windows の証明書を使う場合は `WIN_CSC_LINK` と `WIN_CSC_KEY_PASSWORD` を設定する。初回提出時は、署名済みのバージョンに合わせて URL とチェックサムも更新する。

公開に失敗した場合は Actions の失敗ジョブを再実行する。最新の安定版に対して一つの配布先だけを選ぶには、次のように指定する。

```sh
gh workflow run registries.yml -f tag=v0.4.1 -f registry=aur
```

`registry` には `homebrew`、`scoop`、`aur`、`winget`、`snap` を指定できる。手動実行は指定先の variable が無効でも処理する。WinGet の完了は更新 PR の提出までで、利用者への反映はコミュニティリポジトリへのマージ後になる。[WingetCreate](https://github.com/microsoft/winget-create)
