#!/usr/bin/env bash
# Build a Pages artifact from the two verified release packages.
set -euo pipefail
version=${1:?expected release version}
packages=$(realpath "${2:?expected package directory}")
site=$(realpath -m "${3:?expected empty Pages directory}")
config=$(cd "$(dirname "$0")" && pwd)
repository="$site/apt"
if [[ -e "$repository" ]]; then
  echo "APT output already exists: $repository" >&2
  exit 1
fi
files=()
for arch in amd64 arm64; do
  file="$packages/graphait_${version}_${arch}.deb"
  [[ $(dpkg-deb -f "$file" Package) == graphait ]]
  [[ $(dpkg-deb -f "$file" Version) == "$version" ]]
  [[ $(dpkg-deb -f "$file" Architecture) == "$arch" ]]
  files+=("$file")
done

state=$(mktemp -d)
trap 'rm -rf "$state"' EXIT
mkdir -p "$repository"
reprepro --basedir "$state" --confdir "$config" --outdir "$repository" \
  includedeb stable "${files[@]}"
fingerprint=$(awk '/^SignWith:/ {print $2}' "$config/distributions")
gpg --batch --export "$fingerprint" > "$repository/graphait.gpg"
gpgv --keyring "$repository/graphait.gpg" "$repository/dists/stable/InRelease"
cp "$config/graphait.sources" "$repository/"
