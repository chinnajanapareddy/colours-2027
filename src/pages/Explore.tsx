import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  categories,
  categoryById,
  menuItems,
  menuForStall,
  minPrice,
  offersForStall,
  stallById,
  stallDiets,
  stallMatches,
  stallNumber,
  stalls,
  type Diet,
  type MenuItem,
  type Stall,
} from "@/data";
import { setQuery, useLocation } from "@/lib/router";
import { useDataReady } from "@/lib/useDataReady";
import { DishCard, StallCard } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { Button, Chip, EmptyState, SampleNotice, StallCardSkeleton } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

const SORTS = [
  { id: "relevance", label: "Popular first" },
  { id: "number", label: "Stall number" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "name", label: "Name A–Z" },
] as const;

const SECTION_FILTERS = [
  { id: "confirmed", label: "Confirmed" },
  { id: "all", label: "All stalls" },
  { id: "food", label: "Food" },
  { id: "games", label: "Games" },
  { id: "pending", label: "Pending allocation" },
] as const;

const CATEGORY_FILTERS = [
  { id: "all", label: "All" },
  { id: "biryani", label: "Biryani" },
  { id: "snacks", label: "Snacks" },
  { id: "drinks", label: "Drinks" },
  { id: "desserts", label: "Desserts" },
  { id: "chinese", label: "Chinese" },
  { id: "street-food", label: "Street Food" },
  { id: "other", label: "Other" },
] as const;

const CATEGORY_MATCHERS = {
  biryani: /biryani/i,
  snacks: /chaat|pani puri|bajji|samosa|momo|roll|fries|pav bhaji/i,
  drinks: /drink|juice|coffee|tea|milk|sugarcane|beverage|ice crush/i,
  desserts: /dessert|ice cream|kulfi|chocolate|bakery|bobbatlu|putharekulu|jalebi|waffle|paan/i,
  chinese: /fried rice|manchurian|momos?|noodles?|korean|chinese/i,
  "street-food": /chaat|pani puri|bajji|samosa|pav bhaji|shawarma|rolls?|dosa|tiffin/i,
} as const;

type SectionFilter = (typeof SECTION_FILTERS)[number]["id"];
type CategoryFilter = (typeof CATEGORY_FILTERS)[number]["id"] | string;
type DietFilter = "all" | Diet | "both";
type SortId = (typeof SORTS)[number]["id"];

function isPending(stall: Stall) {
  return stall.allocationStatus === "pending_allocation" || stall.status === "pending";
}

function inSection(stall: Stall, section: SectionFilter) {
  if (section === "all") return true;
  if (section === "pending") return isPending(stall);
  if (section === "confirmed") return !isPending(stall);
  return stall.mainCategory === section && !isPending(stall);
}

function searchMatches(stall: Stall, value: string) {
  const search = value.trim();
  if (!search) return true;
  const numberTerms = search.toLowerCase().split(/\s+/).filter(Boolean);
  const numberText = `stall ${stallNumber(stall)}`.toLowerCase();
  return stallMatches(stall, search) || numberTerms.every((term) => numberText.includes(term));
}

function categoryText(stall: Stall, item?: MenuItem) {
  const menu = item ? [item] : menuForStall(stall.id);
  const categoryIds = [
    ...stall.categoryIds,
    ...(stall.subcategoryId ? [stall.subcategoryId] : []),
    ...menu.map((menuItem) => menuItem.categoryId).filter((id): id is string => !!id),
  ];
  const names = categoryIds.map((id) => categoryById(id)?.name).filter(Boolean);
  return [...names, ...menu.map((menuItem) => menuItem.name), ...menu.map((menuItem) => menuItem.section)]
    .join(" ")
    .toLowerCase();
}

function matchesCategory(stall: Stall, selected: CategoryFilter, item?: MenuItem) {
  if (selected === "all") return true;

  const text = categoryText(stall, item);
  if (selected === "other") {
    const hasCategory = stall.categoryIds.length > 0 || !!stall.subcategoryId || !!item?.categoryId;
    return hasCategory && !Object.values(CATEGORY_MATCHERS).some((matcher) => matcher.test(text));
  }
  if (selected in CATEGORY_MATCHERS) {
    return CATEGORY_MATCHERS[selected as keyof typeof CATEGORY_MATCHERS].test(text);
  }

  const exactCategory = categoryById(selected);
  if (exactCategory) {
    return stall.categoryIds.includes(selected) || stall.subcategoryId === selected || item?.categoryId === selected;
  }
  return false;
}

function matchesDiet(stall: Stall, diet: DietFilter) {
  if (diet === "all") return true;
  const availableDiets = stallDiets(stall.id);
  if (diet === "both") return availableDiets.includes("veg") && availableDiets.includes("nonveg");
  return availableDiets.includes(diet);
}

function withinPrice(price: number, min: number, max: number) {
  return price >= min && (max >= 500 || price <= max);
}

export default function Explore() {
  const { query } = useLocation();
  const status = useDataReady();
  const q = query.get("q") ?? "";
  const rawSection = query.get("section") ?? "confirmed";
  const section: SectionFilter = SECTION_FILTERS.some((filter) => filter.id === rawSection)
    ? (rawSection as SectionFilter)
    : "confirmed";
  const cat = query.get("cat") ?? "all";
  const rawDiet = query.get("diet") ?? "all";
  const diet: DietFilter = ["veg", "nonveg", "egg", "both"].includes(rawDiet) ? (rawDiet as DietFilter) : "all";
  const onlyOffers = query.get("offers") === "1";
  const onlyPopular = query.get("popular") === "1";
  const rawSort = query.get("sort") ?? "relevance";
  const sort: SortId = SORTS.some((option) => option.id === rawSort) ? (rawSort as SortId) : "relevance";
  const view = query.get("view") === "dishes" ? "dishes" : "stalls";
  const parsedMax = Number(query.get("budget"));
  const priceMax = Number.isFinite(parsedMax) && parsedMax > 0 ? Math.min(500, parsedMax) : 500;
  const parsedMin = Number(query.get("priceMin"));
  const priceMin = Number.isFinite(parsedMin) && parsedMin > 0 ? Math.min(500, parsedMin) : 0;
  const filterCount = [
    section !== "confirmed",
    cat !== "all",
    diet !== "all",
    onlyOffers,
    onlyPopular,
    priceMin > 0,
    priceMax < 500,
  ].filter(Boolean).length;
  const hasClearableState = filterCount > 0 || q !== "";
  const hasNamedPreset = CATEGORY_FILTERS.some((filter) => filter.id === cat);

  const [filterOpen, setFilterOpen] = useState(false);
  const [draftSection, setDraftSection] = useState<SectionFilter>(section);
  const [draftCategory, setDraftCategory] = useState<CategoryFilter>(cat);
  const [draftDiet, setDraftDiet] = useState<DietFilter>(diet);
  const [draftMin, setDraftMin] = useState(priceMin);
  const [draftMax, setDraftMax] = useState(priceMax);
  const [desktopFilters, setDesktopFilters] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 640px)");
    const update = () => setDesktopFilters(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!filterOpen) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFilterOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterOpen]);

  const openFilters = () => {
    setDraftSection(section);
    setDraftCategory(cat);
    setDraftDiet(diet);
    setDraftMin(priceMin);
    setDraftMax(priceMax);
    setFilterOpen(true);
  };

  const clearFilters = () => {
    setQuery({
      q: null,
      section: null,
      cat: null,
      diet: null,
      offers: null,
      popular: null,
      budget: null,
      priceMin: null,
      sort: null,
    });
    setDraftSection("confirmed");
    setDraftCategory("all");
    setDraftDiet("all");
    setDraftMin(0);
    setDraftMax(500);
  };

  const applyFilters = () => {
    setQuery({
      section: draftSection === "confirmed" ? null : draftSection,
      cat: draftCategory === "all" ? null : draftCategory,
      diet: draftDiet === "all" ? null : draftDiet,
      priceMin: draftMin > 0 ? String(draftMin) : null,
      budget: draftMax < 500 ? String(draftMax) : null,
    });
    setFilterOpen(false);
  };

  const filteredStalls = useMemo(() => {
    let list: Stall[] = stalls.filter((stall) => searchMatches(stall, q) && inSection(stall, section));
    if (cat !== "all") list = list.filter((stall) => matchesCategory(stall, cat));
    if (diet !== "all") list = list.filter((stall) => matchesDiet(stall, diet));
    if (onlyOffers) list = list.filter((stall) => offersForStall(stall.id).length > 0);
    if (onlyPopular) list = list.filter((stall) => stall.popular);
    if (priceMin > 0 || priceMax < 500) {
      list = list.filter((stall) => {
        const startingPrice = minPrice(stall.id);
        return startingPrice !== null && withinPrice(startingPrice, priceMin, priceMax);
      });
    }

    const number = (stall: Stall) => Number(stallNumber(stall));
    const sorted = [...list];
    if (sort === "number") sorted.sort((a, b) => number(a) - number(b));
    else if (sort === "price-asc") sorted.sort((a, b) => (minPrice(a.id) ?? Infinity) - (minPrice(b.id) ?? Infinity));
    else if (sort === "price-desc") sorted.sort((a, b) => (minPrice(b.id) ?? 0) - (minPrice(a.id) ?? 0));
    else if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else sorted.sort((a, b) => Number(!!b.popular) - Number(!!a.popular) || number(a) - number(b));
    return sorted;
  }, [q, section, cat, diet, onlyOffers, onlyPopular, priceMin, priceMax, sort]);

  const filteredDishes = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = menuItems.filter((item) => {
      const stall = stallById(item.stallId);
      if (!stall || !inSection(stall, section)) return false;
      if (!matchesCategory(stall, cat, item)) return false;
      if (diet === "both" || (diet !== "all" && item.diet !== diet)) return false;
      if (onlyPopular && !item.popular) return false;
      if (onlyOffers && offersForStall(stall.id).length === 0) return false;
      if (!withinPrice(item.price, priceMin, priceMax)) return false;
      if (!words.length) return true;
      const haystack = [
        item.name,
        item.section,
        item.description,
        stall.name,
        stall.vendor,
        `stall ${stallNumber(stall)}`,
        categoryText(stall, item),
      ].join(" ").toLowerCase();
      return words.every((word) => haystack.includes(word));
    });

    list = [...list];
    if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "number") list.sort((a, b) => Number(stallNumber(stallById(a.stallId)!)) - Number(stallNumber(stallById(b.stallId)!)));
    else list.sort((a, b) => Number(!!b.popular) - Number(!!a.popular));
    return list;
  }, [q, section, cat, diet, onlyOffers, onlyPopular, priceMin, priceMax, sort]);

  const count = view === "stalls" ? filteredStalls.length : filteredDishes.length;
  const confirmedCount = stalls.filter((stall) => !isPending(stall)).length;
  const foodCount = stalls.filter((stall) => stall.mainCategory === "food" && !isPending(stall)).length;
  const gameCount = stalls.filter((stall) => stall.mainCategory === "games" && !isPending(stall)).length;
  const heroImage = categories.find((category) => category.id === "food-01-biryani")?.image ?? stalls[0]?.image;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-nav text-[var(--text)] lg:pb-10">
      <section className="relative isolate overflow-hidden border-b border-[var(--border)] bg-[var(--surface)]">
        {heroImage && (
          <img
            src={heroImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-y-0 right-0 -z-10 h-full w-[62%] object-cover opacity-35 [mask-image:linear-gradient(to_right,transparent,black_70%)] sm:w-[48%]"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--surface)] via-[var(--surface)]/95 to-transparent" aria-hidden="true" />
        <div className="wrap py-5 sm:py-8">
          <p className="eyebrow text-[var(--primary)]">COLOURS ’27 · FOOD &amp; FETE</p>
          <h1 className="mt-1 max-w-2xl font-serif text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Explore Stalls <span className="text-[var(--primary)]">&amp; Dishes</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-muted)] sm:mt-3 sm:text-base">
            Find your festival favourites across {stalls.length} stalls.
          </p>
        </div>
      </section>

      <div className="sticky top-[calc(4.1rem+env(safe-area-inset-top))] z-30 border-b border-[var(--border)] bg-[var(--glass-bg-strong)] backdrop-blur-xl lg:top-[calc(4.75rem+env(safe-area-inset-top))]">
        <div className="wrap space-y-3 py-3">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="explore-q" className="sr-only">Search stalls, dishes and stall numbers</label>
              <Icon name="search" size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="explore-q"
                type="search"
                value={q}
                onChange={(event) => setQuery({ q: event.target.value || null })}
                placeholder="Search stalls, dishes, stall number…"
                className="min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] pl-11 pr-4 text-sm font-medium text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={openFilters}
              aria-haspopup="dialog"
              aria-label={filterCount ? `Open filters, ${filterCount} active` : "Open filters"}
              className="relative grid size-11 shrink-0 place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] transition hover:border-[var(--primary)]"
            >
              <Icon name="filter" size={18} />
              {filterCount > 0 && <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-[var(--primary)] text-[10px] font-bold text-white">{filterCount}</span>}
            </button>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 no-scrollbar sm:mx-0 sm:px-0" role="group" aria-label="Stall status filter">
            <Chip active={section === "confirmed"} tone="tomato" onClick={() => setQuery({ section: null })}>
              Confirmed Stalls ({confirmedCount})
            </Chip>
            <Chip active={section === "all"} tone="crimson" onClick={() => setQuery({ section: "all" })}>
              All {stalls.length}
            </Chip>
            <Chip active={section === "food"} tone="orange" onClick={() => setQuery({ section: "food" })}>
              Food ({foodCount})
            </Chip>
            <Chip active={section === "games"} tone="mustard" onClick={() => setQuery({ section: "games" })}>
              Games ({gameCount})
            </Chip>
          </div>
        </div>
      </div>

      <section className="wrap py-5 sm:py-8">
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {!hasNamedPreset && categoryById(cat) && (
            <Chip active tone="orange" onClick={() => setQuery({ cat: null })}>
              {categoryById(cat)?.short} ×
            </Chip>
          )}
          {CATEGORY_FILTERS.map((filter) => (
            <Chip
              key={filter.id}
              active={cat === filter.id || (filter.id === "all" && cat === "all")}
              tone="orange"
              onClick={() => setQuery({ cat: filter.id === "all" ? null : filter.id })}
            >
              {filter.label}
            </Chip>
          ))}
        </div>

        <div className="-mx-4 mb-5 flex items-center gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <div role="tablist" aria-label="Browse stalls or dishes" className="flex shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1">
            {(["stalls", "dishes"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                onClick={() => setQuery({ view: value === "stalls" ? null : value })}
                className={cn(
                  "min-h-9 rounded-full px-4 text-xs font-bold uppercase tracking-wide transition-colors",
                  view === value ? "bg-[var(--primary)] text-white" : "text-[var(--text-muted)] hover:text-[var(--text)]",
                )}
              >
                {value}
              </button>
            ))}
          </div>

          <Chip active={diet === "veg"} tone="mustard" onClick={() => setQuery({ diet: diet === "veg" ? null : "veg" })}>
            <span className="size-2 rounded-full bg-[#2E7D32]" /> Veg
          </Chip>
          <Chip active={diet === "nonveg"} tone="tomato" onClick={() => setQuery({ diet: diet === "nonveg" ? null : "nonveg" })}>
            <span className="size-2 rounded-full bg-[var(--primary)]" /> Non-Veg
          </Chip>
          <Chip active={diet === "egg"} tone="orange" onClick={() => setQuery({ diet: diet === "egg" ? null : "egg" })}>
            <span className="size-2 rounded-full bg-[#D97706]" /> Egg
          </Chip>
          {view === "stalls" && (
            <Chip active={diet === "both"} tone="crimson" onClick={() => setQuery({ diet: diet === "both" ? null : "both" })}>
              Veg &amp; Non-Veg
            </Chip>
          )}
          <Chip active={onlyOffers} tone="orange" onClick={() => setQuery({ offers: onlyOffers ? null : "1" })}>
            <Icon name="tag" size={13} /> Offers
          </Chip>
          <Chip active={onlyPopular} tone="mustard" onClick={() => setQuery({ popular: onlyPopular ? null : "1" })}>
            <Icon name="flame" size={13} /> Popular
          </Chip>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-[var(--text)]" aria-live="polite">
            {status === "loading" ? "Loading…" : `${count} ${view === "stalls" ? (count === 1 ? "stall" : "stalls") : count === 1 ? "dish" : "dishes"}`}
            {q && status === "ready" && <span className="font-normal text-[var(--text-muted)]"> for “{q}”</span>}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <label>
              <span className="sr-only">Sort results</span>
              <select
                value={sort}
                onChange={(event) => setQuery({ sort: event.target.value === "relevance" ? null : event.target.value })}
                className="min-h-9 max-w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)]"
              >
                {SORTS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
            {hasClearableState && (
              <button type="button" onClick={clearFilters} className="min-h-9 rounded-full px-2 text-xs font-bold text-[var(--primary)] underline underline-offset-4">
                Clear filters{filterCount > 0 ? ` (${filterCount})` : ""}
              </button>
            )}
          </div>
        </div>

        {status === "loading" ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => <StallCardSkeleton key={index} />)}
          </div>
        ) : count === 0 ? (
          <EmptyState
            title="Nothing matches that"
            body="Try another search or loosen a filter to explore more of the festival."
            action={<Button tone="tomato" onClick={clearFilters} icon="refresh">Clear filters</Button>}
          />
        ) : view === "stalls" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredStalls.map((stall, index) => <StallCard key={stall.id} stall={stall} delay={Math.min(index, 8) * 35} />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDishes.map((item, index) => <DishCard key={item.id} item={item} delay={Math.min(index, 8) * 35} />)}
          </div>
        )}

        <SampleNotice className="mt-8" />
      </section>

      <AnimatePresence>
        {filterOpen && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-[#211610]/55 p-3 backdrop-blur-sm sm:items-stretch sm:justify-end sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.currentTarget === event.target) setFilterOpen(false);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="explore-filter-title"
              initial={desktopFilters ? { x: "100%", opacity: 0 } : { y: "100%", opacity: 0 }}
              animate={desktopFilters ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
              exit={desktopFilters ? { x: "100%", opacity: 0 } : { y: "100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 330, damping: 34 }}
              className="mb-[calc(5.15rem+env(safe-area-inset-bottom))] flex max-h-[calc(100dvh-8rem-env(safe-area-inset-top))] w-full max-w-xl flex-col overflow-hidden rounded-t-[1.75rem] border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:mb-0 sm:h-[calc(100dvh-2rem)] sm:max-h-none sm:max-w-md sm:rounded-[1.75rem]"
            >
              <header className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
                <div>
                  <p className="eyebrow text-[var(--primary)]">FIND YOUR FESTIVAL FAVOURITE</p>
                  <h2 id="explore-filter-title" className="mt-1 font-serif text-2xl font-bold">Filters</h2>
                </div>
                <button
                  ref={closeButton}
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterOpen(false)}
                  className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2)]"
                >
                  <Icon name="close" size={17} />
                </button>
              </header>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
                <fieldset>
                  <legend className="mb-2 text-sm font-bold">Stall status</legend>
                  <div className="flex flex-wrap gap-2">
                    {SECTION_FILTERS.map((option) => (
                      <Chip key={option.id} active={draftSection === option.id} onClick={() => setDraftSection(option.id)}>
                        {option.label}
                      </Chip>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="mb-2 text-sm font-bold">Food categories</legend>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_FILTERS.map((option) => (
                      <Chip key={option.id} active={draftCategory === option.id} onClick={() => setDraftCategory(option.id)}>
                        {option.label}
                      </Chip>
                    ))}
                  </div>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--primary)]">Browse official categories</summary>
                    <div className="mt-3 flex max-h-36 flex-wrap gap-2 overflow-y-auto">
                      {categories.filter((category) => category.isSelectable !== false && (
                        draftSection === "games" ? category.section === "games" : category.section !== "games"
                      )).map((category) => (
                        <Chip key={category.id} active={draftCategory === category.id} onClick={() => setDraftCategory(category.id)}>
                          {category.short}
                        </Chip>
                      ))}
                    </div>
                  </details>
                </fieldset>

                <fieldset>
                  <legend className="mb-2 text-sm font-bold">Food preferences</legend>
                  <div className="flex flex-wrap gap-2">
                    {(["all", "veg", "nonveg", "egg", ...(view === "stalls" ? ["both" as const] : [])] as DietFilter[]).map((option) => (
                      <Chip key={option} active={draftDiet === option} onClick={() => setDraftDiet(option)}>
                        {option === "all" ? "Any" : option === "both" ? "Veg & Non-Veg" : option === "nonveg" ? "Non-Veg" : option === "egg" ? "Egg" : "Veg"}
                      </Chip>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="mb-2 text-sm font-bold">Price range</legend>
                  <div className="grid gap-3 rounded-2xl bg-[var(--bg)] p-4 sm:grid-cols-2">
                    <label className="space-y-2 text-xs font-semibold">
                      <span className="flex justify-between"><span>From</span><span className="text-[var(--primary)]">₹{draftMin}</span></span>
                      <input
                        type="range"
                        min="0"
                        max="500"
                        step="25"
                        value={draftMin}
                        aria-label="Minimum price"
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          setDraftMin(next);
                          if (next > draftMax) setDraftMax(next);
                        }}
                        className="w-full accent-[var(--primary)]"
                      />
                    </label>
                    <label className="space-y-2 text-xs font-semibold">
                      <span className="flex justify-between"><span>To</span><span className="text-[var(--primary)]">{draftMax >= 500 ? "₹500+" : `₹${draftMax}`}</span></span>
                      <input
                        type="range"
                        min="0"
                        max="500"
                        step="25"
                        value={draftMax}
                        aria-label="Maximum price"
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          setDraftMax(next);
                          if (next < draftMin) setDraftMin(next);
                        }}
                        className="w-full accent-[var(--primary)]"
                      />
                    </label>
                  </div>
                </fieldset>
              </div>

              <footer className="flex gap-3 border-t border-[var(--border)] px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-5">
                <Button tone="cream" shadow="none" onClick={clearFilters} className="flex-1">Clear All</Button>
                <Button tone="burgundy" onClick={applyFilters} className="flex-1">Apply Filters</Button>
              </footer>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
