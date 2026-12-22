import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@/lib/router";
import { syncFestivalFromBackend } from "@/data";
import { Button, PageHeader } from "@/components/ui/primitives";

const API_BASE = (
  (import.meta.env.VITE_COLOURS_AI_URL as string | undefined)?.trim() ||
  (import.meta.env.DEV ? "http://localhost:4000" : "")
).replace(/\/+$/, "");

const TOKEN_KEY = "colours_admin_jwt";
const REFRESH_TOKEN_KEY = "colours_admin_refresh";
const PROFILE_KEY = "colours_admin_profile";

const PROHIBITED_TERMS = ["dice", "cards", "lucky 7", "lucky-7", "lucky7", "colour ball", "color ball", "colour-ball"];

function isProhibitedInput(value?: string | null): boolean {
  if (!value) return false;
  const v = value.toLowerCase();
  return PROHIBITED_TERMS.some((term) => v.includes(term));
}

interface AdminProfile {
  id: string;
  email: string;
  full_name?: string;
  phone?: string;
  role: string;
}

interface OverviewData {
  festival: {
    name?: string;
    dates?: string;
    venue?: string;
    dataVerified?: boolean;
    auction?: {
      dates: string;
      venue: string;
      depositInr: number;
      cashCounterVenue: string;
      finalBalanceDeadline: string;
      contacts: Array<{ name: string; phone: string }>;
    };
  };
  stats: {
    totalStallSlots: number;
    confirmedStalls: number;
    pendingAllocationStalls: number;
    foodCategories: number;
    gameCategories: number;
    prohibitedGamesExcluded: number;
    menuItemsCount: number;
    offersCount: number;
    eventsCount: number;
    facilitiesCount: number;
  };
  categories: Array<{
    id: string;
    name: string;
    short: string;
    section?: "food" | "games" | "prohibited";
    blurb?: string;
    isProhibited?: boolean;
    isSelectable?: boolean;
  }>;
  prohibitedGames: string[];
  stalls: Array<{
    id: string;
    stallNumber: string;
    slotId: string;
    name: string;
    vendor: string;
    mainCategory: "food" | "games" | "unassigned";
    subcategoryId: string | null;
    categoryIds: string[];
    allocationStatus: "confirmed" | "pending_allocation" | "suspended";
    status: string;
    tagline: string;
    description: string;
    image: string;
    popular: boolean;
    featured: boolean;
    coordinatesVerified: boolean;
    gameName: string | null;
    gameRules: string | null;
    gameDuration: string | null;
    gamePrice: number | null;
    slot: {
      id: string;
      number: string;
      x: number;
      y: number;
      lat: number | null;
      lng: number | null;
      side: string;
      zone?: string;
      coordinatesVerified?: boolean;
    } | null;
  }>;
  menuItems: Array<{
    id: string;
    stallId: string;
    name: string;
    price: number;
    diet: "veg" | "nonveg" | "egg";
    section: string;
    description: string;
    image?: string | null;
    available: boolean;
    popular: boolean;
    featured?: boolean;
  }>;
  offers: Array<{
    id: string;
    stallId: string;
    title: string;
    type: string;
    description: string;
    originalPrice: number;
    offerPrice: number;
    validFrom: string;
    validTo: string;
    approvalStatus?: string;
  }>;
  events: Array<{
    id: string;
    title: string;
    section?: string;
    subGroup?: string;
    participationType?: string;
    venue: string;
    dayIso: string;
    startTime: string;
    endTime: string;
    timingConfirmed?: boolean;
  }>;
  facilities: Array<{
    id: string;
    name: string;
    type: string;
    description: string;
    x: number | null;
    y: number | null;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    category: string;
    pinned: boolean;
  }>;
}

interface ManagerRow {
  id: string;
  email: string;
  full_name?: string;
  mobile?: string;
  status: "active" | "suspended";
  stallIds: string[];
}

let adminRefreshPromise: Promise<string> | null = null;

function refreshAdminAccessToken(): Promise<string> {
  if (adminRefreshPromise) return adminRefreshPromise;

  adminRefreshPromise = (async () => {
    const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY);
    if (!refreshToken) throw new Error("Admin session expired. Please sign in again.");

    const refreshRes = await fetch(`${API_BASE}/api/admin/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    const refreshed = (await refreshRes.json().catch(() => ({}))) as {
      session?: { access_token?: string; refresh_token?: string };
      profile?: AdminProfile;
    };
    if (
      !refreshRes.ok ||
      !refreshed.session?.access_token ||
      !refreshed.session.refresh_token ||
      refreshed.profile?.role !== "admin"
    ) {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      sessionStorage.removeItem(PROFILE_KEY);
      throw new Error("Admin session expired. Please sign in again.");
    }

    sessionStorage.setItem(TOKEN_KEY, refreshed.session.access_token);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshed.session.refresh_token);
    sessionStorage.setItem(PROFILE_KEY, JSON.stringify(refreshed.profile));
    return refreshed.session.access_token;
  })().finally(() => {
    adminRefreshPromise = null;
  });

  return adminRefreshPromise;
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = sessionStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 401 && !path.startsWith("/api/admin/auth/")) {
    const currentToken = sessionStorage.getItem(TOKEN_KEY);
    token = currentToken && currentToken !== token ? currentToken : await refreshAdminAccessToken();
    headers.Authorization = `Bearer ${token}`;
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((json as { error?: string }).error || `Request failed (${res.status})`);
  }
  return json as T;
}

function readFileBase64(file: File): Promise<{ contentType: "image/jpeg" | "image/png" | "image/webp"; base64: string }> {
  return new Promise((resolve, reject) => {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    const contentType = (allowed.has(file.type) ? file.type : "image/jpeg") as
      | "image/jpeg"
      | "image/png"
      | "image/webp";
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || "");
      const idx = str.indexOf("base64,");
      if (idx === -1) return reject(new Error("Could not encode image."));
      resolve({ contentType, base64: str.slice(idx + 7) });
    };
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

export function AdminDashboard() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY));
  const [profile, setProfile] = useState<AdminProfile | null>(() => {
    try {
      const raw = sessionStorage.getItem(PROFILE_KEY);
      return raw ? (JSON.parse(raw) as AdminProfile) : null;
    } catch {
      return null;
    }
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<"stalls" | "categories" | "events" | "managers" | "system">("stalls");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [managers, setManagers] = useState<ManagerRow[]>([]);
  const [aiUsage, setAiUsage] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "confirmed" | "pending_allocation">("all");
  const [sectionFilter, setSectionFilter] = useState<"all" | "food" | "games" | "unassigned">("all");
  const [selectedStallId, setSelectedStallId] = useState<string>("");

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ov, mgrs, usage] = await Promise.all([
        adminFetch<OverviewData>("/api/admin/overview"),
        adminFetch<{ managers: ManagerRow[] }>("/api/admin/managers").catch(() => ({ managers: [] })),
        adminFetch<Record<string, unknown>>("/api/admin/ai-usage").catch(() => null),
      ]);
      setOverview(ov);
      setManagers(mgrs.managers || []);
      setAiUsage(usage);
      setSelectedStallId((prev) => prev || ov.stalls[0]?.id || "");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load admin overview.";
      setErrorMsg(msg);
      if (
        msg.toLowerCase().includes("token") ||
        msg.toLowerCase().includes("session") ||
        msg.includes("401") ||
        msg.includes("403")
      ) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
        sessionStorage.removeItem(PROFILE_KEY);
        setToken(null);
        setProfile(null);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) void loadAll();
  }, [token, loadAll]);

  const handleAdminSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMessage(null);
    setAuthBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/auth/${totpSetup ? "setup-totp" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(totpSetup
          ? { email: email.trim(), password, secret: totpSetup.secret, code: totpCode.trim() }
          : { email: email.trim(), password, ...(totpCode ? { code: totpCode.trim() } : {}) }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        profile?: AdminProfile;
        session?: { access_token?: string; refresh_token?: string };
        totpSetupRequired?: boolean;
        setup?: { secret: string; otpauthUri: string };
        error?: string;
      };
      if (res.ok && json.totpSetupRequired && json.setup) {
        setTotpSetup(json.setup);
        setTotpCode("");
        setAuthMessage("Add this account to an authenticator app, then enter its 6-digit code to finish setup.");
        return;
      }
      if (
        !res.ok ||
        !json.session?.access_token ||
        !json.session.refresh_token ||
        json.profile?.role !== "admin"
      ) {
        throw new Error(json.error || "Unable to sign in. Check your credentials and authenticator code.");
      }

      sessionStorage.setItem(TOKEN_KEY, json.session.access_token);
      sessionStorage.setItem(REFRESH_TOKEN_KEY, json.session.refresh_token);
      sessionStorage.setItem(PROFILE_KEY, JSON.stringify(json.profile));
      setToken(json.session.access_token);
      setProfile(json.profile);
      setTotpCode("");
      setTotpSetup(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(PROFILE_KEY);
    setToken(null);
    setProfile(null);
    setOverview(null);
  };

  const filteredStalls = useMemo(() => {
    const list = overview?.stalls ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((s) => {
      if (statusFilter !== "all" && s.allocationStatus !== statusFilter) return false;
      if (sectionFilter !== "all" && s.mainCategory !== sectionFilter) return false;
      if (!q) return true;
      return `${s.stallNumber} ${s.name} ${s.vendor} ${s.subcategoryId || ""}`.toLowerCase().includes(q);
    });
  }, [overview, search, statusFilter, sectionFilter]);

  const selectedStall = useMemo(
    () => overview?.stalls.find((s) => s.id === selectedStallId) ?? filteredStalls[0] ?? null,
    [overview, selectedStallId, filteredStalls],
  );

  if (!token) {
    return (
      <div className="min-h-screen bg-[var(--bg)] pb-16">
        <PageHeader
          eyebrow="Aditya University · Admin Control"
          title="COLOURS 2027 Admin Console"
        >
          Sign in with your administrator email, password, and authenticator code to manage the festival.
        </PageHeader>
        <div className="mx-auto mt-10 max-w-md px-4">
          <form
            onSubmit={(e) => void handleAdminSignIn(e)}
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-md space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--primary)]">
              Admin Authentication Required
            </div>
            {authError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                {authError}
              </div>
            )}
            {authMessage && (
              <p className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                {authMessage}
              </p>
            )}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Administrator email</label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                disabled={authBusy}
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm font-semibold focus:border-[#9E2424] focus:outline-none disabled:opacity-70"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={authBusy}
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm font-semibold focus:border-[#9E2424] focus:outline-none disabled:opacity-70"
              />
            </div>
            {totpSetup && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <p className="font-bold">Add this secret to your authenticator app</p>
                <code className="mt-1 block break-all">{totpSetup.secret}</code>
                <p className="mt-1 break-all">Setup URI: {totpSetup.otpauthUri}</p>
              </div>
            )}
            <div>
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">6-digit authenticator code</label>
                <input
                  type="text"
                  required={Boolean(totpSetup)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="••••••"
                  className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm font-semibold tracking-[0.3em] focus:border-[#9E2424] focus:outline-none"
                />
            </div>
            <Button type="submit" tone="crimson" className="w-full" disabled={authBusy}>
              {authBusy ? "Signing in…" : totpSetup ? "Enable Authenticator and Sign In" : "Sign In"}
            </Button>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              Stall Managers should use the dedicated{" "}
              <a
                href="/manager/"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[var(--primary)] underline"
              >
                COLOURS 2027 Manager Portal
              </a>
              . Public visitor views remain unchanged.
            </p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-20 text-[var(--text)]">
      <PageHeader
        eyebrow={`Signed in as ${profile?.email || "Admin"} · Backend: ${API_BASE}`}
        title="COLOURS 2027 Admin Console"
      >
        Manage all 152 stalls, 45 Food + 25 Game categories, prohibited-game blocking, live menus, ground coordinates, events, managers, and Gemini AI grounding.
      </PageHeader>

      <div className="mx-auto mt-6 max-w-[1280px] space-y-6 px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["stalls", "152 Stalls & Menus"],
                ["categories", "Categories & Prohibited Policy"],
                ["events", "Events, Facilities & Notices"],
                ["managers", "Managers & Offer Approvals"],
                ["system", "AI Knowledge & System"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  tab === k ? "bg-[var(--primary)] text-white" : "bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--gold)]/30"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              tone="mustard"
              size="sm"
              onClick={async () => {
                await Promise.all([loadAll(), syncFestivalFromBackend(true)]);
                notify("Synced live data & public store cache");
              }}
              disabled={loading || busy}
            >
              ↻ Refresh &amp; Sync
            </Button>
            <Button tone="white" size="sm" onClick={handleLogout}>
              Sign Out
            </Button>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-900">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-extrabold text-rose-900">
            {errorMsg}
          </div>
        )}

        {overview && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatTile label="Total Stall Slots" value={overview.stats.totalStallSlots} />
            <StatTile label="Confirmed" value={overview.stats.confirmedStalls} accent="emerald" />
            <StatTile label="Pending Allocation" value={overview.stats.pendingAllocationStalls} accent="amber" />
            <StatTile
              label="Categories (F / G)"
              value={`${overview.stats.foodCategories} / ${overview.stats.gameCategories}`}
            />
            <StatTile label="Prohibited Blocked" value={overview.stats.prohibitedGamesExcluded} accent="rose" />
            <StatTile label="Events + Facilities" value={`${overview.stats.eventsCount} / ${overview.stats.facilitiesCount}`} />
          </div>
        )}

        {loading && !overview ? (
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm font-bold text-[var(--text-muted)]">
            Loading festival overview from backend…
          </div>
        ) : !overview ? null : tab === "stalls" ? (
          <div className="grid gap-6 lg:grid-cols-[0.95fr_1.35fr]">
            <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <div className="space-y-2.5">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search stall #001–#152, name, vendor…"
                  className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold"
                />
                <div className="flex flex-wrap gap-1.5">
                  {(["all", "confirmed", "pending_allocation"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatusFilter(s)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        statusFilter === s ? "bg-[#241A16] text-white" : "bg-[var(--bg)] text-[var(--text)]"
                      }`}
                    >
                      {s === "all" ? "All Status" : s === "confirmed" ? "Confirmed" : "Pending"}
                    </button>
                  ))}
                  {(["all", "food", "games", "unassigned"] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSectionFilter(sec)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize ${
                        sectionFilter === sec ? "bg-[var(--primary)] text-white" : "bg-stone-100 text-[var(--text)]"
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
                <div className="text-[11px] font-bold text-[var(--text-muted)]">
                  Showing {filteredStalls.length} of {overview.stalls.length} stalls
                </div>
              </div>

              <div className="mt-3 max-h-[680px] divide-y divide-stone-200 overflow-y-auto pr-1">
                {filteredStalls.map((s) => {
                  const active = selectedStall?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedStallId(s.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left transition ${
                        active ? "bg-[var(--primary)]/10 ring-1 ring-[#9E2424]" : "hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          <span className="rounded bg-[#241A16] px-1.5 py-0.5 text-[10px] text-white">
                            #{s.stallNumber}
                          </span>
                          <span className="truncate">{s.name}</span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                          {s.mainCategory.toUpperCase()} {s.subcategoryId ? `· ${s.subcategoryId}` : ""} ·{" "}
                          {s.coordinatesVerified ? "Verified pos" : "Provisional pos"}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          s.allocationStatus === "confirmed"
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {s.allocationStatus === "confirmed" ? "Confirmed" : "Pending"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {selectedStall && (
              <StallAllocationEditor
                stall={selectedStall}
                categories={overview.categories.filter((c) => !c.isProhibited && c.isSelectable !== false)}
                menuItems={overview.menuItems.filter((m) => m.stallId === selectedStall.id)}
                offers={overview.offers.filter((o) => o.stallId === selectedStall.id)}
                busy={busy}
                onBusy={setBusy}
                onDone={async (msg) => {
                  await Promise.all([loadAll(), syncFestivalFromBackend(true)]);
                  notify(msg);
                }}
                onError={(msg) => setErrorMsg(msg)}
              />
            )}
          </div>
        ) : tab === "categories" ? (
          <CategoriesTab
            overview={overview}
            busy={busy}
            onBusy={setBusy}
            onDone={async (msg) => {
              await Promise.all([loadAll(), syncFestivalFromBackend(true)]);
              notify(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        ) : tab === "events" ? (
          <EventsFacilitiesTab
            overview={overview}
            busy={busy}
            onBusy={setBusy}
            onDone={async (msg) => {
              await Promise.all([loadAll(), syncFestivalFromBackend(true)]);
              notify(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        ) : tab === "managers" ? (
          <ManagersOffersTab
            managers={managers}
            stalls={overview.stalls}
            offers={overview.offers}
            busy={busy}
            onBusy={setBusy}
            onDone={async (msg) => {
              await Promise.all([loadAll(), syncFestivalFromBackend(true)]);
              notify(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        ) : (
          <SystemTab
            overview={overview}
            aiUsage={aiUsage}
            busy={busy}
            onBusy={setBusy}
            onDone={async (msg) => {
              await loadAll();
              notify(msg);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />
        )}
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: "emerald" | "amber" | "rose";
}) {
  const tone =
    accent === "emerald"
      ? "text-emerald-800"
      : accent === "amber"
        ? "text-amber-800"
        : accent === "rose"
          ? "text-rose-800"
          : "text-[var(--text)]";
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm">
      <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{label}</div>
      <div className={`mt-1 text-2xl font-black ${tone}`}>{value}</div>
    </div>
  );
}

function StallAllocationEditor({
  stall,
  categories,
  menuItems,
  offers,
  busy,
  onBusy,
  onDone,
  onError,
}: {
  stall: OverviewData["stalls"][number];
  categories: OverviewData["categories"];
  menuItems: OverviewData["menuItems"];
  offers: OverviewData["offers"];
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDone: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(stall.name);
  const [vendor, setVendor] = useState(stall.vendor);
  const [mainCategory, setMainCategory] = useState<"food" | "games" | "unassigned">(stall.mainCategory);
  const [subcategoryId, setSubcategoryId] = useState(stall.subcategoryId || "");
  const [allocationStatus, setAllocationStatus] = useState<"confirmed" | "pending_allocation" | "suspended">(
    stall.allocationStatus,
  );
  const [tagline, setTagline] = useState(stall.tagline);
  const [description, setDescription] = useState(stall.description);
  const [image, setImage] = useState(stall.image);
  const [gameName, setGameName] = useState(stall.gameName || "");
  const [gamePrice, setGamePrice] = useState(stall.gamePrice != null ? String(stall.gamePrice) : "");
  const [gameDuration, setGameDuration] = useState(stall.gameDuration || "");
  const [gameRules, setGameRules] = useState(stall.gameRules || "");
  const [x, setX] = useState(String(stall.slot?.x ?? 0));
  const [y, setY] = useState(String(stall.slot?.y ?? 0));
  const [lat, setLat] = useState(stall.slot?.lat != null ? String(stall.slot.lat) : "");
  const [lng, setLng] = useState(stall.slot?.lng != null ? String(stall.slot.lng) : "");
  const [side, setSide] = useState(stall.slot?.side || "pending");
  const [zone, setZone] = useState(stall.slot?.zone || "food_zone");
  const [coordinatesVerified, setCoordinatesVerified] = useState(Boolean(stall.coordinatesVerified));

  // New menu item state
  const [dishName, setDishName] = useState("");
  const [dishPrice, setDishPrice] = useState("100");
  const [dishDiet, setDishDiet] = useState<"veg" | "nonveg" | "egg">("veg");
  const [dishSection, setDishSection] = useState("Mains");
  const [dishImage, setDishImage] = useState("");

  // New offer state
  const [offerTitle, setOfferTitle] = useState("");
  const [offerOrig, setOfferOrig] = useState("200");
  const [offerDisc, setOfferDisc] = useState("150");

  useEffect(() => {
    setName(stall.name);
    setVendor(stall.vendor);
    setMainCategory(stall.mainCategory);
    setSubcategoryId(stall.subcategoryId || "");
    setAllocationStatus(stall.allocationStatus);
    setTagline(stall.tagline);
    setDescription(stall.description);
    setImage(stall.image);
    setGameName(stall.gameName || "");
    setGamePrice(stall.gamePrice != null ? String(stall.gamePrice) : "");
    setGameDuration(stall.gameDuration || "");
    setGameRules(stall.gameRules || "");
    setX(String(stall.slot?.x ?? 0));
    setY(String(stall.slot?.y ?? 0));
    setLat(stall.slot?.lat != null ? String(stall.slot.lat) : "");
    setLng(stall.slot?.lng != null ? String(stall.slot.lng) : "");
    setSide(stall.slot?.side || "pending");
    setZone(stall.slot?.zone || "food_zone");
    setCoordinatesVerified(Boolean(stall.coordinatesVerified));
  }, [stall]);

  const selectableSubcats = useMemo(() => {
    if (mainCategory === "food") return categories.filter((c) => c.section !== "games");
    if (mainCategory === "games") return categories.filter((c) => c.section === "games");
    return categories;
  }, [categories, mainCategory]);

  const uploadPhoto = async (file: File | undefined, cb: (url: string) => void) => {
    if (!file) return;
    onBusy(true);
    try {
      const payload = await readFileBase64(file);
      const { url } = await adminFetch<{ url: string }>("/api/admin/upload-image", {
        method: "POST",
        body: JSON.stringify({ fileName: file.name, ...payload }),
      });
      cb(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      onBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)]">
              Stall #{stall.stallNumber} · Slot {stall.slotId}
            </span>
            <h2 className="font-display text-2xl text-[var(--text)]">{stall.name}</h2>
          </div>
          <Link to={`/stall/${stall.id}`} className="text-xs font-bold text-[var(--primary)] underline">
            Open Public Page →
          </Link>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (isProhibitedInput(subcategoryId) || isProhibitedInput(gameName)) {
              onError("Prohibited games (Dice, Cards, Lucky 7, Colour Ball) cannot be assigned.");
              return;
            }
            onBusy(true);
            try {
              await adminFetch(`/api/admin/stalls/${stall.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                  name: name.trim(),
                  vendor: vendor.trim(),
                  mainCategory,
                  subcategoryId: subcategoryId || null,
                  categoryIds: subcategoryId ? [subcategoryId] : [],
                  allocationStatus,
                  tagline,
                  description,
                  image,
                  gameName: gameName.trim() || null,
                  gamePrice: gamePrice.trim() ? Number(gamePrice) : null,
                  gameDuration: gameDuration.trim() || null,
                  gameRules: gameRules.trim() || null,
                  x: Number(x) || 0,
                  y: Number(y) || 0,
                  lat: lat.trim() ? Number(lat) : null,
                  lng: lng.trim() ? Number(lng) : null,
                  side,
                  zone,
                  coordinatesVerified,
                }),
              });
              await onDone(`Saved Stall #${stall.stallNumber} (${allocationStatus})`);
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to save stall.");
            } finally {
              onBusy(false);
            }
          }}
          className="mt-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Stall Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Owner / Group</label>
              <input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Main Section</label>
              <select
                value={mainCategory}
                onChange={(e) => {
                  const next = e.target.value as "food" | "games" | "unassigned";
                  setMainCategory(next);
                  setSubcategoryId("");
                }}
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold"
              >
                <option value="unassigned">Unassigned</option>
                <option value="food">Fete – Food Stalls</option>
                <option value="games">Fete – Game Stalls</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Official Category</label>
              <select
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold"
              >
                <option value="">Pending Category</option>
                {selectableSubcats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section || "food"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Allocation Status</label>
              <select
                value={allocationStatus}
                onChange={(e) =>
                  setAllocationStatus(e.target.value as "confirmed" | "pending_allocation" | "suspended")
                }
                className="mt-1 w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-semibold"
              >
                <option value="pending_allocation">Pending Allocation</option>
                <option value="confirmed">Confirmed Allocation</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          {mainCategory === "games" && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3 space-y-2">
              <div className="text-xs font-extrabold text-amber-900">
                Game Stall Details (Dice, Cards, Lucky 7, Colour Ball strictly prohibited)
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  value={gameName}
                  onChange={(e) => setGameName(e.target.value)}
                  placeholder="Game Name (e.g. VR Arena)"
                  className="rounded-xl border border-stone-300 bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold"
                />
                <input
                  type="number"
                  min={0}
                  value={gamePrice}
                  onChange={(e) => setGamePrice(e.target.value)}
                  placeholder="Participation Fee ₹"
                  className="rounded-xl border border-stone-300 bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold"
                />
                <input
                  value={gameDuration}
                  onChange={(e) => setGameDuration(e.target.value)}
                  placeholder="Duration (optional)"
                  className="rounded-xl border border-stone-300 bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold"
                />
              </div>
              <textarea
                rows={2}
                value={gameRules}
                onChange={(e) => setGameRules(e.target.value)}
                placeholder="Official game rules & eligibility"
                className="w-full rounded-xl border border-stone-300 bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <input
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="Stall cover photograph URL"
              className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold"
            />
            <label className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-extrabold hover:bg-[var(--gold)]/30">
              Upload Stall Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void uploadPhoto(e.target.files?.[0], setImage)}
              />
            </label>
          </div>

          <input
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Short tagline"
            className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Full description"
            className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold"
          />

          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--text)]">Ground Map Coordinates</span>
              <label className="flex items-center gap-1.5 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={coordinatesVerified}
                  onChange={(e) => setCoordinatesVerified(e.target.checked)}
                />
                Verified Ground Position
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <input
                value={x}
                onChange={(e) => setX(e.target.value)}
                placeholder="SVG X"
                className="rounded-lg border border-stone-300 bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              />
              <input
                value={y}
                onChange={(e) => setY(e.target.value)}
                placeholder="SVG Y"
                className="rounded-lg border border-stone-300 bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              />
              <input
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="Lat"
                className="rounded-lg border border-stone-300 bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              />
              <input
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="Lng"
                className="rounded-lg border border-stone-300 bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              />
              <select
                value={side}
                onChange={(e) => setSide(e.target.value)}
                className="rounded-lg border border-stone-300 bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              >
                <option value="top">top</option>
                <option value="right">right</option>
                <option value="bottom">bottom</option>
                <option value="left">left</option>
                <option value="pending">pending</option>
              </select>
              <input
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                placeholder="Zone"
                className="rounded-lg border border-stone-300 bg-[var(--surface)] px-2 py-1 text-xs font-semibold"
              />
            </div>
          </div>

          <Button type="submit" tone="crimson" disabled={busy}>
            {busy ? "Saving…" : `Save Stall #${stall.stallNumber} Allocation`}
          </Button>
        </form>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h3 className="font-bold text-base">Menu Items ({menuItems.length})</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!dishName.trim()) return;
            onBusy(true);
            try {
              await adminFetch(`/api/admin/stalls/${stall.id}/menu`, {
                method: "POST",
                body: JSON.stringify({
                  name: dishName.trim(),
                  price: Number(dishPrice) || 0,
                  diet: dishDiet,
                  section: dishSection,
                  image: dishImage.trim() || null,
                  available: true,
                }),
              });
              setDishName("");
              setDishImage("");
              await onDone("Menu item added");
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to add menu item.");
            } finally {
              onBusy(false);
            }
          }}
          className="mt-3 space-y-2"
        >
          <div className="grid gap-2 sm:grid-cols-[1.4fr_0.6fr_0.7fr_0.8fr_auto]">
            <input
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              placeholder="Dish name"
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
            />
            <input
              type="number"
              min={0}
              value={dishPrice}
              onChange={(e) => setDishPrice(e.target.value)}
              placeholder="₹"
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
            />
            <select
              value={dishDiet}
              onChange={(e) => setDishDiet(e.target.value as "veg" | "nonveg" | "egg")}
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
            >
              <option value="veg">Veg</option>
              <option value="nonveg">Non-veg</option>
              <option value="egg">Egg</option>
            </select>
            <input
              value={dishSection}
              onChange={(e) => setDishSection(e.target.value)}
              placeholder="Section"
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
            />
            <Button type="submit" size="sm" disabled={busy}>
              + Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={dishImage}
              onChange={(e) => setDishImage(e.target.value)}
              placeholder="Dish image URL (optional)"
              className="min-w-[14rem] flex-1 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
            />
            <label className="cursor-pointer rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-bold">
              Upload Dish Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void uploadPhoto(e.target.files?.[0], setDishImage)}
              />
            </label>
          </div>
        </form>

        <div className="mt-4 divide-y divide-stone-200">
          {menuItems.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
              <div>
                <span className="font-extrabold">{m.name}</span>{" "}
                <span className="rounded bg-stone-100 px-1.5 py-0.5 uppercase">{m.diet}</span> · ₹{m.price}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const next = prompt(`New price for ${m.name} (₹):`, String(m.price));
                    if (next === null || Number.isNaN(Number(next))) return;
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/menu/${m.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ price: Number(next) }),
                      });
                      await onDone("Menu price updated");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Failed to update price.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className="rounded-lg border border-stone-300 px-2 py-1 font-bold"
                >
                  Edit ₹
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/menu/${m.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ available: !m.available }),
                      });
                      await onDone("Availability updated");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Failed to update.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className={`rounded-lg px-2 py-1 font-extrabold ${
                    m.available ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {m.available ? "Available" : "Sold out"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/menu/${m.id}`, { method: "DELETE" });
                      await onDone("Menu item deleted");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Failed to delete.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className="rounded-lg border border-rose-200 px-2 py-1 font-bold text-rose-700"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h3 className="font-bold text-base">Special Offers ({offers.length})</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!offerTitle.trim()) return;
            onBusy(true);
            try {
              await adminFetch(`/api/admin/stalls/${stall.id}/offers`, {
                method: "POST",
                body: JSON.stringify({
                  title: offerTitle.trim(),
                  originalPrice: Number(offerOrig) || 0,
                  offerPrice: Number(offerDisc) || 0,
                  validFrom: "2027-01-07",
                  validTo: "2027-01-09",
                }),
              });
              setOfferTitle("");
              await onDone("Offer published");
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to create offer.");
            } finally {
              onBusy(false);
            }
          }}
          className="mt-3 grid gap-2 sm:grid-cols-[1.5fr_0.6fr_0.6fr_auto]"
        >
          <input
            value={offerTitle}
            onChange={(e) => setOfferTitle(e.target.value)}
            placeholder="Offer title"
            className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
          />
          <input
            type="number"
            min={0}
            value={offerOrig}
            onChange={(e) => setOfferOrig(e.target.value)}
            placeholder="Original ₹"
            className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
          />
          <input
            type="number"
            min={0}
            value={offerDisc}
            onChange={(e) => setOfferDisc(e.target.value)}
            placeholder="Offer ₹"
            className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
          />
          <Button type="submit" size="sm" disabled={busy}>
            Publish Offer
          </Button>
        </form>
        <div className="mt-3 space-y-2 text-xs">
          {offers.map((o) => (
            <div key={o.id} className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2">
              <span className="font-bold">
                {o.title} — ₹{o.offerPrice} <s className="text-[var(--text-muted)]">₹{o.originalPrice}</s>
              </span>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold">
                {o.approvalStatus ?? "approved"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function CategoriesTab({
  overview,
  busy,
  onBusy,
  onDone,
  onError,
}: {
  overview: OverviewData;
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDone: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [short, setShort] = useState("");
  const [section, setSection] = useState<"food" | "games">("food");
  const [blurb, setBlurb] = useState("");

  const foodCats = overview.categories.filter((c) => !c.isProhibited && c.section !== "games");
  const gameCats = overview.categories.filter((c) => !c.isProhibited && c.section === "games");

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-2 border-rose-300 bg-rose-50 p-5">
        <h2 className="font-display text-xl text-rose-900">Prohibited Games Policy (Blocked From Selection)</h2>
        <p className="mt-1 text-xs text-rose-800">
          Per COLOURS 2027 Fete auction regulations, the following games cannot be approved, added as categories, or
          assigned to any of the 152 stalls:
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {overview.prohibitedGames.map((g) => (
            <span key={g} className="rounded-full bg-rose-700 px-3 py-1 text-xs font-extrabold text-white">
              ✕ {g}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h3 className="font-bold text-base">Add Approved Food or Game Category</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            if (isProhibitedInput(name)) {
              onError("Blocked: Prohibited games (Dice, Cards, Lucky 7, Colour Ball) cannot be added.");
              return;
            }
            onBusy(true);
            try {
              const id = name
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "");
              await adminFetch("/api/admin/categories", {
                method: "POST",
                body: JSON.stringify({
                  id,
                  name: name.trim(),
                  short: (short || name).trim().slice(0, 24),
                  section,
                  blurb: blurb.trim(),
                }),
              });
              setName("");
              setShort("");
              setBlurb("");
              await onDone(`Added ${section} category`);
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to save category.");
            } finally {
              onBusy(false);
            }
          }}
          className="mt-3 grid gap-2 sm:grid-cols-[1.2fr_0.8fr_0.7fr_1.4fr_auto]"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <input
            value={short}
            onChange={(e) => setShort(e.target.value)}
            placeholder="Short badge"
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <select
            value={section}
            onChange={(e) => setSection(e.target.value as "food" | "games")}
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          >
            <option value="food">Food</option>
            <option value="games">Games</option>
          </select>
          <input
            value={blurb}
            onChange={(e) => setBlurb(e.target.value)}
            placeholder="Short description"
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <Button type="submit" size="sm" disabled={busy}>
            Save
          </Button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
          <h3 className="font-bold text-base">Official Food Categories ({foodCats.length})</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {foodCats.map((c) => (
              <span key={c.id} className="rounded-full bg-[var(--bg)] px-3 py-1 text-xs font-bold text-[var(--text)]">
                {c.name}
              </span>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
          <h3 className="font-bold text-base">Official Game Categories ({gameCats.length})</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {gameCats.map((c) => (
              <span key={c.id} className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">
                {c.name}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function EventsFacilitiesTab({
  overview,
  busy,
  onBusy,
  onDone,
  onError,
}: {
  overview: OverviewData;
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDone: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [facName, setFacName] = useState("");
  const [facType, setFacType] = useState<"water" | "first_aid" | "restroom" | "help_desk" | "stage">("water");
  const [facDesc, setFacDesc] = useState("");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
        <h3 className="font-bold text-base">Festival Announcements ({overview.announcements.length})</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            onBusy(true);
            try {
              await adminFetch("/api/admin/announcements", {
                method: "POST",
                body: JSON.stringify({ title: noticeTitle.trim(), body: noticeBody.trim(), category: "general", pinned: true }),
              });
              setNoticeTitle("");
              setNoticeBody("");
              await onDone("Announcement posted");
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to post announcement.");
            } finally {
              onBusy(false);
            }
          }}
          className="space-y-2"
        >
          <input
            value={noticeTitle}
            onChange={(e) => setNoticeTitle(e.target.value)}
            placeholder="Announcement title"
            required
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <textarea
            rows={2}
            value={noticeBody}
            onChange={(e) => setNoticeBody(e.target.value)}
            placeholder="Official announcement details"
            required
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <Button type="submit" size="sm" disabled={busy}>
            Publish Announcement
          </Button>
        </form>
        <div className="space-y-2 text-xs">
          {overview.announcements.map((a) => (
            <div key={a.id} className="rounded-xl border border-stone-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-extrabold">{a.title}</div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/announcements/${a.id}`, { method: "DELETE" });
                      await onDone("Announcement deleted");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Delete failed.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className="text-[11px] font-bold text-rose-700"
                >
                  Delete
                </button>
              </div>
              <p className="mt-1 text-[var(--text-muted)]">{a.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
        <h3 className="font-bold text-base">
          Facilities ({overview.facilities.length}) & Official Events ({overview.events.length})
        </h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            onBusy(true);
            try {
              const id = `fac-${Date.now()}`;
              await adminFetch("/api/admin/facilities", {
                method: "POST",
                body: JSON.stringify({
                  id,
                  name: facName.trim(),
                  type: facType,
                  description: facDesc.trim(),
                }),
              });
              setFacName("");
              setFacDesc("");
              await onDone("Facility saved");
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to add facility.");
            } finally {
              onBusy(false);
            }
          }}
          className="grid gap-2 sm:grid-cols-[1.2fr_0.9fr_auto]"
        >
          <input
            value={facName}
            onChange={(e) => setFacName(e.target.value)}
            placeholder="Facility name (e.g. Drinking Water B)"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <select
            value={facType}
            onChange={(e) => setFacType(e.target.value as "water" | "first_aid" | "restroom" | "help_desk" | "stage")}
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          >
            <option value="water">Water Point</option>
            <option value="first_aid">First Aid</option>
            <option value="restroom">Restroom</option>
            <option value="help_desk">Help Desk</option>
            <option value="stage">Stage</option>
          </select>
          <Button type="submit" size="sm" disabled={busy}>
            Add Facility
          </Button>
          <input
            value={facDesc}
            onChange={(e) => setFacDesc(e.target.value)}
            placeholder="Location description"
            className="sm:col-span-3 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold"
          />
        </form>

        <div className="max-h-72 space-y-1.5 overflow-y-auto text-xs">
          {overview.events.map((ev) => (
            <div key={ev.id} className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2">
              <div>
                <span className="font-extrabold">{ev.title}</span>{" "}
                <span className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[10px] font-bold uppercase">
                  {ev.section || "general"}
                </span>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {ev.venue} · {ev.timingConfirmed ? `${ev.startTime}–${ev.endTime}` : "Schedule Pending Confirmation"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ManagersOffersTab({
  managers,
  stalls,
  offers,
  busy,
  onBusy,
  onDone,
  onError,
}: {
  managers: ManagerRow[];
  stalls: OverviewData["stalls"];
  offers: OverviewData["offers"];
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDone: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [stallInput, setStallInput] = useState("chai-adda");

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h3 className="font-bold text-base">Create Stall Manager (Max 10 Stalls per Manager)</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            onBusy(true);
            try {
              const stallIds = stallInput
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 10);
              await adminFetch("/api/admin/managers", {
                method: "POST",
                body: JSON.stringify({ email: email.trim(), password, fullName: fullName.trim(), mobile, stallIds }),
              });
              setFullName("");
              setEmail("");
              setPassword("");
              await onDone("Manager account created");
            } catch (err) {
              onError(err instanceof Error ? err.message : "Failed to create manager.");
            } finally {
              onBusy(false);
            }
          }}
          className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Manager email"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Temp password"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <input
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="Mobile"
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <input
            value={stallInput}
            onChange={(e) => setStallInput(e.target.value)}
            placeholder="Stall IDs (comma-sep)"
            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <Button type="submit" size="sm" disabled={busy}>
            Create Manager
          </Button>
        </form>

        <div className="mt-4 divide-y divide-stone-200 text-xs">
          {managers.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <div className="font-extrabold">
                  {m.full_name || m.email} · <span className="text-[var(--text-muted)]">{m.email}</span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Assigned stalls ({m.stallIds.length}/10):{" "}
                  {m.stallIds
                    .map((id) => stalls.find((s) => s.id === id)?.name || id)
                    .join(", ") || "None"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const next = prompt(
                      `Assigned stall IDs for ${m.email} (max 10, comma separated):`,
                      m.stallIds.join(", "),
                    );
                    if (next === null) return;
                    const ids = next
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean);
                    if (ids.length > 10) {
                      onError("Managers cannot be assigned more than 10 stalls.");
                      return;
                    }
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/managers/${m.id}/stalls`, {
                        method: "PUT",
                        body: JSON.stringify({ stallIds: ids }),
                      });
                      await onDone("Manager stall assignments updated");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Assignment update failed.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className="rounded-lg border border-stone-300 px-2.5 py-1 font-bold"
                >
                  Edit Stalls
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    onBusy(true);
                    try {
                      const next = m.status === "active" ? "suspended" : "active";
                      await adminFetch(`/api/admin/managers/${m.id}/status`, {
                        method: "PATCH",
                        body: JSON.stringify({ status: next }),
                      });
                      await onDone(`Manager ${next}`);
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Status update failed.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className={`rounded-lg px-2.5 py-1 font-extrabold ${
                    m.status === "active" ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"
                  }`}
                >
                  {m.status}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h3 className="font-bold text-base">Offer Approvals ({offers.length})</h3>
        <div className="mt-3 divide-y divide-stone-200 text-xs">
          {offers.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-extrabold">{o.title}</span> · Stall: {o.stallId} · ₹{o.offerPrice} (from ₹
                {o.originalPrice})
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold">
                  {o.approvalStatus ?? "approved"}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/offers/${o.id}/review`, {
                        method: "POST",
                        body: JSON.stringify({ decision: "approved" }),
                      });
                      await onDone("Offer approved");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Approval failed.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className="rounded-lg bg-emerald-100 px-2 py-1 font-bold text-emerald-900"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    onBusy(true);
                    try {
                      await adminFetch(`/api/admin/offers/${o.id}/review`, {
                        method: "POST",
                        body: JSON.stringify({ decision: "rejected" }),
                      });
                      await onDone("Offer rejected");
                    } catch (err) {
                      onError(err instanceof Error ? err.message : "Rejection failed.");
                    } finally {
                      onBusy(false);
                    }
                  }}
                  className="rounded-lg bg-rose-100 px-2 py-1 font-bold text-rose-900"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SystemTab({
  overview,
  aiUsage,
  busy,
  onBusy,
  onDone,
  onError,
}: {
  overview: OverviewData;
  aiUsage: Record<string, unknown> | null;
  busy: boolean;
  onBusy: (v: boolean) => void;
  onDone: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-3">
        <h3 className="font-bold text-base">Festival Verification & Auction Summary</h3>
        <div className="rounded-2xl bg-[var(--bg)] p-4 text-xs space-y-1.5">
          <div>
            <strong>Festival:</strong> {overview.festival.name || "COLOURS 2027"} · {overview.festival.dates || "7–9 Jan 2027"}
          </div>
          <div>
            <strong>Venue:</strong> {overview.festival.venue || "Aditya University, Surampalem"}
          </div>
          {overview.festival.auction && (
            <>
              <div>
                <strong>Auction:</strong> {overview.festival.auction.dates} at {overview.festival.auction.venue}
              </div>
              <div>
                <strong>Deposit & Settlement:</strong> ₹{overview.festival.auction.depositInr.toLocaleString("en-IN")} at{" "}
                {overview.festival.auction.cashCounterVenue} · Final 20% by{" "}
                {overview.festival.auction.finalBalanceDeadline}
              </div>
            </>
          )}
        </div>
        <Button
          tone="mustard"
          disabled={busy}
          onClick={async () => {
            onBusy(true);
            try {
              await adminFetch("/api/admin/festival", {
                method: "PATCH",
                body: JSON.stringify({ dataVerified: !overview.festival.dataVerified }),
              });
              await onDone("Festival verification flag updated");
            } catch (err) {
              onError(err instanceof Error ? err.message : "Update failed.");
            } finally {
              onBusy(false);
            }
          }}
        >
          Data Verified: {overview.festival.dataVerified ? "Verified ✓" : "Unverified"} (Toggle)
        </Button>
      </section>

      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h3 className="font-bold text-base">Gemini Multi-Agent Knowledge Telemetry</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          All four agents (Chat, Food Recommendation, Map, Day Plan) receive selective records from the live 152-stall
          festival knowledge cache and strictly refuse fabricated prices, timings, or prohibited games.
        </p>
        <pre className="mt-3 max-h-64 overflow-auto rounded-2xl bg-[#241A16] p-3 text-[11px] text-[#FFF6DE]">
          {JSON.stringify(aiUsage ?? { status: "telemetry unavailable" }, null, 2)}
        </pre>
      </section>
    </div>
  );
}

export function VendorDashboard() {
  return (
    <div className="min-h-screen bg-[var(--bg)] pb-16">
      <PageHeader
        eyebrow="Dedicated Manager Application"
        title="COLOURS 2027 Manager Portal"
      >
        Stall managers manage their assigned stalls, menus, dish photographs, pricing, and offers through the separate Manager Portal.
      </PageHeader>
      <div className="mx-auto mt-8 max-w-xl px-4">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm space-y-4">
          <p className="text-sm text-[var(--text-muted)]">
            For strict RBAC separation, manager logins and stall updates (up to 10 assigned stalls per manager) live on
            the dedicated Manager Portal application.
          </p>
          <a
            href="/manager/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-extrabold text-white"
          >
            Open COLOURS 2027 Manager Portal →
          </a>
        </div>
      </div>
    </div>
  );
}
