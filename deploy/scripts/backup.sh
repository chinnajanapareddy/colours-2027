#!/usr/bin/env bash
# Database and uploads backup with checksums. Run as the "colours" user. Copy the result off the server.
set -euo pipefail
umask 077
. "$(dirname "$0")/db-env.sh"
cd / # the caller's directory may not be readable by this user

ROOT="${BACKUP_DIR:-/var/backups/colours-2027}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
NAME="$(date -u +%Y%m%dT%H%M%SZ)"
TMP="$ROOT/.$NAME.partial"
mkdir -p "$TMP"
trap 'rm -rf "$TMP"' EXIT

pg_dump --format=custom --file="$TMP/database.dump"
pg_restore --list "$TMP/database.dump" > /dev/null # fails if the dump is unreadable
# tar status 1 only means a file changed while being read (an upload in progress).
tar -C "${MEDIA_DIR:?MEDIA_DIR not set}" --exclude=./stories/.tmp -czf "$TMP/uploads.tar.gz" . || [ $? -eq 1 ]
(cd "$TMP" && sha256sum database.dump uploads.tar.gz > SHA256SUMS)
mv "$TMP" "$ROOT/$NAME"
find "$ROOT" -mindepth 1 -maxdepth 1 -type d -name '20*' -mtime +"$KEEP_DAYS" -exec rm -rf {} +
echo "$ROOT/$NAME"
