#!/usr/bin/env bash
# Switch "current" to a release, restart the API and check it. Returns to the old release if the check fails.
# Usage: sudo activate.sh <release-name>    |    sudo activate.sh --rollback
set -euo pipefail

BASE="${COLOURS_BASE:-/opt/colours-2027}"
RESTART="${COLOURS_RESTART:-systemctl restart colours-2027}"
CHECK_URL="${COLOURS_CHECK_URL:-http://127.0.0.1:4000/api/festival}" # reads from PostgreSQL

NAME="${1:?Usage: activate.sh <release-name> | --rollback}"
if [ "$NAME" = "--rollback" ]; then
  NAME="$(cat "$BASE/previous" 2>/dev/null)" || { echo "No previous release recorded." >&2; exit 1; }
fi
TARGET="$BASE/releases/$NAME"
[ -f "$TARGET/server/dist/index.js" ] && [ -f "$TARGET/web/admin/index.html" ] || { echo "Not a complete release: $TARGET" >&2; exit 1; }
OLD="$(basename "$(readlink "$BASE/current" 2>/dev/null)" 2>/dev/null || true)"

switch_to() {
  ln -sfn "$BASE/releases/$1" "$BASE/current.new"
  mv -T "$BASE/current.new" "$BASE/current" # atomic
  $RESTART
}
healthy() {
  for _ in $(seq 1 30); do
    curl -fsS -m 3 -o /dev/null "$CHECK_URL" && return 0
    sleep 1
  done
  return 1
}

if switch_to "$NAME" && healthy; then
  if [ -n "$OLD" ] && [ "$OLD" != "$NAME" ]; then echo "$OLD" > "$BASE/previous"; fi
  echo "Live: $NAME"
else
  echo "Health check failed for $NAME." >&2
  if [ -n "$OLD" ] && [ "$OLD" != "$NAME" ]; then
    switch_to "$OLD" && healthy && echo "Returned to $OLD." >&2 || echo "Rollback to $OLD also failed; check journalctl -u colours-2027." >&2
  fi
  exit 1
fi
