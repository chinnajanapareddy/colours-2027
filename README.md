# COLOURS 2027

COLOURS 2027 is a food-festival platform with a public React/PWA website, a stall portal for stall owners, an Express API, PostgreSQL storage, local image uploads, and optional external AI providers.

The VPS deployment runs PostgreSQL and the API on the server. Nginx serves both frontend builds and proxies API and upload requests. Supabase is only needed temporarily when importing existing data and public Storage images; it is not part of the running application.

## Live university events

The API retrieves published COLOURS events from Aditya University's Central Events endpoint and normalizes them for the Sports, Culturals, and Creo pages. Results are cached for 60 seconds; if the upstream service is unavailable, the API logs the failure and serves the bundled official event list. Event banner paths from the JSON are prefixed with `CENTRAL_EVENTS_ASSET_ORIGIN` (default `https://colours.adityauniversity.in`) and displayed on event cards.

## Repository layout

- `src/` — public website and PWA.
- `manager-portal/` — Stall Portal for stall owners, served at `/manager/`. Owners edit their stall details and photos, menu, availability, prices, offers, game details and account. An admin creates their accounts and assigns stalls (`POST /api/admin/managers`).
- `admin-portal/` — Admin Panel, served at `/admin/`. See [admin-portal/README.md](admin-portal/README.md), including missing backend functionality.
- `server/` — Express API, PostgreSQL schema, data import and admin provisioning scripts.
- `deploy/` — example systemd and Nginx configuration for the VPS.

## Local development

Requirements: Node.js 22.12+, npm, and PostgreSQL 14+.

1. Create a local database, for example `createdb colours2027`.
2. Copy `server/.env.example` to `server/.env`; set `DATABASE_URL` and a unique `JWT_SECRET` of at least 32 characters. Keep PostgreSQL bound to localhost.
3. Install dependencies:

   ```sh
   npm install
   npm --prefix server install
   npm --prefix manager-portal install
   npm --prefix admin-portal install
   ```

4. Apply the schema and migrations, then load sample data for development:

   ```sh
   COLOURS_ENV_FILE=server/.env deploy/scripts/migrate.sh
   npm --prefix server run seed:sample
   ```

5. Start services in separate terminals:

   ```sh
   npm --prefix server run dev
   npm run dev
   npm --prefix manager-portal run dev
   npm --prefix admin-portal run dev
   ```

The API listens on `127.0.0.1:4000`; the public app runs on Vite's default port `5173`, and the manager portal on `5174`. The Stall Portal calls the API on its own origin; in development Vite proxies `/api` and `/uploads` to port 4000. In production, leave the Vite API URL variables empty so both apps use the same-origin Nginx proxy.

## Importing existing Supabase data

Take a backup of the source project and destination database first. On the machine running the migration:

1. Set `DATABASE_URL`, `SOURCE_SUPABASE_DATABASE_URL` (Supabase PostgreSQL connection string), and `SOURCE_SUPABASE_URL` (project URL) in `server/.env`.
2. Install server dependencies and run:

   ```sh
   npm --prefix server run migrate:supabase
   ```

   This creates the native schema and imports supported accounts and public-table data. Active sessions are not portable; users will sign in again.
3. Set `PUBLIC_API_URL` to the final HTTPS website origin, ensure `MEDIA_DIR` points to persistent storage, then migrate public Supabase Storage images:

   ```sh
   npm --prefix server run migrate:media
   ```

   Image URLs in PostgreSQL are rewritten to the VPS uploads endpoint. The script accepts public Supabase Storage objects for JPEG, PNG, and WebP files; it stops and reports an error for inaccessible or unsupported images rather than silently dropping them.
4. Remove the source connection strings from the runtime environment after the import. Keep the Supabase project available until data and media have been verified and backed up.

If you do not need to import data, run `deploy/scripts/migrate.sh` and then the seed command. The current schema and seed files do not automatically copy every legacy image from the repository's static media directories.

## Administrator setup

After applying the schema, create or promote the initial administrator:

1. Temporarily set `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD` (at least 12 characters), and optionally `ADMIN_INITIAL_NAME` in `server/.env`.
2. Run `npm --prefix server run create-admin`.
3. Remove the initial password from the environment file.
4. Sign in at `/admin` using email and password, then complete the authenticator-app TOTP setup. The TOTP secret is encrypted at rest using a key derived from `JWT_SECRET`; back up that secret securely because changing `JWT_SECRET` invalidates sessions and prevents decryption of existing TOTP secrets.

## VPS deployment (Ubuntu + systemd + Nginx)

Follow [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): checklist, first install, updates, backups and rollback. One Express API and one PostgreSQL database serve all three apps. Nothing deploys automatically.

| Path | Served by |
| --- | --- |
| `/` | Public website |
| `/manager/` | Stall Portal |
| `/admin/` | Admin Panel |
| `/api/`, `/agents/`, `/health` | Express on `127.0.0.1:4000` |
| `/uploads/` | Express, from the persistent `MEDIA_DIR` |

## COLOURS AI data and map behavior

- Event discovery uses the existing central-events feed, restricted to published Sports, Culturals, and Creo records; published registration deadlines are displayed in event cards and itinerary entries. Stall, menu, offer, and facility results come from the PostgreSQL-backed festival context.
- Event and food lookups return Zod-validated cards built from verified records. The language model does not receive SQL access; free-form responses still require a configured server-side provider key.
- Map actions use internal `#/map?location=<id>` links. The map only selects IDs present in its verified festival-ground map. An event venue or vendor without an approved map association is shown without a map action; the current stall-to-Arena mapping is intentionally empty.
- Published event cards can be added to the on-device itinerary when their times are confirmed. The planner checks the selected date, time window, and overlaps; it does not estimate travel time. The existing authenticated itinerary API remains available, while the public planner currently saves its draft in browser storage.

## Environment and scripts

- Root `.env.example` and `manager-portal/.env.example` contain public frontend settings only.
- `server/.env.example` documents PostgreSQL, authentication, media, migration, and optional AI settings. Never commit actual `.env` files.
- `npm --prefix server run seed` — insert missing festival reference data only (no stalls, offers or accounts; never overwrites).
- `npm --prefix server run seed:sample` — development only: adds made-up stalls, dishes and offers.
- `npm --prefix server run create-admin` — create/promote an administrator from temporary environment values.
- `npm --prefix server run migrate:supabase` — import existing Supabase records and account hashes.
- `npm --prefix server run migrate:media` — copy public Storage images to persistent local disk.
- `npm --prefix server test` — run backend tests.
