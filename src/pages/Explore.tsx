import { useMemo } from "react";
import {
  categories,
  categoryById,
  menuItems,
  menuForStall,
  minPrice,
  offersForStall,
  stallById,
  stallMatches,
  stallNumber,
  stalls,
  type MenuItem,
  type Stall,
} from "@/data";
import { setQuery, useLocation } from "@/lib/router";
import { useDataReady } from "@/lib/useDataReady";
import { DishCard, StallCard } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { Button, Chip, EmptyState, PageHeader, SampleNotice, StallCardSkeleton } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

const SORTS = [
  { id: "relevance", label: "Popular first" },
  { id: "number", label: "Stall number" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "name", label: "Name A–Z" },
] as const;
const BUDGETS = [50, 100, 150, 200];

export default function Explore() {
  const { query } = useLocation();
  const status = useDataReady();
  const q = query.get("q") ?? "";
  const cat = query.get("cat") ?? "all";
  const section = (query.get("section") ?? "confirmed") as "confirmed" | "all" | "food" | "games" | "pending";
  const diet = (query.get("diet") ?? "all") as "all" | "veg" | "nonveg" | "egg";
  const onlyOffers = query.get("offers") === "1";
  const onlyPopular = query.get("popular") === "1";
  const sort = (query.get("sort") ?? "relevance") as (typeof SORTS)[number]["id"];
  const view = query.get("view") === "dishes" ? "dishes" : "stalls";
  const budget = Number(query.get("budget")) || 0;

  const filteredStalls = useMemo(() => {
    let list: Stall[] = stalls.filter((s) => stallMatches(s, q));
    if (section === "confirmed") list = list.filter((s) => s.allocationStatus !== "pending_allocation" && s.status !== "pending");
    else if (section === "food") list = list.filter((s) => s.mainCategory === "food" && s.allocationStatus !== "pending_allocation");
    else if (section === "games") list = list.filter((s) => s.mainCategory === "games");
    else if (section === "pending") list = list.filter((s) => s.allocationStatus === "pending_allocation" || s.status === "pending");

    if (cat !== "all") {
      const catName = categoryById(cat)?.name?.split(" ")[0]?.toLowerCase() ?? "";
      list = list.filter(
        (s) =>
          s.subcategoryId === cat ||
          s.categoryIds.includes(cat) ||
          (catName ? `${s.name} ${s.tagline}`.toLowerCase().includes(catName) : false),
      );
    }
    if (diet !== "all") list = list.filter((s) => menuForStall(s.id).some((m) => m.diet === diet));
    if (onlyOffers) list = list.filter((s) => offersForStall(s.id).length > 0);
    if (onlyPopular) list = list.filter((s) => s.popular);
    if (budget) list = list.filter((s) => (minPrice(s.id) ?? Infinity) <= budget);
    const num = (s: Stall) => Number(stallNumber(s));
    const sorted = [...list];
    if (sort === "number") sorted.sort((a, b) => num(a) - num(b));
    else if (sort === "price-asc") sorted.sort((a, b) => (minPrice(a.id) ?? 0) - (minPrice(b.id) ?? 0));
    else if (sort === "price-desc") sorted.sort((a, b) => (minPrice(b.id) ?? 0) - (minPrice(a.id) ?? 0));
    else if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else sorted.sort((a, b) => Number(!!b.popular) - Number(!!a.popular) || num(a) - num(b));
    return sorted;
  }, [q, cat, section, diet, onlyOffers, onlyPopular, sort, budget]);

  const filteredDishes = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list: MenuItem[] = menuItems.filter((m) => {
      const st = stallById(m.stallId);
      if (!st) return false;
      if (cat !== "all" && !st.categoryIds.includes(cat)) return false;
      if (diet !== "all" && m.diet !== diet) return false;
      if (onlyPopular && !m.popular) return false;
      if (onlyOffers && offersForStall(st.id).length === 0) return false;
      if (budget && m.price > budget) return false;
      if (!words.length) return true;
      const hay = `${m.name} ${m.section} ${m.description} ${st.name} ${st.vendor} ${st.categoryIds.map((c) => categoryById(c)?.name).join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    list = [...list];
    if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "number") list.sort((a, b) => Number(stallNumber(stallById(a.stallId)!)) - Number(stallNumber(stallById(b.stallId)!)));
    else list.sort((a, b) => Number(!!b.popular) - Number(!!a.popular));
    return list;
  }, [q, cat, diet, onlyOffers, onlyPopular, sort, budget]);

  const activeFilters = [cat !== "all", diet !== "all", onlyOffers, onlyPopular, budget > 0, q !== ""].filter(Boolean).length;
  const reset = () => setQuery({ q: null, cat: null, diet: null, offers: null, popular: null, budget: null, sort: null });
  const count = view === "stalls" ? filteredStalls.length : filteredDishes.length;

  return (
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader
        eyebrow="Street food discovery"
        title={
          <>
            EXPLORE <span className="text-[#F5B82E]">STALLS &amp; DISHES</span>
          </>
        }
      >
        Search across {stalls.length}+ vibrant festival stalls, compare dishes and prices, and jump straight to the ground map.
      </PageHeader>

      <div className="sticky top-16 z-30 border-b border-[#241A16]/10 bg-[#FFF6DE]/95 backdrop-blur-md lg:top-[4.5rem]">
        <div className="wrap space-y-3 py-3.5">
          <div className="flex gap-2.5">
            <div className="relative flex-1">
              <label htmlFor="explore-q" className="sr-only">
                Search food stalls and dishes
              </label>
              <Icon name="search" size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#78665A]" />
              <input
                id="explore-q"
                type="search"
                value={q}
                onChange={(e) => setQuery({ q: e.target.value })}
                placeholder="Search stalls, pizza, biryani, momos…"
                className="min-h-11 w-full rounded-2xl border border-[#241A16]/12 bg-white pl-11 pr-4 text-sm font-medium text-[#241A16] placeholder:text-[#78665A]/70 focus:border-[#F28C28] focus:outline-none"
              />
            </div>
            <label className="relative hidden sm:block">
              <span className="sr-only">Sort</span>
              <select
                value={sort}
                onChange={(e) => setQuery({ sort: e.target.value === "relevance" ? null : e.target.value })}
                className="min-h-11 appearance-none rounded-2xl border border-[#241A16]/12 bg-white pl-4 pr-10 text-sm font-semibold text-[#241A16] focus:border-[#F28C28] focus:outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <Icon name="filter" size={15} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#78665A]" />
            </label>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 no-scrollbar sm:mx-0 sm:px-0" role="group" aria-label="Zone filter">
            <Chip active={section === "confirmed"} tone="tomato" onClick={() => setQuery({ section: null })}>
              Confirmed Stalls ({stalls.filter((s) => s.allocationStatus !== "pending_allocation").length})
            </Chip>
            <Chip active={section === "all"} tone="crimson" onClick={() => setQuery({ section: "all" })}>
              All {stalls.length} Slots
            </Chip>
            <Chip active={section === "food"} tone="orange" onClick={() => setQuery({ section: "food" })}>
              Food Stalls
            </Chip>
            <Chip active={section === "games"} tone="ink" onClick={() => setQuery({ section: "games" })}>
              Game Stalls
            </Chip>
            <Chip active={section === "pending"} tone="mustard" onClick={() => setQuery({ section: "pending" })}>
              Pending Allocation ({stalls.filter((s) => s.allocationStatus === "pending_allocation").length})
            </Chip>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 no-scrollbar sm:mx-0 sm:px-0" role="group" aria-label="Category filter">
            <Chip active={cat === "all"} tone="tomato" onClick={() => setQuery({ cat: null })}>
              All categories
            </Chip>
            {categories.filter((c) => c.isSelectable !== false).slice(0, 20).map((c) => (
              <Chip key={c.id} active={cat === c.id} tone="orange" onClick={() => setQuery({ cat: c.id })}>
                {c.short}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <section className="wrap py-6 sm:py-10">
        <div className="-mx-4 mb-5 flex items-center gap-2 overflow-x-auto px-4 pb-2 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          <div role="tablist" aria-label="View" className="flex shrink-0 rounded-full border border-[#241A16]/12 bg-white p-1">
            {(["stalls", "dishes"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setQuery({ view: v === "stalls" ? null : v })}
                className={cn(
                  "min-h-9 rounded-full px-4 text-xs font-bold uppercase tracking-wide transition-colors",
                  view === v ? "bg-[#9E2424] text-white" : "text-[#78665A] hover:text-[#241A16]",
                )}
              >
                {v}
              </button>
            ))}
          </div>

          <Chip active={diet === "veg"} tone="mustard" onClick={() => setQuery({ diet: diet === "veg" ? null : "veg" })}>
            <span className="size-2 rounded-full bg-[#2E7D32]" /> Veg
          </Chip>
          <Chip active={diet === "nonveg"} tone="tomato" onClick={() => setQuery({ diet: diet === "nonveg" ? null : "nonveg" })}>
            <span className="size-2 rounded-full bg-[#D94332]" /> Non-veg
          </Chip>
          <Chip active={diet === "egg"} tone="orange" onClick={() => setQuery({ diet: diet === "egg" ? null : "egg" })}>
            <span className="size-2 rounded-full bg-[#D97706]" /> Egg
          </Chip>
          <Chip active={onlyOffers} tone="orange" onClick={() => setQuery({ offers: onlyOffers ? null : "1" })}>
            <Icon name="tag" size={13} /> Special offers
          </Chip>
          <Chip active={onlyPopular} tone="mustard" onClick={() => setQuery({ popular: onlyPopular ? null : "1" })}>
            <Icon name="flame" size={13} /> Popular
          </Chip>

          <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Budget filter">
            <span className="ml-1 text-xs font-bold uppercase tracking-wider text-[#78665A]">Under</span>
            {BUDGETS.map((b) => (
              <Chip key={b} active={budget === b} tone="crimson" onClick={() => setQuery({ budget: budget === b ? null : String(b) })}>
                ₹{b}
              </Chip>
            ))}
          </div>
        </div>

        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#241A16]" aria-live="polite">
            {status === "loading" ? "Loading…" : `${count} ${view === "stalls" ? (count === 1 ? "stall" : "stalls") : count === 1 ? "dish" : "dishes"}`}
            {q && status === "ready" && <span className="font-normal text-[#78665A]"> for “{q}”</span>}
          </p>
          <label className="ml-auto sm:hidden">
            <span className="sr-only">Sort</span>
            <select
              value={sort}
              onChange={(e) => setQuery({ sort: e.target.value === "relevance" ? null : e.target.value })}
              className="min-h-9 rounded-xl border border-[#241A16]/12 bg-white px-3 text-xs font-bold text-[#241A16]"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {activeFilters > 0 && (
            <button type="button" onClick={reset} className="min-h-9 rounded-full px-3 text-xs font-bold text-[#D94332] underline underline-offset-4">
              Clear all ({activeFilters})
            </button>
          )}
        </div>

        {status === "loading" ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <StallCardSkeleton key={i} />
            ))}
          </div>
        ) : count === 0 ? (
          <EmptyState
            title="Nothing matches that"
            body="Try a different dish, loosen a filter, or browse everything on the ground."
            action={
              <Button tone="tomato" onClick={reset} icon="refresh">
                Reset filters
              </Button>
            }
          />
        ) : view === "stalls" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredStalls.map((s, i) => (
              <StallCard key={s.id} stall={s} delay={Math.min(i, 8) * 35} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDishes.map((m, i) => (
              <DishCard key={m.id} item={m} delay={Math.min(i, 8) * 35} />
            ))}
          </div>
        )}

        <SampleNotice className="mt-10" />
      </section>
    </div>
  );
}
