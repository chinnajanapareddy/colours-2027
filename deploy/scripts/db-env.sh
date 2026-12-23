# Sourced by backup.sh and restore.sh. Turns DATABASE_URL into PG* variables so the
# password never appears in the process list.
ENV_FILE="${COLOURS_ENV_FILE:-/etc/colours-2027/server.env}"
env_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1; }
DATABASE_URL="${DATABASE_URL:-$(env_value DATABASE_URL)}"
[ -n "$DATABASE_URL" ] || { echo "DATABASE_URL not found in $ENV_FILE" >&2; exit 1; }
MEDIA_DIR="${MEDIA_DIR:-$(env_value MEDIA_DIR)}"
eval "$(DATABASE_URL="$DATABASE_URL" node -e '
  const u = new URL(process.env.DATABASE_URL);
  const q = (v) => "\x27" + String(v).replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
  const set = (k, v) => v && console.log(`export ${k}=${q(v)}`);
  set("PGHOST", u.searchParams.get("host") || u.hostname);
  set("PGPORT", u.port || "5432");
  set("PGUSER", decodeURIComponent(u.username));
  set("PGPASSWORD", decodeURIComponent(u.password));
  set("PGDATABASE", u.pathname.slice(1));
')"
