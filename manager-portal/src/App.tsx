import { useEffect, useState, type FormEvent } from "react";
import { managerApi, type ManagerProfile, type MenuItem, type Offer, type Stall } from "./lib/api";
import { supabase } from "./lib/supabase";

export function App() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ManagerProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadSession = async () => {
    setLoading(true);
    setAuthError(null);
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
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
      setAuthError(err instanceof Error ? err.message : "Failed to verify manager session.");
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSession();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void loadSession();
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-stone-100 p-6">
        <p className="rounded-2xl border-2 border-stone-900 bg-white px-5 py-3 font-bold">Loading Manager Portal…</p>
      </div>
    );
  }

  if (!profile) {
    return <LoginScreen error={authError} />;
  }

  return <ManagerDashboard profile={profile} onSignOut={() => supabase.auth.signOut()} />;
}

function LoginScreen({ error }: { error: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setLocalError(null);
    const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
    if (signInErr) setLocalError(signInErr.message);
    setSubmitting(false);
  };

  const errMsg = localError ?? error;

  return (
    <div className="grid min-h-screen place-items-center bg-stone-950 p-4 text-stone-100">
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

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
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

function ManagerDashboard({ profile, onSignOut }: { profile: ManagerProfile; onSignOut: () => void }) {
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [selectedStallId, setSelectedStallId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const refresh = async () => {
    const data = await managerApi.getAssignedStalls();
    setStalls(data.stalls);
    setMenuItems(data.menuItems);
    setOffers(data.offers);
    if (data.stalls.length > 0 && !data.stalls.some((s) => s.id === selectedStallId)) {
      setSelectedStallId(data.stalls[0].id);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const currentStall = stalls.find((s) => s.id === selectedStallId) ?? null;
  const stallMenu = menuItems.filter((m) => m.stall_id === selectedStallId);
  const stallOffers = offers.filter((o) => o.stall_id === selectedStallId);

  return (
    <div className="min-h-screen bg-stone-100 text-stone-950">
      <header className="border-b-2 border-stone-900 bg-stone-950 px-4 py-4 text-stone-100 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-lime-300">COLOURS 2027 · Manager Portal</p>
            <h1 className="text-xl font-black">
              {profile.full_name || profile.email} ({stalls.length}/10 assigned stalls)
            </h1>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-xl border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-bold hover:bg-stone-800"
          >
            Sign out
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl border-2 border-stone-900 bg-lime-300 px-4 py-2.5 text-sm font-extrabold shadow-lg">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        {stalls.length === 0 ? (
          <div className="rounded-3xl border-2 border-stone-900 bg-white p-8 text-center">
            <h2 className="text-xl font-black">No stalls assigned yet</h2>
            <p className="mt-1 text-sm text-stone-600">
              An Admin can assign up to 10 stalls to your account from the Admin Dashboard.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {stalls.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStallId(s.id)}
                  className={`rounded-2xl border-2 border-stone-900 px-4 py-2 text-sm font-extrabold transition ${
                    s.id === selectedStallId ? "bg-lime-300" : "bg-white hover:bg-stone-50"
                  }`}
                >
                  {s.name} {s.slot_id ? `(${s.slot_id})` : ""}
                </button>
              ))}
            </div>

            {currentStall && (
              <div className="grid gap-6 lg:grid-cols-2">
                <StallProfileCard
                  stall={currentStall}
                  busy={busy}
                  onSave={async (patch) => {
                    setBusy(true);
                    try {
                      await managerApi.updateStall(currentStall.id, patch);
                      await refresh();
                      notify("Stall profile updated & synced");
                    } finally {
                      setBusy(false);
                    }
                  }}
                />

                <OffersCard
                  offers={stallOffers}
                  busy={busy}
                  onCreate={async (offer) => {
                    setBusy(true);
                    try {
                      await managerApi.createOffer(currentStall.id, offer);
                      await refresh();
                      notify("Offer submitted for Admin approval");
                    } finally {
                      setBusy(false);
                    }
                  }}
                />

                <div className="lg:col-span-2">
                  <MenuCard
                    items={stallMenu}
                    busy={busy}
                    onAdd={async (item) => {
                      setBusy(true);
                      try {
                        await managerApi.createMenuItem(currentStall.id, item);
                        await refresh();
                        notify("Dish added & synced");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    onUpdateImage={async (item, image) => {
                      setBusy(true);
                      try {
                        await managerApi.updateMenuItem(item.id, { image });
                        await refresh();
                        notify("Dish image updated & synced");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    onToggleAvailable={async (item) => {
                      setBusy(true);
                      try {
                        await managerApi.updateMenuItem(item.id, { available: !item.available });
                        await refresh();
                        notify("Availability updated");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    onUpdatePrice={async (item, price) => {
                      setBusy(true);
                      try {
                        await managerApi.updateMenuItem(item.id, { price });
                        await refresh();
                        notify("Price updated & synced");
                      } finally {
                        setBusy(false);
                      }
                    }}
                    onDelete={async (id) => {
                      setBusy(true);
                      try {
                        await managerApi.deleteMenuItem(id);
                        await refresh();
                        notify("Dish removed");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </div>
              </div>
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
  }) => Promise<void>;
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
  onToggleAvailable,
  onUpdatePrice,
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
  }) => Promise<void>;
  onToggleAvailable: (item: MenuItem) => Promise<void>;
  onUpdatePrice: (item: MenuItem, price: number) => Promise<void>;
  onUpdateImage: (item: MenuItem, image: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("100");
  const [diet, setDiet] = useState<"veg" | "nonveg" | "egg">("veg");
  const [section, setSection] = useState("Mains");
  const [image, setImage] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (file: File | undefined, onDone: (url: string) => Promise<void> | void) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await managerApi.uploadImage(file);
      await onDone(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-3xl border-2 border-stone-900 bg-white p-5">
      <h2 className="text-lg font-black">Menu & Availability ({items.length} items)</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await onAdd({
            name: name.trim(),
            price: Number(price) || 0,
            diet,
            section,
            description: "",
            image: image.trim() || null,
            available: true,
            popular: false,
          });
          setName("");
          setImage("");
        }}
        className="mt-4 space-y-2"
      >
        <div className="grid gap-2 sm:grid-cols-[1.5fr_0.7fr_0.7fr_0.9fr_auto]">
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
            <option value="egg">Egg</option>
          </select>
          <input
            value={section}
            onChange={(e) => setSection(e.target.value)}
            placeholder="Section"
            className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
          />
          <button
            type="submit"
            disabled={busy || uploading}
            className="rounded-xl bg-lime-300 px-4 py-2 text-xs font-extrabold text-stone-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-lime-200 active:scale-95 disabled:opacity-60"
          >
            + Add Dish
          </button>
        </div>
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
              onChange={(e) => void handleFileUpload(e.target.files?.[0], (url) => setImage(url))}
            />
          </label>
          {image && <img src={image} alt="Preview" className="size-9 rounded-lg border border-stone-300 object-cover" />}
        </div>
      </form>

      <ul className="mt-4 divide-y divide-stone-200">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="flex items-center gap-3">
              {item.image ? (
                <img src={item.image} alt={item.name} className="size-11 shrink-0 rounded-xl border border-stone-300 object-cover" />
              ) : (
                <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-dashed border-stone-300 bg-stone-50 text-[10px] font-bold text-stone-400">
                  No img
                </div>
              )}
              <div>
                <span className="font-extrabold">{item.name}</span>{" "}
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-bold">{item.diet}</span>{" "}
                <span className="text-xs text-stone-500">· {item.section}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold">₹{item.price}</span>
              <label className="cursor-pointer rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-bold hover:bg-stone-50">
                Upload Img
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e.target.files?.[0], (url) => onUpdateImage(item, url))}
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const next = prompt(`Image URL for ${item.name}:`, item.image ?? "");
                  if (next !== null) void onUpdateImage(item, next.trim());
                }}
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-bold hover:bg-stone-50"
              >
                Img URL
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const next = prompt(`New price for ${item.name} (₹):`, String(item.price));
                  if (next !== null && !Number.isNaN(Number(next))) {
                    void onUpdatePrice(item, Number(next));
                  }
                }}
                className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-bold hover:bg-stone-50"
              >
                Edit ₹
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onToggleAvailable(item)}
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  item.available ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
                }`}
              >
                {item.available ? "Available" : "Sold out"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onDelete(item.id)}
                className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OffersCard({
  offers,
  busy,
  onCreate,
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
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [originalPrice, setOriginalPrice] = useState("200");
  const [offerPrice, setOfferPrice] = useState("150");

  return (
    <section className="rounded-3xl border-2 border-stone-900 bg-white p-5">
      <h2 className="text-lg font-black">Special Offers ({offers.length})</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim()) return;
          await onCreate({
            title: title.trim(),
            type: "Combo",
            description: "",
            originalPrice: Number(originalPrice) || 0,
            offerPrice: Number(offerPrice) || 0,
            validFrom: "2027-01-07",
            validTo: "2027-01-09",
          });
          setTitle("");
        }}
        className="mt-4 grid gap-2 sm:grid-cols-[1.5fr_0.7fr_0.7fr_auto]"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Offer title"
          required
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
        />
        <input
          type="number"
          min={0}
          value={originalPrice}
          onChange={(e) => setOriginalPrice(e.target.value)}
          placeholder="Original ₹"
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
        />
        <input
          type="number"
          min={0}
          value={offerPrice}
          onChange={(e) => setOfferPrice(e.target.value)}
          placeholder="Offer ₹"
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-stone-950 px-3 py-2 text-xs font-extrabold text-white"
        >
          Submit
        </button>
      </form>
      <ul className="mt-4 space-y-2 text-sm">
        {offers.map((o) => (
          <li key={o.id} className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2">
            <span className="font-bold">
              {o.title} (₹{o.offer_price})
            </span>
            <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-extrabold uppercase">
              {o.approval_status}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
