# Graphait のインストールと更新

[GitHub Releases](https://github.com/kotek-7/graphait/releases) を開き、**Assets** にお使いの OS 用のファイルがあるリリースを選びます。Homebrew や Scoop をお使いなら、下のコマンドからもインストールできます。

## macOS

**ファイルから**　`.dmg` を開き、Graphait を「アプリケーション」に入れます。ファイル名に `universal` が付いたものは、Apple Silicon と Intel Mac の両方で使えます。

**Homebrew から**　ターミナルで次のコマンドを実行します。

```sh
brew install --cask kotek-7/tap/graphait
```

更新には `brew upgrade --cask graphait` を使います。

## Windows

**ファイルから**　端末の CPU に合う `x64-setup.exe` または `arm64-setup.exe` を開き、画面の案内に従います。

**Scoop から**　初回に配布元を登録します。Scoop が端末に合うファイルを選びます。

```powershell
scoop bucket add kotek-7 https://github.com/kotek-7/scoop-bucket
scoop install kotek-7/graphait
```

更新するときは `scoop update` で配布情報を取得してから、`scoop update graphait` を実行します。

## Linux

Debian・Ubuntu 系なら `.deb`、Fedora 系なら `.rpm` を選びます。ダウンロードしたファイルをパッケージ管理ツールで開いてください。新しいバージョンも同じ手順でインストールできます。

Debian・Ubuntu で GitHub CLI を使う場合は、空のディレクトリで次のように取得できます。`TAG` には Assets にパッケージがあるリリースのタグを指定します。

```sh
TAG=v0.5.0
gh release download "$TAG" -R kotek-7/graphait --pattern "graphait_*_$(dpkg --print-architecture).deb"
sudo apt install ./graphait_*.deb
```

初めて起動すると「ロボ研の工具貸出」が開きます。[サンプルで試す会話グラフの使い方](usage.md)
