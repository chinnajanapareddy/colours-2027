#!/usr/bin/env bash
# Build a release from a git commit. Changes nothing that is running and never touches the database.
# Usage: release.sh <git-ref>     Run as the deploy user, from a clone of the repository.
set -euo pipefail

REF="${1:?Usage: release.sh <git-ref>}"
BASE="${COLOURS_BASE:-/opt/colours-2027}"
REPO="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
SHA="$(git -C "$REPO" rev-parse --short=12 "$REF^{commit}")"
NAME="$(date -u +%Y%m%d%H%M%S)-$SHA"
OUT="$BASE/releases/$NAME"

# Public build settings only (Firebase web config). API URLs are forced to same-origin below.
if [ -f "${COLOURS_BUILD_ENV:-/etc/colours-2027/build.env}" ]; then
  set -a; . "${COLOURS_BUILD_ENV:-/etc/colours-2027/build.env}"; set +a
fi
export VITE_API_BASE_URL="" VITE_API_URL="" VITE_COLOURS_AI_URL="" VITE_PUBLIC_SITE_URL=""
unset NODE_ENV

umask 022
mkdir -p "$OUT"
trap 'echo "Build failed; removing $OUT" >&2; rm -rf "$OUT"' ERR
git -C "$REPO" archive "$SHA" | tar -x -C "$OUT"

for app in . server manager-portal admin-portal stall-owner-portal; do
  (cd "$OUT/$app" && npm ci --include=dev --no-audit --no-fund)
done
(cd "$OUT/server" && npm test && npm run build)
for app in . manager-portal admin-portal stall-owner-portal; do
  (cd "$OUT/$app" && npm run build)
done

mkdir -p "$OUT/web"
cp -r "$OUT/dist" "$OUT/web/site"
cp -r "$OUT/manager-portal/dist" "$OUT/web/manager"
cp -r "$OUT/admin-portal/dist" "$OUT/web/admin"
cp -r "$OUT/stall-owner-portal/dist" "$OUT/web/stall-owner"
rm -rf "$OUT/node_modules" "$OUT/manager-portal/node_modules" "$OUT/admin-portal/node_modules" "$OUT/stall-owner-portal/node_modules"

# A build pointing at a developer machine must never ship.
if grep -rlE "(localhost|127\.0\.0\.1):(4000|517[3-7])" "$OUT/web"; then
  echo "The build above contains a local development URL." >&2
  false
fi
# Lets one-off scripts (seed, create-admin) read the production settings.
ln -s "${COLOURS_ENV_FILE:-/etc/colours-2027/server.env}" "$OUT/server/.env"
trap - ERR
echo "Release ready: $OUT"
echo "Activate with: sudo $OUT/deploy/scripts/activate.sh $NAME"
