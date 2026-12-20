#!/usr/bin/env bash
# Name an admin, or give one a new password:  ./create-admin.sh NAME
# NAME is the person as the sign-in names them (their GitHub name). The
# password, at least 12 characters, is asked for twice and not shown. It is
# kept only as a slow hash, in $MAUI_DATA/maui.admins. A running Maui sees
# the change at once.
set -euo pipefail
. "$(dirname "$0")/common.sh"
name="${1:?give the name of the admin, as the sign-in names them}"
read -rsp "Admin password for $name: " first; echo
read -rsp "Again: " second; echo
[ "$first" = "$second" ] || { echo "the two passwords differ" >&2; exit 1; }
# Not `eta run`, which would refresh the modules that a running Maui has
# open: tools/admin.eta, run by etai, needs only the admins file's code.
cd "$MAUI_HOME"
stdlib="$(dirname "$(command -v eta)")/../stdlib"
paths="src$(for d in .eta/modules/*/src; do printf ':%s' "$d"; done):$stdlib"
printf '%s\n%s\n' "$first" "$second" | etai --path "$paths" tools/admin.eta -- "$name" "$ADMINS"
chmod 600 "$ADMINS"
