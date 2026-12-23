# COLOURS 2027: production deployment

Nothing in this repository deploys by itself. Every step below is run by a person.

Replace `example.com` with the real domain. Commands assume Ubuntu 24.04 and a sudo-capable user (called the deploy user).

## 1. Checklist

**Decide before launch**
- [ ] Review the [open security findings](#4-security-findings) and accept or fix each one.
- [ ] The public Stories feed shows five built-in sample posts beside real ones (`src/lib/stories.ts`). Keep or remove.
- [ ] Enter real stalls, menus and offers. Production setup loads none.
- [ ] Confirm the AI provider keys to enable, if any. They cost money and can be called without sign-in.
- [ ] Merge the pull request, or choose the exact commit to release.

**Server**
- [ ] DNS A/AAAA records point to the VPS (domain and `www`).
- [ ] Firewall allows only SSH, 80 and 443. PostgreSQL and port 4000 are not public.
- [ ] Node.js 22.12+ at `/usr/bin/node`, PostgreSQL 14+, Nginx, Certbot, git, curl.
- [ ] At least 2 GB RAM (or swap) for builds.
- [ ] `/etc/colours-2027/server.env` filled in; no `REPLACE_` values left.
- [ ] `JWT_SECRET` copied to a password manager, away from the server.
- [ ] `/etc/colours-2027/build.env` has the Firebase web key (for Google sign-in), and the domain is an authorised domain in Firebase.

**After activation**
- [ ] The smoke test in section 3.8 passes.
- [ ] Admin created, authenticator enrolled **immediately**, initial password removed from the environment.
- [ ] A test manager can sign in, is limited to their stalls, then is suspended.
- [ ] Backup timer enabled, one backup copied off the server, one restore rehearsed.
- [ ] Disk space and uptime monitoring in place.

## 2. Architecture

| URL | Served from |
| --- | --- |
| `/` | `/opt/colours-2027/current/web/site` |
| `/manager/` | `/opt/colours-2027/current/web/manager` |
| `/admin/` | `/opt/colours-2027/current/web/admin` |
| `/api/`, `/agents/`, `/health` | Express on `127.0.0.1:4000` |
| `/uploads/` | Express, from `/var/lib/colours-2027/uploads` |

All three apps are static files that call one Express API on their own origin. Only the API connects to PostgreSQL, through one `DATABASE_URL`. Firebase is used for Google sign-in only. Each release is a directory in `/opt/colours-2027/releases`; `current` is a symlink to the live one. The database and uploads are outside releases.

## 3. First deployment

### 3.1 Packages
```sh
sudo apt update
sudo apt install -y postgresql postgresql-contrib nginx certbot git curl ufw
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs && node -v      # must be 22.12 or newer
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
```

### 3.2 User, directories, database
```sh
sudo adduser --system --group --home /var/lib/colours-2027 --shell /usr/sbin/nologin colours
sudo install -d -o "$USER" -g "$USER" -m 0755 /opt/colours-2027 /opt/colours-2027/releases
sudo install -d -o colours -g colours -m 0755 /var/lib/colours-2027
sudo install -d -o colours -g colours -m 0750 /var/lib/colours-2027/uploads /var/backups/colours-2027
sudo install -d -o root -g colours -m 0751 /etc/colours-2027   # 0751: the build can read build.env, not server.env

DB_PASSWORD=$(openssl rand -hex 24); echo "Database password: $DB_PASSWORD"
sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE colours LOGIN PASSWORD '$DB_PASSWORD';
CREATE DATABASE colours2027 OWNER colours;
SQL
```

### 3.3 Code and configuration
```sh
git clone https://github.com/chinnajanapareddy/colours-2027.git ~/colours-2027
cd ~/colours-2027 && git checkout main      # or the commit you reviewed

sudo install -o root -g colours -m 0640 deploy/server.env.example /etc/colours-2027/server.env
sudo install -o root -g root -m 0644 deploy/build.env.example /etc/colours-2027/build.env
openssl rand -hex 48                          # value for JWT_SECRET
sudoedit /etc/colours-2027/server.env         # database password, JWT_SECRET, domain
sudoedit /etc/colours-2027/build.env          # Firebase web key
```

### 3.4 Build a release
Runs the backend tests and all builds. It does not touch the database or the live site.
```sh
~/colours-2027/deploy/scripts/release.sh HEAD
NAME=$(ls /opt/colours-2027/releases | tail -1); REL=/opt/colours-2027/releases/$NAME
```

### 3.5 Database
```sh
sudo -u colours $REL/deploy/scripts/migrate.sh
sudo -u colours npm --prefix $REL/server run seed   # reference data only: festival, categories, map, facilities
```

### 3.6 Service, TLS, Nginx
```sh
sudo cp $REL/deploy/colours-2027.service $REL/deploy/colours-backup.service $REL/deploy/colours-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable colours-2027
sudo $REL/deploy/scripts/activate.sh $NAME

sudo systemctl stop nginx
sudo certbot certonly --standalone -d example.com -d www.example.com \
  --pre-hook "systemctl stop nginx" --post-hook "systemctl start nginx"
sed 's/example\.com/YOUR_DOMAIN/g' $REL/deploy/nginx.conf | sudo tee /etc/nginx/sites-available/colours-2027 >/dev/null
sudo ln -sf /etc/nginx/sites-available/colours-2027 /etc/nginx/sites-enabled/colours-2027
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl start nginx
```
Set `YOUR_DOMAIN` in the `sed` command, and use the same domain in the Certbot command.

### 3.7 First administrator
```sh
read -rp 'Admin email: ' ADMIN_INITIAL_EMAIL
read -rsp 'Temporary password (12+ characters): ' ADMIN_INITIAL_PASSWORD; echo
export ADMIN_INITIAL_EMAIL ADMIN_INITIAL_PASSWORD
sudo --preserve-env=ADMIN_INITIAL_EMAIL,ADMIN_INITIAL_PASSWORD -u colours npm --prefix $REL/server run create-admin
unset ADMIN_INITIAL_EMAIL ADMIN_INITIAL_PASSWORD
```
Sign in at `https://example.com/admin/` **now** and enrol the authenticator. Until then, anyone with the password could enrol theirs.

### 3.8 Smoke test
```sh
D=https://example.com
for p in / /manager/ /admin/ /health /api/festival; do echo "$p $(curl -s -o /dev/null -w '%{http_code}' $D$p)"; done   # all 200
curl -s -o /dev/null -w '%{http_code}\n' $D/api/admin/offers          # 401
curl -s -o /dev/null -w '%{http_code}\n' http://example.com/admin/    # 301
sudo journalctl -u colours-2027 -n 50 --no-pager
```
In a browser: sign in to `/admin/`, upload a stall photo, confirm it loads from `/uploads/`, and sign in as a manager.

### 3.9 Backups
```sh
sudo systemctl enable --now colours-backup.timer
sudo systemctl start colours-backup.service && sudo ls -R /var/backups/colours-2027
```

## Updating

```sh
cd ~/colours-2027 && git fetch origin && git checkout <commit>
deploy/scripts/release.sh HEAD
NAME=$(ls /opt/colours-2027/releases | tail -1); REL=/opt/colours-2027/releases/$NAME
sudo systemctl start colours-backup.service             # always before migrating
sudo -u colours $REL/deploy/scripts/migrate.sh
sudo $REL/deploy/scripts/activate.sh $NAME
```
If `deploy/nginx.conf` or the unit files changed, copy them again as in 3.6, run `sudo nginx -t`, then reload.

**Existing installation of the old layout** (`/var/www/colours-2027`, repo cloned at `/opt/colours-2027`): back up first, move the old clone aside, then follow 3.2 to 3.6, keeping the existing database, `JWT_SECRET` and uploads. Tables created by the `postgres` user must be handed to `colours`, because the API alters some of them at runtime:
```sh
sudo -u postgres psql -d colours2027 -Atc "select format('ALTER TABLE public.%I OWNER TO colours;', tablename) from pg_tables where schemaname='public'" | sudo -u postgres psql -d colours2027
```
To import from Supabase, see the README before 3.5.

## Rollback

`activate.sh` returns to the previous release by itself when the new one fails its database-backed health check.

**Code problem found later** (seconds, no data loss):
```sh
sudo /opt/colours-2027/current/deploy/scripts/activate.sh --rollback
```
Migrations only add tables, columns and indexes, so the previous code keeps working. To go back further, activate any name from `ls /opt/colours-2027/releases`.

**Data damaged** (loses everything written after the backup, so use only when needed):
```sh
B=/var/backups/colours-2027/<timestamp>
sudo systemctl stop colours-2027
sudo -u colours /opt/colours-2027/current/deploy/scripts/restore.sh $B --yes
sudo systemctl start colours-2027
curl -fs http://127.0.0.1:4000/api/festival >/dev/null && echo OK
```

## Backups

- Nightly at 02:30: database dump, uploads archive and checksums; kept 14 days (`BACKUP_KEEP_DAYS`).
- They are on the same disk as the data. Copy them off the server, for example from another machine: `rsync -a user@example.com:/var/backups/colours-2027/ ./colours-backups/` (give that user read access). Encrypt stored copies: they contain personal data and password hashes.
- `server.env` is not in the backup. Store it separately; without `JWT_SECRET`, admins must reset their authenticator.
- Rehearse a restore into a scratch database before the festival.
- During festival days, also run a backup by hand before bulk changes.
- Old releases are not removed automatically: keep the last three or so.

## 4. Security findings

### Fixed
| Severity | Finding | Fix |
| --- | --- | --- |
| Critical | An admin who signed in without TOTP (public or Google sign-in) could use admin and manager APIs | `requireRole` requires a TOTP-verified session |
| High | Seeding loaded made-up stalls, menus and pre-approved offers, and overwrote live edits when re-run | Default seed is reference data only and insert-only; samples need `seed:sample`, refused in production |
| Medium | `POST /api/auth/login` returned the account's password hash | Removed from the response |
| Medium | Unlimited story uploads could fill the disk | Optional `STORY_MAX_UPLOAD_MB` (50 in the example) |
| Medium | A local `.env` could compile `localhost` into the public build | `.env.production` and `release.sh` force same-origin; the release fails if a local URL is found |
| Medium | Public service worker also intercepted `/manager/` and `/admin/` | Excluded |
| Low | Template placeholder secrets were accepted in production | The server refuses to start |
| Dev only | Critical advisory in the Vite 7.3.7 dev server | Updated to 7.3.8 |

### Open (not changed, to preserve behaviour)
| Severity | Finding | Suggested action |
| --- | --- | --- |
| Medium | Registration does not verify email or phone, and Google sign-in links to an existing account with the same email. Someone can pre-register another person's email and keep password access to it. | Verify email, or clear the password when first linking an unverified account |
| Medium | Phone numbers are unverified, and a user can set their profile mobile to someone else's number, which can block that person's mobile sign-in | OTP verification; make profile mobile unique |
| Medium | `/agents/*` needs no sign-in (20 requests/min per IP) and uses paid provider keys | Set provider spending caps, or require sign-in |
| Medium | Abandoned chunk uploads stay in `uploads/stories/.tmp`; uploads are not tied to a user; no per-user quota | Daily cleanup and ownership check. Cleanup now: `sudo find /var/lib/colours-2027/uploads/stories/.tmp -type f -mtime +1 -delete` |
| Low | No admin authenticator recovery codes | Keep two admin accounts |
| Low | Admin role change has no last-admin check; TOTP codes can be reused within their time window | Add checks |
| Low | Offers of suspended stalls remain public | Filter by stall status |
| Low | `/health` and `/api/ai/providers` show provider configuration (no keys) | Restrict in Nginx if unwanted |
| Low | Tokens are kept in browser storage and the public site has no Content-Security-Policy | Add a CSP after testing fonts, media and Firebase |
| Info | The API creates some tables at runtime, so its database role must own them | `migrate.sh` as `colours` handles this |
| Info | Rate limits are per IP and held in memory; campus Wi-Fi shares one address. Sign-in limits are 10 per 15 min per IP, registration 5 | Raise the limits for event days if users are blocked |

### Checked
- **Secrets:** no keys, tokens or private keys found by pattern search of tracked files and git history. `.env` files are ignored; the tracked `.env.production` holds only empty URLs.
- **Access control:** a test calls every `/api/admin/*` route and every manager route as anonymous, visitor, manager, suspended and non-TOTP admin. Manager routes are further limited to assigned or owned stalls.
- **Migrations:** no accounts or test records. The only inserted row is the default photo-contest setting. There are no demo accounts in tracked code.
- **Dependencies:** `npm audit` reports 0 vulnerabilities in all four packages.

## 5. Changed files

| File | Change |
| --- | --- |
| `server/src/middleware/auth.ts`, `routes/stories.ts` | Mandatory TOTP for admin privileges; upload size limit |
| `server/src/routes/auth.ts` | No password hash in sign-in response |
| `server/src/config/env.ts`, `app.ts` | Placeholder checks, `RATE_LIMIT_PER_MINUTE`, `STORY_MAX_UPLOAD_MB` |
| `server/database/seed.ts`, `server/package.json` | Safe seed, `seed:sample`, Node 22.12+ |
| `server/tests/admin-auth.test.ts`, `permissions.test.ts` | Permission tests |
| `admin-portal/` | New Admin Panel |
| `public/sw.js`, `.env.production`, `.gitignore`, `package.json`, `package-lock.json` | Service worker scope, same-origin build, ignore backups, Vite 7.3.8 |
| `deploy/nginx.conf`, `colours-2027.service` | Routing for all apps, release layout, hardening |
| `deploy/scripts/`, `colours-backup.*`, `*.env.example` | Release, activate, migrate, backup, restore |
| `README.md`, `docs/DEPLOYMENT.md` | Instructions |

The stall portal and its backend fixes are in the earlier commit on the same pull request.

## 6. What was verified, and what was not

Rehearsed in a sandbox: migrations twice on an empty PostgreSQL 16 database; a release built from a commit (95 backend tests, three front-end builds, server build); Nginx 1.28 with this configuration and a self-signed certificate; TOTP enforcement; upload limit; backup and restore; automatic and manual rollback.

Not verified: a real VPS, systemd units, Certbot, Ubuntu's Nginx 1.24 and packaged `pgcrypto` (the sandbox used an empty stand-in), Google sign-in, live AI providers, the Supabase import, upgrading an existing database with data, and load.
