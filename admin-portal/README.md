# COLOURS 2027 Admin Panel

Independent React app for festival administrators. It has no database or login of its own: it uses the existing API, the `/api/admin/auth/*` sign-in (password plus authenticator code) and, in production, the same origin as the public site.

## Run

```sh
cd server && npm run create-admin   # needs ADMIN_INITIAL_EMAIL / ADMIN_INITIAL_PASSWORD in server/.env
cd ../admin-portal && npm ci && npm run dev   # http://localhost:5176/admin/
```

Vite proxies `/api` and `/uploads` to `http://127.0.0.1:4000` (override with `API_PROXY_TARGET`). The first sign-in enrols an authenticator app.

## Deploy

Built and published with the rest of the platform: see [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).

`VITE_API_URL` is only needed if the API is on another origin; that origin must then be listed in `CORS_ORIGIN`.

## Endpoints used

| Screen | Endpoints |
|---|---|
| Sign-in | `POST /api/admin/auth/{login,setup-totp,refresh}`, `GET /api/auth/me`, `POST /api/auth/logout` |
| Dashboard and lists | `GET /api/manager/stalls` (admins get all stalls), `GET /api/admin/{managers,offers,overview}` |
| Managers | `POST /api/admin/managers`, `PATCH /api/admin/managers/:id/status`, `PUT /api/admin/managers/:id/stalls` |
| Stalls | `PATCH /api/admin/stalls/:id`, `POST /api/admin/upload-image` |
| Offers | `POST /api/admin/offers/:id/review` |
| Menus | `PATCH /api/admin/menu/:id` (availability only) |

## Missing backend functionality

The panel does not fake any of these.

| Missing | Effect today | Suggested addition |
|---|---|---|
| Edit a manager's name, email or mobile | Read-only for admins | `PATCH /api/admin/managers/:id` |
| Reset a manager's password | A lost temporary password can't be reissued; needs a database change | `POST /api/admin/managers/:id/reset-password`, revoking sessions |
| Force a password change on first sign-in | Temporary passwords stay valid until the manager changes them | `must_change_password` column and check |
| Offer rejection reason | Manager only sees "Rejected" | `offers.review_note`, `reviewed_by`, `reviewed_at` |
| Audit log | "Recently changed" uses record timestamps: no actor, no deletions | `audit_log` table and `GET /api/admin/activity` |
| Atomic stall transfer | Reassigning is several requests; a failure can leave both managers assigned | One transfer endpoint |
| Change a stall's `owner_id` | Recorded owners keep access even when unassigned | Add to the stall patch |
| Admin authenticator reset and recovery codes | Losing the phone needs a database change (`totp_enabled = false`) | Recovery codes |
| Delete a manager | Suspend only | Probably fine as it is |
| Pagination | Lists load everything; fine at 152 stalls | `limit`/`offset` when data grows |

## Known backend issues seen while building

- `/api/admin/overview` replaces suspended stalls with "Pending Allocation" placeholders. Patching a placeholder id creates a second record for that stall number. The panel lists real records instead.
- Suspending a stall hides the stall, but its approved offers are still returned by `GET /api/offers`.
- `POST /api/admin/managers` reports a duplicate mobile number as a duplicate email.
- `POST /api/admin/offers/:id/review` does not stop an offer on a suspended stall from being approved.
- `PATCH /api/admin/users/:id/role` lets an admin change any role, including their own, with no last-admin check. The panel does not use it.
