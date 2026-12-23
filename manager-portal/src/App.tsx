import { useEffect, useState, type FormEvent } from "react";
import { managerApi, type ManagerProfile, type MenuItem, type Offer, type Stall } from "./lib/api";
import {
  consumeGoogleRedirectIdToken,
  isFirebaseConfigured,
  signInWithGoogleIdToken,
} from "./lib/firebase";
import {
  getAccessToken,
  managerSignIn,
  managerSignInWithGoogleToken,
  managerSignOut,
} from "./lib/session";
import { ThemeProvider, ThemeToggleButton } from "./lib/theme";

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getFestivalDateToday(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function App() {
  return (
    <ThemeProvider>
      <ManagerPortalInner />
    </ThemeProvider>
  );
}

function ManagerPortalInner() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ManagerProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadSession = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      if (!getAccessToken()) {
        setProfile(null);
        return;
      }
      const me = await managerApi.getMe();
      if (me.profile.role !== "manager") {
        setAuthError("Access denied: this portal is exclusively for assigned Stall Managers.");
        setProfile(null);
      } else if (me.profile.status === "suspended") {
        setAuthError("Your manager account is currently suspended. Please contact the festival Admin.");
        setProfile(null);
      } else {
        setProfile(me.profile);
      }
    } catch (err) {
      setAuthError(getErrorMessage(err, "Failed to verify manager session."));
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSession();
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-stone-100 p-6">
        <p className="rounded-2xl border-2 border-stone-900 bg-white px-5 py-3 font-bold">Loading Manager Portal…</p>
      </div>
    );
  }

  if (!profile) {
    return <LoginScreen error={authError} onLogin={loadSession} />;
  }

  return (
    <ManagerDashboard
      profile={profile}
      onSignOut={async () => {
        await managerSignOut();
      }}
    />
  );
}

function LoginScreen({ error, onLogin }: { error: string | null; onLogin: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    consumeGoogleRedirectIdToken()
      .then(async (idToken) => {
        if (!idToken || !active) return;
        setGoogleSubmitting(true);
        await managerSignInWithGoogleToken(idToken);
        await onLogin();
      })
      .catch((err) => {
        if (active) setLocalError(getErrorMessage(err, "Google sign-in failed."));
      })
      .finally(() => {
        if (active) setGoogleSubmitting(false);
      });
    return () => {
      active = false;
    };
  }, [onLogin]);

  const onGoogleSignIn = async () => {
    setGoogleSubmitting(true);
    setLocalError(null);
    try {
      const idToken = await signInWithGoogleIdToken();
      if (!idToken) return;
      await managerSignInWithGoogleToken(idToken);
      await onLogin();
    } catch (err) {
      setLocalError(getErrorMessage(err, "Google sign-in failed."));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setLocalError(null);
    try {
      await managerSignIn(email, password);
      await onLogin();
    } catch (err) {
      setLocalError(getErrorMessage(err, "Unable to sign in. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const errMsg = localError ?? error;

  return (
    <div className="manager-app relative grid min-h-screen place-items-center bg-stone-950 p-4 text-stone-100">
      <div className="fixed right-4 top-4 z-20">
        <ThemeToggleButton />
      </div>
      <div className="w-full max-w-md rounded-3xl border-2 border-stone-800 bg-stone-900 p-6 shadow-2xl sm:p-8">
        <p className="text-xs font-extrabold uppercase tracking-widest text-lime-300">COLOURS 2027</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Manager Portal</h1>
        <p className="mt-1 text-sm text-stone-400">
          Sign in with your Admin-provisioned manager account to manage your assigned stalls.
        </p>

        {errMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-sm font-semibold text-rose-200">
            {errMsg}
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={googleSubmitting || submitting}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-stone-700 bg-white px-4 py-3 text-sm font-extrabold text-stone-950 transition hover:bg-stone-100 disabled:opacity-60"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{googleSubmitting ? "Verifying Manager Google Account…" : "Continue with Google"}</span>
          </button>
        </div>

        <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-stone-500">
          <span className="h-px flex-1 bg-stone-800" />
          <span>Or email &amp; password</span>
          <span className="h-px flex-1 bg-stone-800" />
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="m-email" className="mb-1 block text-xs font-bold uppercase tracking-wider text-stone-300">
              Email
            </label>
            <input
              id="m-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-white focus:border-lime-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="m-pass" className="mb-1 block text-xs font-bold uppercase tracking-wider text-stone-300">
              Password
            </label>
            <input
              id="m-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-white focus:border-lime-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-lime-300 px-4 py-3 text-sm font-extrabold text-stone-950 transition hover:bg-lime-200 disabled:opacity-60"
          >
            {submitting ? "Signing in…" : "Sign in to Manager Portal"}
          </button>
        </form>
      </div>
    </div>
  );
}

type ManagerView = "overview" | "stall" | "menu" | "offers";

function ManagerDashboard({ profile, onSignOut }: { profile: ManagerProfile; onSignOut: () => Promise<void> }) {
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [selectedStallId, setSelectedStallId] = useState<string>("");
  const [view, setView] = useState<ManagerView>("overview");
  const [stallSearch, setStallSearch] = useState("");
  const [loadingData, setLoadingData] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const refresh = async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const data = await managerApi.getAssignedStalls();
      setStalls(data.stalls);
      setMenuItems(data.menuItems);
      setOffers(data.offers);
      if (data.stalls.length > 0 && !data.stalls.some((s) => s.id === selectedStallId)) {
        setSelectedStallId(data.stalls[0].id);
      } else if (data.stalls.length === 0) {
        setSelectedStallId("");
      }
      return true;
    } catch (error) {
      setLoadError(getErrorMessage(error, "Unable to load your assigned stalls."));
      return false;
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const runMutation = async (action: () => Promise<unknown>, successMessage: string): Promise<boolean> => {
    setBusy(true);
    setLoadError(null);
    try {
      await action();
      const refreshed = await refresh();
      notify(refreshed ? successMessage : `${successMessage}. Refresh the dashboard to confirm the latest data.`);
      return refreshed;
    } catch (error) {
      const message = getErrorMessage(error, "The change could not be saved.");
      setLoadError(message);
      notify(`Save failed: ${message}`);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await onSignOut();
    } catch (error) {
      setSignOutError(getErrorMessage(error, "Unable to sign out. Please try again."));
    }
  };

  const currentStall = stalls.find((s) => s.id === selectedStallId) ?? null;
  const stallMenu = menuItems.filter((m) => m.stall_id === selectedStallId);
  const stallOffers = offers.filter((o) => o.stall_id === selectedStallId);
  const visibleStalls = stalls.filter((stall) =>
    `${stall.name} ${stall.stall_number ?? ""} ${stall.slot_id ?? ""}`.toLowerCase().includes(stallSearch.trim().toLowerCase()),
  );
  const availableMenuCount = menuItems.filter((item) => item.available).length;
  const pendingOfferCount = offers.filter((offer) => offer.approval_status === "pending").length;

  return (
    <div className="manager-app min-h-screen bg-stone-100 text-stone-950">
      <header className="border-b border-stone-900 bg-stone-950 px-4 py-4 text-stone-100 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-lime-300">COLOURS 2027 · Manager Portal</p>
            <h1 className="mt-1 text-xl font-black sm:text-2xl">
              Welcome, {profile.full_name || profile.email}
            </h1>
            <p className="mt-1 text-xs text-stone-400">{stalls.length} of 10 assigned stalls</p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-xl border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-bold hover:bg-stone-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl border-2 border-stone-900 bg-lime-300 px-4 py-2.5 text-sm font-extrabold shadow-lg">
          {toast}
        </div>
      )}

      {signOutError && (
        <div role="alert" className="mx-auto mt-4 max-w-7xl rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
          {signOutError}
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
        {loadError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">
            <span>{loadError}</span>
            <button type="button" onClick={() => void refresh()} className="rounded-lg border border-rose-300 px-3 py-1.5 font-bold hover:bg-rose-100">
              Retry
            </button>
          </div>
        )}

        {(!loadingData || stalls.length > 0) && <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Assigned stalls", value: stalls.length, detail: "Verified account access" },
            { label: "Menu items", value: menuItems.length, detail: `${availableMenuCount} currently available` },
            { label: "Offers", value: offers.length, detail: `${pendingOfferCount} awaiting Admin review` },
            { label: "Current workspace", value: currentStall?.name ?? "Select a stall", detail: currentStall?.slot_id ? `Position ${currentStall.slot_id}` : "Assigned stalls only" },
          ].map((stat) => (
            <article key={stat.label} className="manager-card p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">{stat.label}</p>
              <p className="mt-2 truncate text-xl font-extrabold">{stat.value}</p>
              <p className="mt-1 truncate text-xs text-stone-500">{stat.detail}</p>
            </article>
          ))}
        </section>}

        <section className="manager-card p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">Your assigned stalls</h2>
              <p className="mt-1 text-sm text-stone-500">Only stalls authorized for your manager account are shown.</p>
            </div>
            <label className="w-full sm:max-w-xs">
              <span className="sr-only">Search assigned stalls</span>
              <input
                type="search"
                value={stallSearch}
                onChange={(event) => setStallSearch(event.target.value)}
                placeholder="Search stalls or positions"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {visibleStalls.map((stall) => (
              <button
                key={stall.id}
                type="button"
                onClick={() => setSelectedStallId(stall.id)}
                aria-pressed={stall.id === selectedStallId}
                className={`shrink-0 rounded-xl border px-3.5 py-2 text-left text-sm font-bold transition ${
                  stall.id === selectedStallId ? "border-[#861F35] bg-lime-300" : "border-stone-300 bg-white hover:bg-stone-50"
                }`}
              >
                <span className="block max-w-[12rem] truncate">{stall.name}</span>
                <span className="mt-0.5 block text-xs font-medium text-stone-500">
                  {stall.stall_number ? `Stall ${stall.stall_number}` : stall.slot_id ? `Position ${stall.slot_id}` : "Assigned"}
                </span>
              </button>
            ))}
            {visibleStalls.length === 0 && stalls.length > 0 && (
              <p className="py-2 text-sm text-stone-500">No assigned stalls match that search.</p>
            )}
          </div>
        </section>

        {stalls.length === 0 ? loadError ? null : (
          <div className="manager-card p-8 text-center">
            {loadingData ? (
              <p className="text-sm font-bold">Loading assigned stalls…</p>
            ) : (
              <>
                <h2 className="text-xl font-black">No stalls assigned yet</h2>
                <p className="mt-1 text-sm text-stone-600">
                  An Admin can assign up to 10 stalls to your account from the Admin Dashboard.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <nav aria-label="Manager workspace" className="flex gap-2 overflow-x-auto border-b border-stone-300 pb-3">
              {([
                ["overview", "Overview"],
                ["stall", "Stall profile"],
                ["menu", "Menu & availability"],
                ["offers", "Offers"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  aria-current={view === id ? "page" : undefined}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
                    view === id ? "bg-stone-950 text-white" : "border border-stone-300 bg-white hover:bg-stone-50"
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={loadingData}
                className="ml-auto shrink-0 rounded-full border border-stone-300 px-4 py-2 text-sm font-bold hover:bg-white disabled:opacity-50"
              >
                {loadingData ? "Refreshing…" : "Refresh"}
              </button>
            </nav>

            {currentStall && view === "overview" && (
              <section className="manager-card grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-stone-500">Selected stall</p>
                  <h2 className="mt-1 text-2xl font-black">{currentStall.name}</h2>
                  <p className="mt-2 max-w-2xl text-sm text-stone-600">{currentStall.tagline || currentStall.description || "No public description has been added."}</p>
                  <p className="mt-3 text-xs font-semibold text-stone-500">
                    {currentStall.stall_number ? `Stall ${currentStall.stall_number}` : currentStall.slot_id ? `Position ${currentStall.slot_id}` : "Position not verified"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setView("stall")} className="rounded-xl bg-stone-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-stone-800">
                    Edit profile
                  </button>
                  <button type="button" onClick={() => setView("menu")} className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-bold hover:bg-stone-50">
                    Manage menu
                  </button>
                  <button type="button" onClick={() => setView("offers")} className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-bold hover:bg-stone-50">
                    Manage offers
                  </button>
                </div>
              </section>
            )}

            {currentStall && view === "stall" && (
              <StallProfileCard
                stall={currentStall}
                busy={busy}
                onSave={(patch) => runMutation(() => managerApi.updateStall(currentStall.id, patch), "Stall profile updated.")}
              />
            )}

            {currentStall && view === "offers" && (
              <OffersCard
                offers={stallOffers}
                busy={busy}
                onCreate={(offer) => runMutation(() => managerApi.createOffer(currentStall.id, offer), "Offer submitted for Admin approval.")}
                onUpdate={(id, patch) => runMutation(() => managerApi.updateOffer(id, patch), "Offer updated and submitted for Admin review.")}
                onDelete={(id) => runMutation(() => managerApi.deleteOffer(id), "Offer removed.")}
              />
            )}

            {currentStall && view === "menu" && (
              <MenuCard
                items={stallMenu}
                busy={busy}
                onAdd={(item) => runMutation(() => managerApi.createMenuItem(currentStall.id, item), "Menu item added.")}
                onUpdate={(item, patch) => runMutation(() => managerApi.updateMenuItem(item.id, patch), "Menu item updated.")}
                onUpdateImage={(item, image) => runMutation(() => managerApi.updateMenuItem(item.id, { image }), "Menu image updated.")}
                onToggleAvailable={(item) => runMutation(() => managerApi.updateMenuItem(item.id, { available: !item.available }), "Availability updated.")}
                onDelete={(id) => runMutation(() => managerApi.deleteMenuItem(id), "Menu item removed.")}
              />
            )}

            {loadingData && stalls.length > 0 && (
              <p role="status" className="text-sm font-semibold text-stone-500">Refreshing assigned data…</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function StallProfileCard({
  stall,
  busy,
  onSave,
}: {
  stall: Stall;
  busy: boolean;
  onSave: (patch: {
    name: string;
    tagline: string;
    description: string;
    gameName?: string | null;
    gamePrice?: number | null;
    gameDuration?: string | null;
    gameRules?: string | null;
  }) => Promise<boolean>;
}) {
  const [name, setName] = useState(stall.name);
  const [tagline, setTagline] = useState(stall.tagline);
  const [description, setDescription] = useState(stall.description);
  const [gameName, setGameName] = useState(stall.game_name ?? "");
  const [gamePrice, setGamePrice] = useState(stall.game_price != null ? String(stall.game_price) : "");
  const [gameDuration, setGameDuration] = useState(stall.game_duration ?? "");
  const [gameRules, setGameRules] = useState(stall.game_rules ?? "");

  useEffect(() => {
    setName(stall.name);
    setTagline(stall.tagline);
    setDescription(stall.description);
    setGameName(stall.game_name ?? "");
    setGamePrice(stall.game_price != null ? String(stall.game_price) : "");
    setGameDuration(stall.game_duration ?? "");
    setGameRules(stall.game_rules ?? "");
  }, [stall]);

  return (
    <section className="rounded-3xl border-2 border-stone-900 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-black">Stall Profile</h2>
        {stall.main_category === "games" && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-900">
            Game Stall
          </span>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSave({
            name,
            tagline,
            description,
            ...(stall.main_category === "games"
              ? {
                  gameName: gameName.trim() || null,
                  gamePrice: gamePrice.trim() ? Number(gamePrice) : null,
                  gameDuration: gameDuration.trim() || null,
                  gameRules: gameRules.trim() || null,
                }
              : {}),
          });
        }}
        className="mt-4 space-y-3"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Stall name"
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
        />
        <input
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Tagline"
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
        />
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
        />
        {stall.main_category === "games" && (
          <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3">
            <div className="text-xs font-extrabold text-amber-950">Game Details</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="Game Name"
                className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold"
              />
              <input
                type="number"
                min={0}
                value={gamePrice}
                onChange={(e) => setGamePrice(e.target.value)}
                placeholder="Entry ₹"
                className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold"
              />
              <input
                value={gameDuration}
                onChange={(e) => setGameDuration(e.target.value)}
                placeholder="Duration"
                className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold"
              />
            </div>
            <textarea
              rows={2}
              value={gameRules}
              onChange={(e) => setGameRules(e.target.value)}
              placeholder="Game rules"
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold"
            />
          </div>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-stone-950 px-4 py-2 text-xs font-extrabold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-stone-800 active:scale-95 disabled:opacity-60"
        >
          Save Stall Profile
        </button>
      </form>
    </section>
  );
}

function MenuCard({
  items,
  busy,
  onAdd,
  onUpdate,
  onToggleAvailable,
  onUpdateImage,
  onDelete,
}: {
  items: MenuItem[];
  busy: boolean;
  onAdd: (item: {
    name: string;
    price: number;
    diet: "veg" | "nonveg" | "egg";
    section: string;
    description: string;
    image?: string | null;
    available: boolean;
    popular: boolean;
  }) => Promise<boolean>;
  onUpdate: (item: MenuItem, patch: Partial<Omit<MenuItem, "id" | "stall_id">>) => Promise<boolean>;
  onToggleAvailable: (item: MenuItem) => Promise<boolean>;
  onUpdateImage: (item: MenuItem, image: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("100");
  const [diet, setDiet] = useState<"veg" | "nonveg" | "egg">("veg");
  const [section, setSection] = useState("Mains");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editDiet, setEditDiet] = useState<MenuItem["diet"]>("veg");
  const [editSection, setEditSection] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editImage, setEditImage] = useState("");
  const [editAvailable, setEditAvailable] = useState(true);
  const [editPopular, setEditPopular] = useState(false);
  const [editFeatured, setEditFeatured] = useState(false);

  const beginEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditDiet(item.diet);
    setEditSection(item.section);
    setEditDescription(item.description);
    setEditImage(item.image ?? "");
    setEditAvailable(item.available);
    setEditPopular(item.popular);
    setEditFeatured(Boolean(item.featured));
  };

  const handleFileUpload = async (file: File | undefined, onDone: (url: string) => Promise<unknown> | void) => {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const url = await managerApi.uploadImage(file);
      await onDone(url);
    } catch (err) {
      setUploadError(getErrorMessage(err, "Image upload failed."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="manager-card p-5">
      <h2 className="text-lg font-black">Menu & Availability ({items.length} items)</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const numericPrice = Number(price);
          if (!name.trim() || !Number.isFinite(numericPrice) || numericPrice < 0 || !section.trim()) return;
          const saved = await onAdd({
            name: name.trim(),
            price: numericPrice,
            diet,
            section: section.trim(),
            description: description.trim(),
            image: image.trim() || null,
            available: true,
            popular: false,
          });
          if (saved) {
            setName("");
            setDescription("");
            setImage("");
          }
        }}
        className="mt-4 space-y-2"
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.5fr_0.7fr_0.7fr_0.9fr_auto]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Dish name"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price ₹"
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
          />
          <select
            value={diet}
            onChange={(e) => setDiet(e.target.value as "veg" | "nonveg" | "egg")}
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
          >
            <option value="veg">Veg</option>
            <option value="nonveg">Non-veg</option>
          </select>
          <input
            value={section}
            onChange={(e) => setSection(e.target.value)}
            placeholder="Section"
            required
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
          />
          <button
            type="submit"
            disabled={busy || uploading || !name.trim()}
            className="rounded-xl bg-lime-300 px-4 py-2 text-xs font-extrabold text-stone-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-lime-200 active:scale-95 disabled:opacity-60"
          >
            + Add Dish
          </button>
        </div>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Dish description (optional)"
          maxLength={400}
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="Dish image URL (optional, or upload a photo →)"
            className="min-w-[16rem] flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
          />
          <label className="cursor-pointer rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold hover:bg-stone-100">
            {uploading ? "Uploading…" : "Upload Photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploading || busy}
              onChange={(e) => void handleFileUpload(e.target.files?.[0], (url) => setImage(url))}
            />
          </label>
          {image && <img src={image} alt="Preview" className="size-9 rounded-lg border border-stone-300 object-cover" />}
        </div>
        {uploadError && <p role="alert" className="text-sm font-semibold text-rose-700">{uploadError}</p>}
      </form>

      <ul className="mt-4 divide-y divide-stone-200">
        {items.map((item) => (
          <li key={item.id} className="py-4 text-sm">
            {editingId === item.id ? (
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  const numericPrice = Number(editPrice);
                  if (!editName.trim() || !Number.isFinite(numericPrice) || numericPrice < 0 || !editSection.trim()) return;
                  const saved = await onUpdate(item, {
                    name: editName.trim(),
                    price: numericPrice,
                    diet: editDiet,
                    section: editSection.trim(),
                    description: editDescription.trim(),
                    image: editImage.trim() || null,
                    available: editAvailable,
                    popular: editPopular,
                    featured: editFeatured,
                  });
                  if (saved) setEditingId(null);
                }}
                className="space-y-2 rounded-2xl border border-stone-200 bg-stone-50 p-3"
              >
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} required maxLength={120} placeholder="Dish name" className="rounded-lg border px-3 py-2" />
                  <input type="number" min={0} step="0.01" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} required placeholder="Price ₹" className="rounded-lg border px-3 py-2" />
                  <select value={editDiet} onChange={(e) => setEditDiet(e.target.value as MenuItem["diet"])} className="rounded-lg border px-3 py-2">
                    <option value="veg">Veg</option>
                    <option value="nonveg">Non-veg</option>
                    {item.diet === "egg" && <option value="egg">Egg (existing)</option>}
                  </select>
                  <input value={editSection} onChange={(e) => setEditSection(e.target.value)} required maxLength={60} placeholder="Menu section" className="rounded-lg border px-3 py-2" />
                </div>
                <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} maxLength={400} rows={2} placeholder="Dish description" className="w-full rounded-lg border px-3 py-2" />
                <input value={editImage} onChange={(e) => setEditImage(e.target.value)} maxLength={1000} placeholder="Image URL" className="w-full rounded-lg border px-3 py-2" />
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={editAvailable} onChange={(e) => setEditAvailable(e.target.checked)} /> Available</label>
                  <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={editPopular} onChange={(e) => setEditPopular(e.target.checked)} /> Popular</label>
                  <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={editFeatured} onChange={(e) => setEditFeatured(e.target.checked)} /> Featured</label>
                  <button type="submit" disabled={busy} className="rounded-lg bg-stone-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Save changes</button>
                  <button type="button" disabled={busy} onClick={() => setEditingId(null)} className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-bold">Cancel</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  {item.image ? (
                    <img src={item.image} alt="" className="size-11 shrink-0 rounded-xl border border-stone-300 object-cover" />
                  ) : (
                    <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-dashed border-stone-300 bg-stone-50 text-[10px] font-bold text-stone-400">No img</div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-extrabold">{item.name}</p>
                    <p className="mt-0.5 text-xs text-stone-500">{item.diet} · {item.section}{item.popular ? " · Popular" : ""}{item.featured ? " · Featured" : ""}</p>
                    <p className="mt-1 font-extrabold">₹{item.price}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" disabled={busy} onClick={() => beginEdit(item)} className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold hover:bg-stone-50">Edit details</button>
                  <label className="cursor-pointer rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold hover:bg-stone-50">
                    Upload image
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading || busy} onChange={(e) => void handleFileUpload(e.target.files?.[0], (url) => onUpdateImage(item, url))} />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onToggleAvailable(item)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold ${item.available ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}
                  >
                    {item.available ? "Available" : "Sold out"}
                  </button>
                  <button type="button" disabled={busy} onClick={() => window.confirm(`Remove ${item.name} from this menu?`) && void onDelete(item.id)} className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50">Delete</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {uploadError && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">{uploadError}</p>}
    </section>
  );
}

function OffersCard({
  offers,
  busy,
  onCreate,
  onUpdate,
  onDelete,
}: {
  offers: Offer[];
  busy: boolean;
  onCreate: (offer: {
    title: string;
    type: string;
    description: string;
    originalPrice: number;
    offerPrice: number;
    validFrom: string;
    validTo: string;
  }) => Promise<boolean>;
  onUpdate: (
    id: string,
    patch: {
      title: string;
      type: string;
      description: string;
      originalPrice: number;
      offerPrice: number;
      validFrom: string;
      validTo: string;
    },
  ) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Combo");
  const [description, setDescription] = useState("");
  const [originalPrice, setOriginalPrice] = useState("200");
  const [offerPrice, setOfferPrice] = useState("150");
  const [validFrom, setValidFrom] = useState("2027-01-07");
  const [validTo, setValidTo] = useState("2027-01-09");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const clearForm = () => {
    setTitle("");
    setType("Combo");
    setDescription("");
    setOriginalPrice("200");
    setOfferPrice("150");
    setValidFrom("2027-01-07");
    setValidTo("2027-01-09");
    setEditingId(null);
    setFormError(null);
  };

  const startEditing = (offer: Offer) => {
    setEditingId(offer.id);
    setTitle(offer.title);
    setType(offer.type);
    setDescription(offer.description);
    setOriginalPrice(String(offer.original_price));
    setOfferPrice(String(offer.offer_price));
    setValidFrom(offer.valid_from);
    setValidTo(offer.valid_to);
    setFormError(null);
  };

  const statusLabel = (offer: Offer) => {
    if (offer.approval_status !== "approved") return offer.approval_status;
    const today = getFestivalDateToday();
    if (offer.valid_to < today) return "expired";
    if (offer.valid_from > today) return "scheduled";
    return "active";
  };

  return (
    <section className="manager-card p-5">
      <h2 className="text-lg font-black">Special Offers ({offers.length})</h2>
      <p className="mt-1 text-sm text-stone-500">Offers created or edited by managers require Admin approval before appearing publicly.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setFormError(null);
          const original = Number(originalPrice);
          const offer = Number(offerPrice);
          if (!Number.isFinite(original) || !Number.isFinite(offer) || original < 0 || offer < 0) {
            setFormError("Enter valid non-negative prices.");
            return;
          }
          if (offer > original) {
            setFormError("Offer price cannot be greater than the original price.");
            return;
          }
          if (validFrom > validTo) {
            setFormError("Offer end date must be on or after the start date.");
            return;
          }
          const payload = {
            title: title.trim(),
            type: type.trim(),
            description: description.trim(),
            originalPrice: original,
            offerPrice: offer,
            validFrom,
            validTo,
          };
          if (!payload.title || !payload.type) return;
          const saved = editingId ? await onUpdate(editingId, payload) : await onCreate(payload);
          if (saved) clearForm();
        }}
        className="mt-4 space-y-2 rounded-2xl border border-stone-200 bg-stone-50 p-3"
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Offer title" required maxLength={140} className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold" />
          <input value={type} onChange={(e) => setType(e.target.value)} placeholder="Offer type (e.g. Combo)" required maxLength={40} className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold" />
          <input type="number" min={0} step="0.01" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} placeholder="Original ₹" required className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold" />
          <input type="number" min={0} step="0.01" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="Offer ₹" required className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold" />
          <label className="text-xs font-semibold text-stone-600">Valid from<input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} required className="mt-1 block w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-stone-600">Valid through<input type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} required className="mt-1 block w-full rounded-xl border border-stone-300 px-3 py-2 text-sm" /></label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Offer details (optional)" maxLength={500} rows={2} className="rounded-xl border border-stone-300 px-3 py-2 text-sm sm:col-span-2" />
          <div className="flex items-center gap-2">
            <button type="submit" disabled={busy} className="rounded-xl bg-stone-950 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">
              {editingId ? "Save offer" : "Submit for approval"}
            </button>
            {editingId && <button type="button" disabled={busy} onClick={clearForm} className="rounded-xl border border-stone-300 px-4 py-2.5 text-xs font-bold">Cancel</button>}
          </div>
        </div>
        {formError && <p role="alert" className="text-sm font-semibold text-rose-700">{formError}</p>}
      </form>
      <ul className="mt-4 space-y-2 text-sm">
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 px-3 py-3">
            <div className="min-w-0">
              <p className="font-bold">{offer.title} · ₹{offer.offer_price} <span className="font-normal text-stone-500">(was ₹{offer.original_price})</span></p>
              <p className="mt-1 text-xs text-stone-500">{offer.valid_from} – {offer.valid_to}{offer.description ? ` · ${offer.description}` : ""}</p>
              <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                statusLabel(offer) === "active" ? "bg-emerald-100 text-emerald-900" :
                  statusLabel(offer) === "pending" ? "bg-amber-100 text-amber-900" :
                    statusLabel(offer) === "expired" ? "bg-stone-200 text-stone-700" : "bg-sky-100 text-sky-900"
              }`}>
                {statusLabel(offer)}
              </span>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => startEditing(offer)} className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-bold hover:bg-stone-50">Edit</button>
              <button type="button" disabled={busy} onClick={() => window.confirm(`Remove the offer “${offer.title}”?`) && void onDelete(offer.id)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50">Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
