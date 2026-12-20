#!/usr/bin/env bash
# Stop Maui's hosted service. Runs being played stop where they are; they
# carry on from there at the next start.
set -uo pipefail
. "$(dirname "$0")/common.sh"
if ! running; then echo "Maui is not running"; rm -f "$PID_FILE"; exit 0; fi
pid="$(cat "$PID_FILE")"
# eta run starts the program as a child of its own.
children="$(pgrep -P "$pid" || true)"
kill $children "$pid" 2>/dev/null || true
for _ in $(seq 75); do
  kill -0 "$pid" 2>/dev/null || break
  sleep 0.2
done
if kill -0 "$pid" 2>/dev/null; then kill -9 $children "$pid" 2>/dev/null || true; fi
rm -f "$PID_FILE"
echo "Maui has stopped"
