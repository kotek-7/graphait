#!/bin/sh
set -eu

# Resolve pnpm's symlink: AppArmor attaches to the executable's physical path.
cd "$(dirname "$0")/.."
electron=$(realpath -e desktop/node_modules/electron/dist/electron) || {
  echo '先に make setup を実行してください。' >&2
  exit 1
}
case "$electron" in
  *[!a-zA-Z0-9/._@+=:\ -]*)
    echo 'AppArmor のパスとして扱えない文字が含まれています。' >&2
    exit 1 ;;
esac
checkout=$(pwd -P)
hash=$(printf '%s' "$checkout" | sha256sum | cut -c1-16)
name="graphait-dev-$hash"
profile=$(mktemp)
trap 'rm -f "$profile"' EXIT
cat > "$profile" <<EOF
abi <abi/4.0>,
include <tunables/global>

profile $name "$electron" flags=(unconfined) {
  userns,
}
EOF

apparmor_parser -Q -T "$profile"
target="/etc/apparmor.d/$name"
printf 'Electron: %s\nAppArmor: %s\n' "$electron" "$target"
sudo install -o root -g root -m 0644 "$profile" "$target"
sudo apparmor_parser -r "$target"
