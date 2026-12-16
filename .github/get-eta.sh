#!/usr/bin/env bash
# Download Eta $ETA_VERSION into the runner's temporary folder, put it on the
# PATH of later steps, and set ETA_PREFIX. `get-eta.sh sdk` adds the SDK.
set -euo pipefail

if [ "$RUNNER_OS" = Windows ]; then
  platform=win-x64 ext=zip
  temp=$(cygpath -m "$RUNNER_TEMP")
  # Windows' own tar, which reads zips; unzip objects to Eta's.
  tar=$(cygpath "$SYSTEMROOT")/System32/tar.exe
else
  platform=linux-x86_64 ext=tar.gz
  temp=$RUNNER_TEMP
  tar=tar
fi

# Both archives unpack into the same folder.
archives=(eta)
if [ "${1:-}" = sdk ]; then archives+=(eta-sdk); fi
cd "$temp"
for name in "${archives[@]}"; do
  file="$name-v$ETA_VERSION-$platform.$ext"
  curl -fsSL --retry 3 -o "$file" "https://github.com/lewismj/eta/releases/download/v$ETA_VERSION/$file"
  "$tar" -xf "$file"
done

prefix="$temp/eta-v$ETA_VERSION-$platform"
"$prefix/bin/eta" --version
echo "ETA_PREFIX=$prefix" >> "$GITHUB_ENV"
echo "$prefix/bin" >> "$GITHUB_PATH"
