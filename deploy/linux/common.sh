# Read by start.sh, stop.sh and create-admin.sh: loads maui.env and sets the
# paths they share.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MAUI_ENV="${MAUI_ENV:-$HERE/maui.env}"
if [ ! -f "$MAUI_ENV" ]; then
  echo "no settings: copy $HERE/maui.env.example to $MAUI_ENV and fill it in" >&2
  exit 1
fi
set -a
# shellcheck disable=SC1090
. "$MAUI_ENV"
set +a
: "${MAUI_HOME:?MAUI_HOME is not set in $MAUI_ENV}" "${MAUI_DATA:?MAUI_DATA is not set in $MAUI_ENV}"
MAUI_PORT="${MAUI_PORT:-28090}" MAUI_USER_HEADER="${MAUI_USER_HEADER:-X-Maui-User}" MAUI_MAX_PAGES="${MAUI_MAX_PAGES:-200}"
MAUI_MONGO_DB="${MAUI_MONGO_DB:-maui}"
[ -n "${ETA_BIN:-}" ] && PATH="$ETA_BIN:$PATH"
export PATH ETA_UI=none
PID_FILE="$MAUI_DATA/maui.pid" LOG_FILE="$MAUI_DATA/maui.log" ADMINS="$MAUI_DATA/maui.admins" DB="$MAUI_DATA/maui.duckdb"
mkdir -p "$MAUI_DATA"

running() { [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; }
