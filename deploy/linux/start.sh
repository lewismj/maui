#!/usr/bin/env bash
# Start Maui's hosted service: make MongoDB ready (its collections and
# indexes, if MAUI_MONGO_URI is set), then serve on 127.0.0.1:$MAUI_PORT.
#   ./start.sh              in the background; ./stop.sh ends it
#   ./start.sh --foreground for systemd (maui.service)
set -euo pipefail
. "$(dirname "$0")/common.sh"
if running; then echo "Maui is running already (process $(cat "$PID_FILE"))"; exit 0; fi
cd "$MAUI_HOME"

if [ -n "${MAUI_MONGO_URI:-}" ]; then
  eta run --quiet -- setup --mongo-db "$MAUI_MONGO_DB"
else
  echo "MAUI_MONGO_URI is empty: MongoDB setup skipped"
fi

serve=(eta run --quiet -- serve --port "$MAUI_PORT" --user-header "$MAUI_USER_HEADER"
       --admins "$ADMINS" --max-pages "$MAUI_MAX_PAGES")
# Where runs are kept: MAUI_STORE if set, else the Database page's choice.
[ -n "${MAUI_STORE:-}" ] && serve+=(--db "$MAUI_STORE")
[ -n "${MAUI_SIGN_IN_URL:-}" ] && serve+=(--sign-in-url "$MAUI_SIGN_IN_URL")
if [ "${1:-}" = "--foreground" ]; then
  echo $$ >"$PID_FILE"
  exec "${serve[@]}"
fi

: >"$LOG_FILE"
nohup "${serve[@]}" >>"$LOG_FILE" 2>&1 &
echo $! >"$PID_FILE"
# Its address, with the token Caddy needs (MAUI_TOKEN in the Caddyfile).
for _ in $(seq 150); do
  grep -q "eta-ui: http" "$LOG_FILE" && break
  running || { echo "Maui stopped while starting; see $LOG_FILE" >&2; tail -5 "$LOG_FILE" >&2; exit 1; }
  sleep 0.2
done
url="$(grep -m1 -o "http://[^ ]*" "$LOG_FILE" || true)"
[ -n "$url" ] || { echo "Maui did not say its address; see $LOG_FILE" >&2; exit 1; }
echo "${url##*\?t=}" >"$MAUI_DATA/token"
echo "Maui is running (process $(cat "$PID_FILE")) at $url"
echo "Its token is in $MAUI_DATA/token; the log is $LOG_FILE"
