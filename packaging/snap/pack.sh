#!/usr/bin/env bash
set -euo pipefail

deb=$1
output=$2
version=$(dpkg-deb -f "$deb" Version)
arch=$(dpkg-deb -f "$deb" Architecture)
[[ $(dpkg-deb -f "$deb" Package) == graphait ]]
[[ "$arch" == amd64 || "$arch" == arm64 ]]
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
dpkg-deb -x "$deb" "$stage/deb"
root=$stage/snap
mkdir -p "$root/meta/gui"
mv "$stage/deb/opt/Graphait" "$root/app"
cp "$stage/deb/usr/share/icons/hicolor/512x512/apps/graphait.png" "$root/meta/gui/icon.png"
sed -e 's|^Exec=.*|Exec=graphait %U|' -e "s|^Icon=.*|Icon=\${SNAP}/meta/gui/icon.png|" \
    "$stage/deb/usr/share/applications/graphait.desktop" > "$root/meta/gui/graphait.desktop"
cat > "$root/meta/snap.yaml" <<META
name: graphait
version: '$version'
summary: Graph-based workspace for coding agents
description: Branch and merge conversations with your locally installed Codex or Claude Code.
base: core24
license: MIT
grade: stable
confinement: classic
architectures: [$arch]
apps:
  graphait:
    command: app/graphait
META
snap pack "$root" "$output"
