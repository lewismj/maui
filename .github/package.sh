#!/usr/bin/env bash
# Make dist/maui-<version>.zip: the committed files, with the chess sidecars
# for Windows and Linux that are in native/chess/libs/. Prints the version.
set -euo pipefail

cd "$(dirname "$0")/.."
version=$(sed -n 's/^version = "\([0-9.]*\)".*/\1/p' eta.toml | head -n 1)
[ -n "$version" ] || { echo "eta.toml has no version" >&2; exit 1; }
name="maui-$version"

rm -rf dist
mkdir dist
git archive --prefix="$name/" HEAD | tar -x -C dist
rm -rf "dist/$name/.github"

chess="dist/$name/native/chess"
mkdir -p "$chess/libs/amd64"
# Record each library's checksum in the manifest, which `eta update` checks.
add() {
  cp "native/chess/libs/amd64/$2" "$chess/libs/amd64/"
  cmake -DMANIFEST="$PWD/$chess/eta.toml" -DLIBRARY="$PWD/$chess/libs/amd64/$2" -DTRIPLE="$1" \
    -P native/chess/cmake/WriteSha256.cmake >&2
}
add x86_64-pc-windows-msvc maui_chess.dll
add x86_64-unknown-linux-gnu libmaui_chess.so

(cd dist && zip -qr "$name.zip" "$name" && sha256sum "$name.zip" > "$name.zip.sha256")
rm -rf "dist/$name"
echo "$version"
