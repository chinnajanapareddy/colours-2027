#!/usr/bin/env bash
# DESTRUCTIVE: replaces the database contents and uploads with a backup. Stop the API first.
# Usage: restore.sh <backup-dir> --yes
set -euo pipefail
[ "${2:-}" = "--yes" ] || { echo "Usage: restore.sh <backup-dir> --yes (overwrites the database and uploads)" >&2; exit 1; }
SRC="$(cd "$1" && pwd)"
. "$(dirname "$0")/db-env.sh"
cd / # the caller's directory may not be readable by this user
: "${MEDIA_DIR:?MEDIA_DIR not set}"

(cd "$SRC" && sha256sum --check SHA256SUMS)
pg_restore --clean --if-exists --no-owner --single-transaction --dbname="$PGDATABASE" "$SRC/database.dump"

# Keep the replaced files next to the restored ones until you have checked the result.
OLD="$MEDIA_DIR/.before-restore-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$OLD"
find "$MEDIA_DIR" -mindepth 1 -maxdepth 1 ! -name '.before-restore-*' -exec mv -t "$OLD" {} +
tar -C "$MEDIA_DIR" -xzf "$SRC/uploads.tar.gz"
echo "Restored from $SRC. Previous uploads are in $OLD"
