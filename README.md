# COLOURS 2027 — Aditya University Food Festival Platform

**COLOURS 2027** (January 7–9, 2027 · Aditya University, Surampalem) is a multi-application food festival platform built with React, Vite, Tailwind CSS, Express, and Supabase. It includes:

1. **Public Festival Website & Installable PWA** (`src/`, `public/`, port `5173`) — Street-food festival discovery experience with live stall menus, special offers, interactive ground/geo map, personal festival day planner, 4 multi-agent AI assistants, and an Admin console.
2. **Stall Manager Portal** (`manager-portal/`, port `5174`) — Dedicated frontend exclusively for authenticated stall managers (`manager` role) to manage up to 10 assigned stalls (menu items, item images, pricing, availability, and offers).
3. **Shared Backend & Multi-Agent AI Server** (`server/`, port `4000`) — Express + TypeScript backend serving unified Supabase festival data, role-based APIs, cache invalidation, map/schedule data, and 4 grounded AI agents.

---

## Architecture & Directory Layout

```text
colours-2027-frontend-upgrade/
├── index.html                   # HTML shell, Google Fonts, PWA manifest & meta tags
├── vite.config.ts               # Vite + React + Tailwind v4 + vite-plugin-singlefile
├── .env.example                 # Public frontend env vars
├── public/
│   ├── manifest.webmanifest     # PWA Web App Manifest (COLOURS 2027, standalone)
│   ├── sw.js                    # Service Worker (app shell, static cache, offline fallback)
│   ├── offline.html             # Offline fallback screen
│   ├── icons/                   # 192x192, 512x512, maskable-512, apple-touch-icon (180x180)
│   └── media/                   # Welcome hero videos
├── src/
│   ├── App.tsx                  # Client router & live backend festival sync
│   ├── main.tsx                 # React entry point & Service Worker registration
│   ├── pages/                   # Home, Welcome, Explore, MapPage, StallProfile, Offers, Categories, PlanPage, AIPage, About, Contact, Register, Dashboards
│   ├── components/
│   │   ├── layout/Layout.tsx    # Responsive Header, Mobile Drawer, Footer, Floating BottomNav & PWAOverlays
│   │   ├── pwa/PWAUI.tsx        # INSTALL COLOURS APP button, offline banner, auto-install banner & iOS guide
│   │   ├── map/                 # GroundMap (SVG festival layout) & GeoMap (Mapbox / Google Maps)
│   │   └── plan/                # DayPlanner, PlanView & Timeline
│   ├── lib/                     # pwa.ts, router.tsx, plan.ts, routing.ts
│   ├── data/                    # Unified festival state & Supabase backend sync
│   └── services/                # Multi-agent API client
├── manager-portal/              # Standalone React + Vite app for assigned Stall Managers (port 5174)
│   ├── .env.example
│   ├── package.json
│   └── src/
└── server/                      # Shared Node/Express + TypeScript backend & AI orchestrator (port 4000)
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── app.ts               # Express app wiring & CORS/Helmet middleware
    │   ├── index.ts             # Server entry point
    │   ├── ai/                  # AI provider registry & multi-agent orchestrator
    │   ├── cache/               # Data caching & invalidation on stall/menu updates
    │   ├── config/              # Environment parsing
    │   ├── db/                  # Supabase clients & queries
    │   ├── middleware/          # Auth, RBAC & error handling
    │   └── routes/              # health, agents, auth, festival, managers, admin, user
    ├── supabase/
    │   ├── schema.sql           # Core PostgreSQL schema, triggers & RLS policies
    │   ├── migrations/          # Safe role & assignment migrations
    │   └── seed.ts              # Initial Supabase seed script
    └── tests/                   # Vitest + Supertest suite
```

---

## Key Features

### Public Web App & PWA
- **Installable Progressive Web App**: Includes `manifest.webmanifest`, `sw.js`, custom icons (`192`, `512`, `maskable`), standalone display mode, offline screen (`"You're offline! Some COLOURS features need an internet connection."`), `beforeinstallprompt` install banner, visual iOS Safari *Add to Home Screen* guide, and `"INSTALL COLOURS APP"` CTAs across header, mobile bar/drawer, hero, and footer.
- **Public Routes**:
  - `/` — Festival Home (hero showcase, cuisine categories, offers, featured stalls, AI preview)
  - `/#/welcome` — Full-screen cinematic welcome film & university branding
  - `/#/stalls` — Searchable food & stall explorer with Veg/Non-veg and category filters
  - `/#/stalls/:id` — Stall details, live digital menus, availability, offers & directions
  - `/#/map` — Interactive festival ground map (plus Geo Map toggle when configured) with walking routes and facilities
  - `/#/offers` & `/#/categories` — Festival combos, specials & food category discovery
  - `/#/plan` — Personal itinerary timeline, saved stalls, dishes & budget tracker
  - `/#/ai` — Conversational interface for Chat, Food Recommendation, Map, and Day Plan agents
  - `/#/about`, `/#/contact`, `/#/register`, `/#/admin`

### Role Architecture
- **`user`**: Public festival visitors browsing stalls, maps, plans, and AI assistants.
- **`manager`**: Assigned stall managers logging into the separate `manager-portal/` app to update only their assigned stalls (up to 10 per manager).
- **`admin`**: Full festival platform management via the Admin Dashboard (`/#/admin`), including manager accounts, status, and stall assignments.

### Shared Backend & AI Grounding
- Single Supabase PostgreSQL database (`server/supabase/schema.sql` + `server/supabase/migrations/`).
- Live synchronization between manager updates (menus, prices, item images, availability, offers) and public website discovery, interactive map, and AI agents via cache invalidation.
- Dedicated route groups in `server/src/routes/`: `health`, `agents`, `auth`, `festival`, `managers`, `admin`, and `user`.

---

## Getting Started

### Prerequisites
- **Node.js** `20+` (or `22+`) and **npm**
- A **Supabase** project with the schema from `server/supabase/schema.sql` (and migrations) applied

### 1. Configure Environment Files

Never commit `.env` files or place secret/service-role keys inside frontend (`VITE_*`) variables.

- **Public Frontend** (`.env` at repo root, from `.env.example`):
  ```env
  VITE_COLOURS_AI_URL=http://localhost:4000
  VITE_MAPBOX_TOKEN=
  VITE_GOOGLE_MAPS_API_KEY=
  ```
- **Manager Portal** (`manager-portal/.env`, from `manager-portal/.env.example`):
  ```env
  VITE_API_URL=http://localhost:4000
  VITE_SUPABASE_URL=
  VITE_SUPABASE_ANON_KEY=
  ```
- **Backend Server** (`server/.env`, from `server/.env.example`):
  Configure `PORT=4000`, `CORS_ORIGIN=http://localhost:5173,http://localhost:5174`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, plus whichever AI provider API keys you intend to enable.

### 2. Install Dependencies

```bash
# Public frontend
npm install

# Backend server
npm --prefix server install

# Manager Portal
npm --prefix manager-portal install
```

### 3. Run in Development

Start each service in its own terminal:

```bash
# 1. Backend API & AI server (http://localhost:4000)
npm --prefix server run dev

# 2. Public Website & PWA (http://localhost:5173)
npm run dev

# 3. Manager Portal (http://localhost:5174)
npm --prefix manager-portal run dev
```

---

## Scripts Reference

### Public Website (Root)
- `npm run dev` — Start Vite dev server
- `npm run build` — Build production bundle into `dist/` (copies `public/manifest.webmanifest`, `public/sw.js`, `public/offline.html`, and `public/icons/`)
- `npm run preview` — Preview production build locally
- `npx tsc --noEmit` — Run TypeScript type checking

### Manager Portal (`manager-portal/`)
- `npm --prefix manager-portal run dev` — Start Manager Portal on port `5174`
- `npm --prefix manager-portal run build` — Type-check & build production bundle
- `npm --prefix manager-portal run preview` — Preview built Manager Portal on port `5174`

### Backend Server (`server/`)
- `npm --prefix server run dev` — Watch mode via `tsx`
- `npm --prefix server run build` — Compile TypeScript to `server/dist/`
- `npm --prefix server run start` — Run compiled production server
- `npm --prefix server run seed` — Seed initial festival data (`server/supabase/seed.ts`)
- `npm --prefix server run test` — Run backend Vitest test suite

---

## PWA Installation Notes

- Service workers and `beforeinstallprompt` require **HTTPS** (or `http://localhost` during local testing).
- When deployed over HTTPS (e.g. Netlify), Android/Desktop Chrome visitors can install directly via **"INSTALL COLOURS APP"** or the install banner, and iPhone/iPad Safari visitors receive the guided **Share → Add to Home Screen → Add** instructions.
- Private API endpoints (`/api/*`, `/agents/*`), cross-origin Supabase requests, and video assets (`.mp4`) are excluded from Service Worker caching so live prices, menus, and private data remain accurate.
