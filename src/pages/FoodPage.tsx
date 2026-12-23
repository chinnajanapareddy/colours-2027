import { ArrowLeftIcon, HeartIcon, MagnifyingGlassIcon, MapPinIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { VegMark } from "@/components/ui";
import { useApp } from "@/lib/appContext";
import { Link, useLocation } from "@/lib/router";
import { addUserFavourite, getCategories, getOffers, getUserFavourites, removeUserFavourite } from "@/services/api/food";
import { getStallDetails, getStalls } from "@/services/api/stalls";
import type { CategoryRecord, MenuItemRecord, OfferRecord, StallRecord } from "@/services/api/types";
import { cn } from "@/utils/cn";

export function FoodPage() {
  const { query } = useLocation();
  const { bundle, user, showToast, addDraftItem } = useApp();

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [stalls, setStalls] = useState<StallRecord[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>(query.get("category") || "all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "nonveg" | "egg">("all");
  const [tab, setTab] = useState<"items" | "stalls">("items");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, stallRes, offerRes] = await Promise.all([
        getCategories("food"),
        getStalls({ mainCategory: "food" }),
        getOffers(),
      ]);
      setCategories(catRes.categories);
      setStalls(stallRes.stalls);
      setOffers(offerRes.offers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load food & stall directory.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const stallMap = useMemo(() => new Map(stalls.map((s) => [s.id, s])), [stalls]);
  const menuItems = bundle?.menuItems ?? [];

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const stall = stallMap.get(item.stallId);
      if (!stall) return false;
      if (dietFilter !== "all" && item.diet !== dietFilter) return false;
      if (selectedCategory !== "all" && !stall.categoryIds.includes(selectedCategory) && item.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return `${item.name} ${item.section} ${item.description} ${stall.name} ${stall.stallNumber}`.toLowerCase().includes(q);
    });
  }, [menuItems, stallMap, dietFilter, selectedCategory, search]);

  const filteredStalls = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stalls.filter((s) => {
      if (selectedCategory !== "all" && !s.categoryIds.includes(selectedCategory) && s.subcategoryId !== selectedCategory) return false;
      if (!q) return true;
      return `${s.name} ${s.vendor} ${s.stallNumber} ${s.tagline}`.toLowerCase().includes(q);
    });
  }, [stalls, selectedCategory, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
      <header className="border-b border-line pb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-fiesta">PostgreSQL Stall &amp; Menu Directory</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-6xl">Food &amp; Stalls</h1>
        <p className="mt-3 max-w-2xl text-mute">
          Verified dishes, prices, availability, and active offers synced in real time from the backend.
        </p>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search dishes or stalls</span>
          <MagnifyingGlassIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes, stalls, or stall numbers…"
            className="h-12 w-full rounded-[3px] border border-line bg-white pl-10 pr-4 text-sm outline-none focus:border-ink"
          />
        </label>

        <div className="flex rounded-[3px] border border-line p-1">
          {(["items", "stalls"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn("h-10 rounded-[2px] px-4 text-sm font-semibold capitalize", tab === t ? "bg-ink text-white" : "text-mute hover:text-ink")}
            >
              {t === "items" ? `Menu Items (${filteredItems.length})` : `Stalls (${filteredStalls.length})`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(["all", "veg", "nonveg", "egg"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDietFilter(d)}
            className={cn(
              "h-10 rounded-[3px] border px-3.5 text-sm font-semibold capitalize",
              dietFilter === d ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink",
            )}
          >
            {d === "all" ? "All diets" : d}
          </button>
        ))}

        <select
          aria-label="Filter by food category"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="h-10 rounded-[3px] border border-line bg-white px-3.5 text-sm font-medium outline-none focus:border-ink"
        >
          <option value="all">All {categories.length} categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {offers.length > 0 && (
        <section className="mt-8 border-b border-line pb-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold">Active Food Offers ({offers.length})</h2>
            <Link to="/offers" className="text-sm font-semibold text-art underline underline-offset-4">
              View all offers →
            </Link>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {offers.slice(0, 4).map((o) => (
              <Link key={o.id} to={`/stalls/${encodeURIComponent(o.stallId)}`} className="rounded-[4px] border border-line bg-mist/40 p-4 hover:border-ink">
                <span className="inline-block rounded-[3px] bg-food px-2 py-0.5 text-xs font-bold">{o.type}</span>
                <p className="mt-2 font-semibold">{o.title}</p>
                <p className="mt-1 text-sm font-bold">₹{o.offerPrice} <span className="font-normal text-mute line-through">₹{o.originalPrice}</span></p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8">
        {loading && <LoadingBlock label="Loading food categories, stalls, and menu items…" />}
        {error && <ErrorBlock message={error} onRetry={load} />}

        {!loading && !error && tab === "items" && (
          filteredItems.length === 0 ? (
            <EmptyBlock title="No menu items match" body="Try clearing your search or selecting another category or diet filter." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => {
                const stall = stallMap.get(item.stallId);
                return (
                  <article key={item.id} className="flex flex-col overflow-hidden rounded-[4px] border border-line bg-white">
                    <Link to={`/food/${encodeURIComponent(item.id)}`} className="relative aspect-[16/10] bg-mist">
                      <img src={item.image || stall?.image || "/img/biryani.jpg"} alt={item.name} loading="lazy" className="size-full object-cover" />
                      {!item.available && (
                        <span className="absolute left-3 top-3 rounded-[3px] bg-ink px-2.5 py-1 text-xs font-bold text-food">Sold out</span>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <VegMark veg={item.diet === "veg"} />
                          <span className="text-xs font-bold uppercase text-mute">{item.section}</span>
                        </div>
                        <span className="text-lg font-bold">₹{item.price}</span>
                      </div>
                      <Link to={`/food/${encodeURIComponent(item.id)}`} className="mt-2 text-lg font-semibold hover:underline">
                        {item.name}
                      </Link>
                      <p className="mt-1 line-clamp-2 text-sm text-mute">{item.description}</p>
                      {stall && (
                        <Link to={`/stalls/${encodeURIComponent(stall.id)}`} className="mt-3 text-xs font-semibold text-art hover:underline">
                          {stall.name} · Stall #{stall.stallNumber}
                        </Link>
                      )}
                      <div className="mt-auto flex flex-wrap gap-2 pt-4">
                        <Link to={`/food/${encodeURIComponent(item.id)}`} className="inline-flex h-11 flex-1 items-center justify-center rounded-[3px] border border-line px-3 text-sm font-semibold hover:border-ink">
                          Details
                        </Link>
                        <Link
                          to={`/map?location=${encodeURIComponent(item.stallId)}`}
                          aria-label={`Open ${stall?.name || item.name} on map`}
                          className="inline-flex h-11 items-center gap-1 rounded-[3px] border border-ink/25 px-3 text-sm font-semibold text-ink hover:border-ink"
                        >
                          <MapPinIcon size={15} weight="bold" /> Map
                        </Link>
                        <button
                          type="button"
                          disabled={!item.available}
                          onClick={() => {
                            if (!user) showToast("Added to local draft plan");
                            addDraftItem({
                              kind: "food",
                              title: item.name,
                              date: bundle?.festival?.startDate?.slice(0, 10) || "2027-01-07",
                              startTime: "13:00",
                              endTime: "13:30",
                              venue: stall?.name,
                              costPerPerson: item.price,
                              stallId: item.stallId,
                              mapLocationId: item.stallId,
                            });
                          }}
                          className="inline-flex h-11 items-center gap-1 rounded-[3px] bg-ink px-3.5 text-sm font-semibold text-white hover:bg-soot disabled:opacity-40"
                        >
                          <PlusIcon size={15} weight="bold" /> Plan
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        )}

        {!loading && !error && tab === "stalls" && (
          filteredStalls.length === 0 ? (
            <EmptyBlock title="No stalls match" body="Adjust your search or category filter." />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredStalls.map((stall) => (
                <Link key={stall.id} to={`/stalls/${encodeURIComponent(stall.id)}`} className="group overflow-hidden rounded-[4px] border border-line bg-white hover:border-ink">
                  <div className="relative aspect-[16/10] bg-mist">
                    <img src={stall.image} alt={stall.name} loading="lazy" className="size-full object-cover" />
                    <span className="absolute left-3 top-3 rounded-[3px] bg-ink px-2.5 py-1 text-xs font-bold text-white">Stall #{stall.stallNumber}</span>
                  </div>
                  <div className="p-5">
                    <h3 className="text-xl font-semibold group-hover:underline">{stall.name}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-mute">{stall.tagline || stall.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

export function FoodDetailsPage({ itemId }: { itemId: string }) {
  const { bundle, user, showToast, addDraftItem } = useApp();
  const item = bundle?.menuItems.find((m) => m.id === itemId);
  const stall = item ? bundle?.stalls.find((s) => s.id === item.stallId) : undefined;
  const [favId, setFavId] = useState<string | null>(null);
  const [favBusy, setFavBusy] = useState(false);

  useEffect(() => {
    if (!user || !item) return;
    getUserFavourites()
      .then((res) => {
        const hit = res.favourites.find((f) => f.menu_item_id === item.id);
        setFavId(hit?.id ?? null);
      })
      .catch(() => {});
  }, [user, item]);

  if (!bundle) return <div className="mx-auto max-w-4xl px-4 py-10"><LoadingBlock label="Loading food item…" rows={1} /></div>;
  if (!item) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <EmptyBlock title="Food item not found" body="This menu item is not in the festival database." action={<Link to="/food" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-4 text-sm font-semibold text-white">Back to Food</Link>} />
      </div>
    );
  }

  const toggleFav = async () => {
    if (!user) {
      showToast("Sign in to save favourites to your account");
      return;
    }
    setFavBusy(true);
    try {
      if (favId) {
        await removeUserFavourite(favId);
        setFavId(null);
        showToast("Removed from favourites");
      } else {
        const res = await addUserFavourite({ menuItemId: item.id });
        setFavId(res.favourite.id);
        showToast("Saved to favourites");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update favourite");
    } finally {
      setFavBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 md:px-8">
      <Link to="/food" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink">
        <ArrowLeftIcon size={16} weight="bold" /> All Food
      </Link>

      <div className="mt-6 overflow-hidden rounded-[4px] border border-line bg-white md:grid md:grid-cols-2">
        <img src={item.image || stall?.image || "/img/biryani.jpg"} alt={item.name} className="aspect-square size-full object-cover" />
        <div className="flex flex-col justify-between p-6 md:p-8">
          <div>
            <div className="flex items-center gap-2">
              <VegMark veg={item.diet === "veg"} />
              <span className="text-xs font-bold uppercase tracking-wider text-mute">{item.section}</span>
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{item.name}</h1>
            <p className="mt-2 text-2xl font-bold text-ink">₹{item.price}</p>
            <p className="mt-4 text-sm leading-relaxed text-mute">{item.description || "No description provided."}</p>
            <p className="mt-4 text-sm font-semibold">
              Availability: <span className={item.available ? "text-sport" : "text-music"}>{item.available ? "Available" : "Sold out"}</span>
            </p>
            {stall && (
              <Link to={`/stalls/${encodeURIComponent(stall.id)}`} className="mt-3 inline-block text-sm font-semibold text-art underline underline-offset-4">
                Sold by {stall.name} (Stall #{stall.stallNumber})
              </Link>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={`/map?location=${encodeURIComponent(item.stallId)}`}
              className="inline-flex h-12 items-center gap-2 rounded-[3px] border border-ink/25 px-4 font-semibold text-ink hover:border-ink"
            >
              <MapPinIcon size={18} weight="bold" /> Map
            </Link>
            <button
              type="button"
              disabled={!item.available}
              onClick={() => addDraftItem({
                kind: "food",
                title: item.name,
                date: bundle.festival.startDate?.slice(0, 10) || "2027-01-07",
                startTime: "13:00",
                endTime: "13:30",
                venue: stall?.name,
                costPerPerson: item.price,
                stallId: item.stallId,
                mapLocationId: item.stallId,
              })}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[3px] bg-ink px-5 font-semibold text-white hover:bg-soot disabled:opacity-40"
            >
              <PlusIcon size={16} weight="bold" /> Add to My Plan
            </button>
            <button
              type="button"
              disabled={favBusy}
              onClick={toggleFav}
              aria-pressed={!!favId}
              className={cn(
                "inline-flex h-12 items-center gap-2 rounded-[3px] border px-4 font-semibold",
                favId ? "border-dance bg-dance text-white" : "border-line text-ink hover:border-ink",
              )}
            >
              <HeartIcon size={18} weight={favId ? "fill" : "bold"} />
              {favId ? "Saved" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StallDetailsPage({ stallId }: { stallId: string }) {
  const { addDraftItem, bundle } = useApp();
  const [data, setData] = useState<{ stall: StallRecord; menu: MenuItemRecord[]; offers: OfferRecord[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getStallDetails(stallId);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stall details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [stallId]);

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-10 md:px-8"><LoadingBlock label="Loading stall from /api/stalls/:id…" /></div>;
  if (error) return <div className="mx-auto max-w-6xl px-4 py-10 md:px-8"><ErrorBlock message={error} onRetry={load} /></div>;
  if (!data) return null;

  const { stall, menu, offers } = data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <Link to="/food" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink">
        <ArrowLeftIcon size={16} weight="bold" /> Back to Food &amp; Stalls
      </Link>

      <section className="mt-6 overflow-hidden rounded-[4px] border border-line bg-white">
        <img src={stall.bannerUrl || stall.image} alt={stall.name} className="aspect-[16/6] w-full object-cover" />
        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-fiesta">
                Stall #{stall.stallNumber} · {stall.allocationStatus}
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-5xl">{stall.name}</h1>
              <p className="mt-2 text-mute">{stall.description || stall.tagline}</p>
            </div>
            <Link
              to={`/map?location=${encodeURIComponent(stall.id)}`}
              className="inline-flex h-12 items-center gap-2 rounded-[3px] border border-ink/25 px-5 font-semibold text-ink hover:border-ink"
            >
              <MapPinIcon size={18} weight="bold" /> View on Map
            </Link>
          </div>
        </div>
      </section>

      {offers.length > 0 && (
        <section className="mt-8">
          <h2 className="text-2xl font-semibold">Stall Offers</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {offers.map((o) => (
              <div key={o.id} className="rounded-[4px] border border-line bg-mist/40 p-5">
                <span className="inline-block rounded-[3px] bg-food px-2 py-0.5 text-xs font-bold">{o.type}</span>
                <h3 className="mt-2 text-lg font-semibold">{o.title}</h3>
                <p className="mt-1 text-sm text-mute">{o.description}</p>
                <p className="mt-3 text-lg font-bold">₹{o.offerPrice} <span className="text-sm font-normal text-mute line-through">₹{o.originalPrice}</span></p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">Menu ({menu.length})</h2>
        {menu.length === 0 ? (
          <div className="mt-4"><EmptyBlock title="No menu items yet" body="This stall has not published menu items in the database yet." /></div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {menu.map((item) => (
              <article key={item.id} className="flex gap-4 rounded-[4px] border border-line bg-white p-4">
                <img src={item.image || stall.image} alt={item.name} loading="lazy" className="size-24 shrink-0 rounded-[3px] object-cover" />
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase text-mute">
                        <VegMark veg={item.diet === "veg"} /> {item.section}
                      </span>
                      <span className="font-bold">₹{item.price}</span>
                    </div>
                    <Link to={`/food/${encodeURIComponent(item.id)}`} className="mt-1 block font-semibold hover:underline">{item.name}</Link>
                    <p className="mt-0.5 line-clamp-2 text-xs text-mute">{item.description}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className={cn("text-xs font-semibold", item.available ? "text-sport" : "text-music")}>
                      {item.available ? "Available" : "Sold out"}
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/map?location=${encodeURIComponent(stall.id)}`}
                        className="inline-flex h-10 items-center gap-1 rounded-[3px] border border-ink/25 px-3 text-xs font-semibold text-ink hover:border-ink"
                      >
                        <MapPinIcon size={14} weight="bold" /> Map
                      </Link>
                      <button
                        type="button"
                        disabled={!item.available}
                        onClick={() => addDraftItem({
                          kind: "food",
                          title: item.name,
                          date: bundle?.festival?.startDate?.slice(0, 10) || "2027-01-07",
                          startTime: "13:00",
                          endTime: "13:30",
                          venue: stall.name,
                          costPerPerson: item.price,
                          stallId: stall.id,
                          mapLocationId: stall.id,
                        })}
                        className="inline-flex h-10 items-center gap-1 rounded-[3px] bg-ink px-3.5 text-xs font-semibold text-white hover:bg-soot disabled:opacity-40"
                      >
                        <PlusIcon size={14} weight="bold" /> Add to Plan
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
