import { useEffect, useMemo, useRef, useState } from "react";
import {
  CATEGORY_COLOURS,
  categories,
  categoryById,
  menuForStall,
  minPrice,
  offersForStall,
  rupee,
  slotForStall,
  stallById,
  stallMatches,
  stallNumber,
  stalls,
  type Stall,
} from "@/data";
import { setQuery, useLocation } from "@/lib/router";
import { routeToSlot } from "@/lib/routing";
import { GroundMap, type GroundMapHandle } from "@/components/map/GroundMap";
import { GeoMap, geoMapConfigured, type GeoFacility, type GeoPoint } from "@/components/map/GeoMap";
import { addDishToPlan } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { Button, Chip, DataTag, EmptyState } from "@/components/ui/primitives";
import { usePWA } from "@/lib/pwa";
import { cn } from "@/utils/cn";

export default function MapPage() {
  const { query } = useLocation();
  const mapRef = useRef<GroundMapHandle>(null);
  const mapBox = useRef<HTMLDivElement>(null);
  const q = query.get("q") ?? "";
  const cat = query.get("cat") ?? "all";
  const diet = query.get("diet") ?? "all";
  const selectedId = query.get("stall");
  const selected = selectedId ? stallById(selectedId) ?? null : null;
  const { online } = usePWA();
  const [showRoute, setShowRoute] = useState(true);
  const [geoMode, setGeoMode] = useState(false);
  const [geoData, setGeoData] = useState<{
    center: { lat: number; lng: number; zoom?: number };
    points: GeoPoint[];
    facilities: GeoFacility[];
  } | null>(null);

  useEffect(() => {
    const base = (import.meta.env.VITE_COLOURS_AI_URL ?? "").replace(/\/+$/, "");
    if (!base || !geoMapConfigured) return;
    let alive = true;
    fetch(`${base}/api/map`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data?.slots) return;
        const pts: GeoPoint[] = [];
        for (const sl of data.slots) {
          if (sl.stall_id && sl.lat != null && sl.lng != null) {
            const st = stallById(sl.stall_id);
            if (st) pts.push({ stall: st, slotNumber: sl.number, lat: sl.lat, lng: sl.lng });
          }
        }
        if (pts.length > 0) {
          const facs: GeoFacility[] = (data.facilities ?? [])
            .filter((f: any) => f.lat != null && f.lng != null)
            .map((f: any) => ({ id: f.id, name: f.name, type: f.type, lat: f.lat, lng: f.lng }));
          setGeoData({ center: { lat: pts[0].lat, lng: pts[0].lng, zoom: 17 }, points: pts, facilities: facs });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const filterActive = q !== "" || cat !== "all" || diet !== "all";
  const matching = useMemo(
    () =>
      stalls.filter(
        (s) =>
          stallMatches(s, q) &&
          (cat === "all" || s.categoryIds.includes(cat)) &&
          (diet === "all" || menuForStall(s.id).some((m) => m.diet === diet)),
      ),
    [q, cat, diet],
  );
  const matchIds = useMemo(() => (filterActive ? new Set(matching.map((s) => s.id)) : null), [filterActive, matching]);

  const slot = selected ? slotForStall(selected.id) : undefined;
  const route = useMemo(() => (slot ? routeToSlot(slot) : null), [slot]);

  useEffect(() => {
    if (slot) {
      const small = window.matchMedia("(max-width: 640px)").matches;
      mapRef.current?.focusSlot(slot, small ? 2.1 : 1.7);
    }
  }, [slot]);

  useEffect(() => {
    if (!selected && filterActive && matching.length === 1) {
      const sl = slotForStall(matching[0].id);
      if (sl) mapRef.current?.focusSlot(sl, 1.8);
    }
  }, [matching, filterActive, selected]);

  const select = (id: string | null) => {
    setQuery({ stall: id });
    if (id) setShowRoute(true);
  };

  return (
    <div className="grid grid-cols-1 bg-[#FFF6DE] text-[#241A16] lg:h-[calc(100dvh-4.5rem)] lg:grid-cols-[26rem_1fr] lg:grid-rows-[auto_1fr]">
      {/* Crimson filter header */}
      <div className="border-b border-[#241A16]/10 bg-[#9E2424] px-4 pb-3 pt-4 text-white sm:px-6 lg:col-start-1 lg:row-start-1 lg:border-r">
        <p className="eyebrow hidden text-[#F5B82E] sm:block">Festival Navigation</p>
        <h1 className="display-bold sr-only mt-1 text-white sm:not-sr-only sm:text-3xl">Ground Map</h1>
        <div className="relative sm:mt-3">
          <label htmlFor="map-q" className="sr-only">
            Search food, stall name, stall number or vendor
          </label>
          <Icon name="search" size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#78665A]" />
          <input
            id="map-q"
            type="search"
            value={q}
            onChange={(e) => setQuery({ q: e.target.value })}
            placeholder="Search stall, food or number…"
            className="min-h-11 w-full rounded-2xl bg-white pl-11 pr-4 text-sm font-medium text-[#241A16] placeholder:text-[#78665A]/70 focus:outline-none focus:ring-2 focus:ring-[#F5B82E]"
          />
        </div>
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:-mx-6 sm:px-6" role="group" aria-label="Stall filters">
          <Chip active={cat === "all" && diet === "all"} tone="mustard" onClick={() => setQuery({ cat: null, diet: null })}>
            All
          </Chip>
          <Chip active={diet === "veg"} tone="mustard" onClick={() => setQuery({ diet: diet === "veg" ? null : "veg" })}>
            <span className="size-2 rounded-full bg-[#2E7D32]" /> Veg
          </Chip>
          <Chip active={diet === "nonveg"} tone="tomato" onClick={() => setQuery({ diet: diet === "nonveg" ? null : "nonveg" })}>
            <span className="size-2 rounded-full bg-[#D94332]" /> Non-veg
          </Chip>
          {categories.map((c) => (
            <Chip key={c.id} active={cat === c.id} tone="orange" onClick={() => setQuery({ cat: cat === c.id ? null : c.id })}>
              {c.short}
            </Chip>
          ))}
        </div>
      </div>

      {/* Warm Cream Interactive Map */}
      <div ref={mapBox} className="relative border-b border-[#241A16]/10 sm:h-[62dvh] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-auto lg:border-b-0">
        {!online && (
          <div className="absolute right-3 top-3 z-20 flex items-center gap-2 rounded-full border border-[#D94332]/25 bg-[#641919]/95 px-3.5 py-1.5 text-xs font-semibold text-[#FFF6DE] shadow-md backdrop-blur">
            <Icon name="alert" size={14} className="text-[#F5B82E]" />
            <span>Offline · cached ground map active (live map updates require internet)</span>
          </div>
        )}
        {geoData && (
          <div className="absolute left-3 top-3 z-20 flex gap-1 rounded-full border border-[#241A16]/12 bg-white/95 p-1 shadow-md backdrop-blur">
            <button
              type="button"
              onClick={() => setGeoMode(false)}
              className={cn("rounded-full px-3 py-1 text-xs font-bold", !geoMode ? "bg-[#D94332] text-white" : "text-[#78665A]")}
            >
              Ground layout
            </button>
            <button
              type="button"
              onClick={() => setGeoMode(true)}
              className={cn("rounded-full px-3 py-1 text-xs font-bold", geoMode ? "bg-[#D94332] text-white" : "text-[#78665A]")}
            >
              Live Geo Map
            </button>
          </div>
        )}
        {geoMode && geoData ? (
          <GeoMap
            className="h-[42dvh] min-h-[18rem] w-full sm:h-full"
            center={geoData.center}
            points={geoData.points}
            facilities={geoData.facilities}
            selectedStallId={selected?.id ?? null}
            matchIds={matchIds}
            onSelectStall={select}
          />
        ) : (
          <GroundMap
            ref={mapRef}
            className="h-[42dvh] min-h-[18rem] w-full sm:h-full"
            selectedStallId={selected?.id ?? null}
            matchIds={matchIds}
            route={showRoute && route ? route.points : null}
            onSelectStall={select}
          />
        )}
        {selected && (
          <StallPanel
            stall={selected}
            showRoute={showRoute}
            onToggleRoute={() => setShowRoute((v) => !v)}
            onClose={() => select(null)}
          />
        )}
        {filterActive && matching.length === 0 && (
          <div className="absolute inset-x-4 top-4 rounded-2xl border border-[#241A16]/12 bg-white/95 p-3 text-center text-sm font-bold text-[#241A16] shadow-md backdrop-blur">
            No stalls match these filters.
          </div>
        )}
      </div>

      {/* Left sidebar list & route */}
      <div className="bg-[#FFF6DE] pb-nav lg:col-start-1 lg:row-start-2 lg:overflow-y-auto lg:border-r lg:border-[#241A16]/10 lg:pb-6">
        <div className="space-y-5 px-4 py-5 sm:px-6">
          <RouteCard stall={selected} route={route?.steps ?? null} showRoute={showRoute} />
          <Legend />
          <section aria-labelledby="map-list-h">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="map-list-h" className="font-display text-xl uppercase text-[#241A16]">
                {filterActive ? `${matching.length} matching` : "All stalls on the ground"}
              </h2>
              {filterActive && (
                <button type="button" className="min-h-9 text-xs font-bold text-[#D94332] underline underline-offset-4" onClick={() => setQuery({ q: null, cat: null, diet: null })}>
                  Clear
                </button>
              )}
            </div>
            {matching.length === 0 ? (
              <EmptyState title="No stalls found" body="Try a different dish or clear the filters." action={<Button tone="tomato" size="sm" onClick={() => setQuery({ q: null, cat: null, diet: null })}>Clear filters</Button>} />
            ) : (
              <ul className="space-y-2">
                {matching.map((s) => {
                  const active = selected?.id === s.id;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          select(active ? null : s.id);
                          if (!active && window.innerWidth < 1024) mapBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                        }}
                        className={cn(
                          "tap flex min-h-14 w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors",
                          active
                            ? "border-[#D94332] bg-[#9E2424] text-white shadow-md"
                            : "border-[#241A16]/10 bg-white text-[#241A16] hover:border-[#F28C28]",
                        )}
                      >
                        <span
                          className="grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold"
                          style={{
                            background: active ? "#F5B82E" : CATEGORY_COLOURS[s.categoryIds[0]]?.hex ?? "#F28C28",
                            color: active ? "#241A16" : CATEGORY_COLOURS[s.categoryIds[0]]?.fg.includes("text-white") ? "#ffffff" : "#241A16",
                          }}
                        >
                          {stallNumber(s)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold">{s.name}</span>
                          <span className={cn("block truncate text-xs", active ? "text-[#FFF6DE]/80" : "text-[#78665A]")}>{s.tagline}</span>
                        </span>
                        <Icon name="pin" size={16} className={active ? "text-[#F5B82E]" : "text-[#78665A]/50"} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function StallPanel({ stall, showRoute, onToggleRoute, onClose }: { stall: Stall; showRoute: boolean; onToggleRoute: () => void; onClose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const items = menuForStall(stall.id);
  const from = minPrice(stall.id);
  const offs = offersForStall(stall.id);
  const popular = items.find((m) => m.popular) ?? items[0];
  const sl = slotForStall(stall.id);

  return (
    <section
      aria-label={`Selected stall: ${stall.name}`}
      className={cn(
        "animate-sheet fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border border-[#241A16]/10 bg-white p-4 pb-6 text-[#241A16] shadow-2xl transition-all sm:absolute sm:inset-x-auto sm:bottom-4 sm:left-4 sm:z-10 sm:w-[24rem] sm:rounded-3xl",
        expanded ? "max-h-[78dvh] overflow-y-auto" : "max-h-[45dvh]",
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label={expanded ? "Collapse stall details" : "Expand stall details"}
        className="mx-auto mb-2 flex w-full flex-col items-center py-1 sm:hidden"
      >
        <span className="h-1 w-12 rounded-full bg-[#241A16]/20" />
        <span className="mt-1 text-[0.62rem] font-bold uppercase tracking-wider text-[#78665A]">
          {expanded ? "Tap to collapse" : "Tap for menu & offers"}
        </span>
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close stall panel"
        className="tap absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full border border-[#241A16]/10 bg-[#FFF6DE] text-[#241A16]"
      >
        <Icon name="close" size={14} />
      </button>

      <div className="flex gap-3">
        <img src={stall.image} alt="" className="size-16 shrink-0 rounded-2xl object-cover sm:size-20" />
        <div className="min-w-0 flex-1 pr-6 sm:pr-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#D94332] px-2.5 py-0.5 text-[0.65rem] font-bold text-white">
              Stall {stallNumber(stall)}{sl ? ` · ${sl.side}` : ""}
            </span>
            <span className="rounded-full bg-[#FFF6DE] px-2 py-0.5 text-[0.62rem] font-semibold text-[#78665A]">
              {categoryById(stall.categoryIds[0])?.short}
            </span>
            <DataTag />
          </div>
          <h2 className="mt-1 font-display text-xl uppercase leading-tight">{stall.name}</h2>
          <p className="line-clamp-1 text-xs text-[#78665A] sm:line-clamp-2">{stall.tagline}</p>
          <p className="mt-1 text-xs font-bold text-[#9E2424]">
            {from !== null && <>From {rupee(from)}</>}
            {offs.length > 0 && <span className="text-[#F28C28]"> · {offs.length} offer{offs.length > 1 ? "s" : ""}</span>}
          </p>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-[#241A16]/10 pt-3">
          {offs.length > 0 && (
            <div>
              <p className="mb-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-[#D94332]">Active offers</p>
              <ul className="space-y-1.5">
                {offs.map((o) => (
                  <li key={o.id} className="flex items-center justify-between rounded-xl bg-[#FFF6DE] px-3 py-2 text-xs font-semibold">
                    <span className="truncate pr-2">{o.title}</span>
                    <span className="shrink-0 font-bold text-[#9E2424]">{rupee(o.offerPrice)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="mb-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-[#78665A]">Menu highlights</p>
            <ul className="space-y-1.5">
              {items.slice(0, 6).map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-xl bg-[#FFF6DE] px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 truncate pr-2">
                    <span className={cn("size-2 shrink-0 rounded-full", m.diet === "veg" ? "bg-[#2E7D32]" : "bg-[#D94332]")} />
                    <span className="truncate font-semibold">{m.name}</span>
                  </span>
                  <span className="shrink-0 font-bold text-[#9E2424]">{rupee(m.price)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
        <Button to={`/stalls/${stall.id}`} tone="tomato" size="sm">
          View Menu
        </Button>
        <Button tone={showRoute ? "mustard" : "cream"} size="sm" icon="route" onClick={onToggleRoute} aria-pressed={showRoute}>
          Get Directions
        </Button>
        {popular && (
          <button
            type="button"
            aria-label={`Add ${popular.name} to my plan`}
            onClick={() => addDishToPlan(popular)}
            className="tap grid size-10 place-items-center rounded-xl bg-[#F28C28] text-white"
          >
            <Icon name="plus" size={17} stroke={2.5} />
          </button>
        )}
      </div>
    </section>
  );
}

function RouteCard({ stall, route, showRoute }: { stall: Stall | null; route: string[] | null; showRoute: boolean }) {
  return (
    <section aria-labelledby="route-h" className="card-fest p-4">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-xl bg-[#D94332]/12 text-[#D94332]">
          <Icon name="route" size={16} />
        </span>
        <h2 id="route-h" className="font-display text-lg uppercase">
          Walking Route
        </h2>
      </div>
      {!stall || !route ? (
        <p className="text-xs leading-relaxed text-[#78665A]">
          Select a stall on the map or list to trace the walking route from the Main Entrance.
        </p>
      ) : !showRoute ? (
        <p className="text-xs text-[#78665A]">Route hidden. Tap “Get Directions” to display it.</p>
      ) : (
        <>
          <p className="mb-3 text-xs font-semibold text-[#78665A]">
            Main Entrance <Icon name="arrow" size={12} className="inline" /> <span className="font-bold text-[#9E2424]">{stall.name}</span>
          </p>
          <ol className="space-y-2">
            {route.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-xs text-[#241A16]">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#D94332] text-[11px] font-bold text-white">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Legend() {
  const Item = ({ children, swatch }: { children: string; swatch: React.ReactNode }) => (
    <li className="flex items-center gap-2 text-xs text-[#78665A]">
      {swatch}
      {children}
    </li>
  );
  return (
    <section aria-label="Map legend" className="card-fest p-3.5">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2">
        <Item swatch={<span className="size-4 rounded bg-[#F28C28]" />}>Food stall</Item>
        <Item swatch={<span className="size-4 rounded bg-[#D94332]" />}>Selected stall</Item>
        <Item swatch={<span className="size-4 rounded border border-dashed border-[#241A16]/30 bg-white" />}>Available slot</Item>
        <Item swatch={<span className="h-1 w-4 rounded-full bg-[#D94332]" />}>Walking route</Item>
      </ul>
    </section>
  );
}
