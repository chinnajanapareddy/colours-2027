#!/usr/bin/env bash
# Apply the schema and every migration in order. Safe to repeat. Back up first.
# Run as the "colours" user so the application owns its tables. Inserts no accounts or sample records.
set -euo pipefail
. "$(dirname "$0")/db-env.sh"
DB="$(cd "$(dirname "$0")/../../server/database" && pwd)"
for file in "$DB/schema.sql" "$DB"/migrations/*.sql; do
  echo "Applying ${file##*/}"
  psql --quiet --no-psqlrc --set=ON_ERROR_STOP=1 --single-transaction --file="$file" > /dev/null
done
