import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  CATEGORY_COLOURS,
  festival,
  menuForStall,
  offersForStall,
  rupee,
  slots,
  stallById,
  stallMatches,
  stallNumber,
  stalls,
  subscribeFestivalData,
  syncFestivalFromBackend,
  type Slot,
  type Stall,
} from "@/data";
import { geoMapConfigured, GeoMap } from "@/components/map/GeoMap";
import { GroundMap, type GroundMapHandle } from "@/components/map/GroundMap";
import { Icon } from "@/components/ui/Icon";
import { Button, DietMark, Sticker } from "@/components/ui/primitives";
import { Link, setQuery, useLocation } from "@/lib/router";
import { routeToSlot } from "@/lib/routing";
import { AERIAL_FACILITIES, buildAerialSlotMap } from "@/lib/aerialLayout";
import { aiConnected, askAgent } from "@/services/agents";
import adityaLogo from "@/assets/aditya-logo.png";

type MapFilter = "all" | "confirmed" | "food" | "games" | "pending" | "veg" | "nonveg" | "egg";

const AI_PROMPTS = [
  "Where is stall 27?",
  "Where can I find biryani?",
  "Show all game stalls",
  "Which stalls are pending?",
  "How do I reach stall 2 from the entrance?",
  "Where is the main entrance?",
];

export default function MapPage() {
  const [, setSyncTick] = useState(0);
  useEffect(() => {
    void syncFestivalFromBackend();
    return subscribeFestivalData(() => setSyncTick((t) => t + 1));
  }, []);
  const { query } = useLocation();
  const initialStall = query.get("stall");
  const initialQ = query.get("q") ?? "";
  const initialZone = query.get("zone");

  const [selectedId, setSelectedId] = useState<string | null>(initialStall);
  const [filter, setFilter] = useState<MapFilter>(
    initialZone === "games" ? "games" : initialZone === "food" ? "food" : "all",
  );
  const [search, setSearch] = useState(initialQ);
  const [routeOn, setRouteOn] = useState(Boolean(initialStall));
  const [fullscreen, setFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<"aerial" | "geo">("aerial");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Map AI quick query state
  const [aiQuery, setAiQuery] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<{ reply: string; stallIds: string[] } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const mapRef = useRef<GroundMapHandle>(null);

  useEffect(() => {
    if (initialStall && stallById(initialStall)) {
      setSelectedId(initialStall);
      setRouteOn(true);
      setMobileSheetOpen(true);
      const sl = slots.find((x) => x.stallId === initialStall);
      if (sl) window.setTimeout(() => mapRef.current?.focusSlot(sl, 2.4), 120);
    }
  }, [initialStall]);

  const aerialMap = useMemo(() => buildAerialSlotMap(slots), []);

  const confirmedCount = useMemo(
    () => stalls.filter((s) => s.allocationStatus === "confirmed" && s.status === "active").length,
    [],
  );
  const pendingCount = useMemo(() => stalls.length - confirmedCount, [confirmedCount]);

  const filteredStalls = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stalls.filter((s) => {
      const isConfirmed = s.allocationStatus === "confirmed" && s.status === "active";
      if (filter === "confirmed" && !isConfirmed) return false;
      if (filter === "pending" && isConfirmed) return false;
      if (filter === "food" && s.mainCategory !== "food" && !(s.slotId && !s.mainCategory)) {
        if (isConfirmed && s.mainCategory === "games") return false;
        if (!isConfirmed && slots.find((sl) => sl.stallId === s.id)?.zone === "game_zone") return false;
      }
      if (filter === "food" && s.mainCategory === "games") return false;
      if (filter === "games") {
        const sl = slots.find((x) => x.stallId === s.id);
        if (s.mainCategory !== "games" && sl?.zone !== "game_zone") return false;
      }
      if (filter === "veg" || filter === "nonveg" || filter === "egg") {
        if (!menuForStall(s.id).some((m) => m.diet === filter)) return false;
      }
      if (!q) return true;
      return stallMatches(s, q) || (s.gameName ?? "").toLowerCase().includes(q);
    });
  }, [filter, search]);

  const matchIds = useMemo(() => {
    const active = filter !== "all" || search.trim().length > 0;
    if (!active) return null;
    return new Set(filteredStalls.map((s) => s.id));
  }, [filter, search, filteredStalls]);

  const selectedStall = selectedId ? stallById(selectedId) ?? null : null;
  const selectedSlot = selectedStall ? slots.find((s) => s.stallId === selectedStall.id) ?? null : null;
  const routeResult = useMemo(
    () => (routeOn && selectedSlot ? routeToSlot(selectedSlot) : null),
    [routeOn, selectedSlot],
  );

  const selectStall = (id: string | null, zoomTo = true) => {
    setSelectedId(id);
    setQuery({ stall: id ?? undefined });
    if (id) {
      setMobileSheetOpen(true);
      setRouteOn(true);
      const sl = slots.find((s) => s.stallId === id);
      if (sl && zoomTo) mapRef.current?.focusSlot(sl, 2.4);
    } else {
      setMobileSheetOpen(false);
      setRouteOn(false);
    }
  };

  const handleGetWalkingRoute = () => {
    if (selectedStall && selectedSlot) {
      setRouteOn(true);
      setMobileSheetOpen(true);
      mapRef.current?.focusSlot(selectedSlot, 2.2);
      return;
    }
    const target = filteredStalls.find((s) => s.allocationStatus === "confirmed") ?? filteredStalls[0];
    if (target) selectStall(target.id, true);
  };

  const runMapAI = async (question: string) => {
    const clean = question.trim();
    if (!clean) return;
    setAiQuery(clean);
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await askAgent({
        agent: "map",
        message: clean,
        history: [],
        context: { selectedStallId: selectedId },
      });
      setAiAnswer({ reply: res.reply, stallIds: res.stallIds ?? [] });
      if (res.stallIds && res.stallIds.length > 0 && stallById(res.stallIds[0])) {
        selectStall(res.stallIds[0], true);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Could not reach the Gemini Map Agent.");
    } finally {
      setAiBusy(false);
    }
  };

  const geoPoints = useMemo(
    () =>
      slots
        .filter((s) => s.stallId && s.coordinatesVerified && typeof s.lat === "number" && typeof s.lng === "number")
        .map((s) => ({
          stall: stallById(s.stallId!)!,
          slotNumber: s.stallNumber ?? s.number,
          lat: s.lat as number,
          lng: s.lng as number,
        }))
        .filter((p) => Boolean(p.stall)),
    [],
  );

  return (
    <div className="min-h-screen bg-[#FFF8E9] pb-24 text-[#17151B] lg:pb-12">
      {/* Top Liquid Glass Ground Header Strip */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#17151B] via-[#65152D] to-[#17151B] text-white shadow-lg">
        <div aria-hidden="true" className="pointer-events-none absolute -left-16 top-0 size-48 rounded-full bg-[#F0449B]/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 size-48 rounded-full bg-[#4263EB]/25 blur-3xl" />
        <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src={adityaLogo}
              alt="Aditya University"
              className="h-9 w-auto rounded-xl border border-white/30 bg-[#FFF8E9]/95 p-1 object-contain sm:h-11"
            />
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#FFC928]">
                {festival.institution ?? "Aditya University"} · Surampalem
              </div>
              <h1 className="font-display text-xl leading-none tracking-wide text-white sm:text-2xl">
                COLOURS &apos;27 <span className="font-sans text-xs font-semibold text-[#FFF8E9]/85 sm:text-sm">— Interactive 152-Stall Ground Map</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
              <span className="text-[#FFC928]">Total Stalls:</span>
              <span className="font-black text-white">{stalls.length}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-500/20 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
              <span className="size-2 rounded-full bg-emerald-400" />
              <span>Confirmed: {confirmedCount}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
              <span className="size-2 rounded-full bg-slate-300" />
              <span>Pending: {pendingCount}</span>
            </div>
            {geoMapConfigured && geoPoints.length > 0 && (
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === "aerial" ? "geo" : "aerial"))}
                className="tap rounded-full bg-[#FFC928] px-3 py-1.5 text-xs font-extrabold text-[#17151B] shadow-sm"
              >
                {viewMode === "aerial" ? "Street / GPS View" : "Aerial Ground View"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Map + Desktop Detail Panel */}
      <div className={fullscreen ? "fixed inset-0 z-[90] flex flex-col bg-[#1F1410]" : "mx-auto mt-4 max-w-[1400px] px-3 sm:px-6"}>
        <div
          className={
            fullscreen
              ? "grid flex-1 gap-3 p-3 lg:grid-cols-[1fr_360px]"
              : "grid gap-4 lg:grid-cols-[1fr_360px]"
          }
        >
          {/* Aerial Viewport — object-contain (16:9 preserveAspectRatio="xMidYMid meet") with zero cropping */}
          <div
            className={
              fullscreen
                ? "relative min-h-[60vh] overflow-hidden rounded-3xl border border-white/15 shadow-2xl"
                : "relative aspect-[16/9] w-full overflow-hidden rounded-3xl border-2 border-[#641919]/20 bg-[#1F120C] shadow-xl"
            }
          >
            {viewMode === "geo" && geoMapConfigured && geoPoints.length > 0 ? (
              <GeoMap
                center={{ lat: geoPoints[0].lat, lng: geoPoints[0].lng, zoom: 18 }}
                points={geoPoints}
                facilities={AERIAL_FACILITIES.map((f) => ({
                  id: f.id,
                  name: f.label,
                  type: f.kind,
                  lat: geoPoints[0].lat,
                  lng: geoPoints[0].lng,
                }))}
                selectedStallId={selectedId}
                matchIds={matchIds}
                onSelectStall={(id) => selectStall(id)}
                className="size-full"
              />
            ) : (
              <GroundMap
                ref={mapRef}
                selectedStallId={selectedId}
                matchIds={matchIds}
                route={routeResult?.points ?? null}
                onSelectStall={(id) => selectStall(id, false)}
                fullscreen={fullscreen}
                onToggleFullscreen={() => setFullscreen((f) => !f)}
                className="size-full"
              />
            )}
          </div>

          {/* Desktop Right-Side Liquid Glass Detail Panel */}
          <aside className="glass-white hidden max-h-[660px] overflow-y-auto rounded-3xl p-4 lg:flex lg:flex-col">
            {selectedStall ? (
              <StallDetailCard
                stall={selectedStall}
                slot={selectedSlot}
                boundaryLabel={
                  selectedSlot
                    ? aerialMap.get(selectedSlot.id)?.side ?? selectedSlot.side
                    : "perimeter"
                }
                routeOn={routeOn}
                steps={routeResult?.steps ?? null}
                onToggleRoute={() => setRouteOn((v) => !v)}
                onFocus={() => selectedSlot && mapRef.current?.focusSlot(selectedSlot, 2.5)}
                onClose={() => selectStall(null, false)}
              />
            ) : (
              <div className="flex h-full flex-col justify-between gap-4 py-2">
                <div>
                  <span className="inline-block rounded-full bg-[#F5B82E]/25 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#641919]">
                    152 Perimeter Slots · Central Field Open
                  </span>
                  <h2 className="mt-3 font-display text-2xl text-[#241A16]">
                    Tap Any Stall Marker
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#78665A]">
                    Select any numbered tent around the festival boundary to view live menus, prices, offers, or
                    pending auction status and get walking directions from the front Main Entrance.
                  </p>
                  <div className="mt-4 space-y-2 rounded-2xl bg-[#FFF6DE] p-3.5 text-xs">
                    <div className="font-extrabold text-[#641919]">Perimeter Summary</div>
                    <div className="flex justify-between">
                      <span>Confirmed Food / Game Stalls</span>
                      <strong>{confirmedCount}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Pending Auction Allocation</span>
                      <strong>{pendingCount}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Mapped Slots</span>
                      <strong>{stalls.length}</strong>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#9E2424]">
                    Quick Jump (Confirmed Stalls)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {stalls
                      .filter((s) => s.allocationStatus === "confirmed")
                      .slice(0, 6)
                      .map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => selectStall(s.id, true)}
                          className="truncate rounded-xl border border-[#241A16]/12 bg-[#FFF6DE]/70 px-2.5 py-2 text-left text-xs font-bold hover:border-[#F97316] hover:bg-[#FFF6DE]"
                        >
                          #{stallNumber(s)} {s.name}
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Bottom Liquid Glass Search + Horizontal Scroll Filter Pill Bar + Get Walking Route CTA */}
        <div
          className={
            fullscreen
              ? "glass-white mx-3 mb-3 flex flex-col gap-2.5 rounded-2xl p-3 lg:flex-row lg:items-center"
              : "glass-white mt-3 flex flex-col gap-2.5 rounded-3xl p-3.5 lg:flex-row lg:items-center"
          }
        >
          <div className="relative min-w-0 flex-1 lg:max-w-sm">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78665A]"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stall #, name, food (Biryani), or game (Scary House)…"
              className="min-h-10 w-full rounded-xl border border-[#241A16]/15 bg-[#FFF6DE]/50 pl-9 pr-3 text-xs font-semibold text-[#241A16] placeholder:text-[#78665A]/80 focus:border-[#D94332] focus:outline-none sm:text-sm"
            />
          </div>

          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ["all", `All ${stalls.length}`, "#FACC15"],
                ["confirmed", `Confirmed (${confirmedCount})`, "#241A16"],
                ["food", "Food", "#F97316"],
                ["games", "Games", "#2563EB"],
                ["pending", `Pending (${pendingCount})`, "#64748B"],
                ["veg", "Veg", "#16A34A"],
                ["nonveg", "Non-Veg", "#D94332"],
                ["egg", "Egg", "#CA8A04"],
              ] as const
            ).map(([key, label, color]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  style={active ? { backgroundColor: color, color: key === "all" ? "#241A16" : "#FFFFFF" } : undefined}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                    active
                      ? "shadow-sm"
                      : "border border-[#241A16]/12 bg-[#FFF6DE]/60 text-[#241A16] hover:bg-[#FFF6DE]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleGetWalkingRoute}
            className="tap flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#65152D] via-[#E94336] to-[#F0449B] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_10px_22px_-8px_rgba(240,68,155,0.65)] transition hover:brightness-110"
          >
            <Icon name="pin" size={14} />
            Get Walking Route
          </button>
        </div>

        {/* Liquid Glass Gemini Map AI Navigator Bar */}
        {!fullscreen && (
          <section className="glass-white mt-4 rounded-3xl p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#9E2424] text-white">
                  <Icon name="sparkle" size={18} />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#241A16]">
                    Gemini AI Map Navigator{" "}
                    <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                      {aiConnected ? "Live Grounded AI" : "Offline"}
                    </span>
                  </h2>
                  <p className="text-xs text-[#78665A]">
                    Ask for any stall number, dish, game, veg options, or entrance directions using live Supabase records.
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void runMapAI(aiQuery);
                }}
                className="flex flex-1 gap-2 lg:max-w-lg"
              >
                <input
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  placeholder="Ask e.g. Where is stall 27? or Where can I find biryani?"
                  className="min-h-10 flex-1 rounded-xl border border-[#241A16]/15 bg-[#FFF6DE]/50 px-3 text-xs font-semibold focus:border-[#9E2424] focus:outline-none sm:text-sm"
                />
                <Button type="submit" tone="crimson" size="sm" disabled={aiBusy || !aiConnected}>
                  {aiBusy ? "Locating…" : "Ask Map AI"}
                </Button>
              </form>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {AI_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void runMapAI(p)}
                  className="rounded-full border border-[#241A16]/12 bg-[#FFF6DE] px-3 py-1 text-[11px] font-bold text-[#241A16] transition hover:border-[#9E2424] hover:bg-[#F5B82E]/35"
                >
                  {p}
                </button>
              ))}
            </div>

            {aiError && (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                {aiError}
              </p>
            )}
            {aiAnswer && (
              <div className="mt-3 rounded-2xl border border-[#9E2424]/15 bg-[#FFF6DE]/75 p-3.5 text-sm text-[#241A16]">
                <p className="leading-relaxed whitespace-pre-line">{aiAnswer.reply}</p>
                {aiAnswer.stallIds.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {aiAnswer.stallIds.map((id) => {
                      const st = stallById(id);
                      if (!st) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => selectStall(id, true)}
                          className="rounded-full bg-[#EC4899] px-3 py-1 text-xs font-extrabold text-white shadow-sm hover:opacity-90"
                        >
                          Locate #{stallNumber(st)} · {st.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Matching Stall Cards Directory (All 152 accessible) */}
        {!fullscreen && (
          <section className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl text-[#241A16] sm:text-2xl">
                Matching Stalls ({filteredStalls.length} of {stalls.length})
              </h2>
              {(filter !== "all" || search) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setSearch("");
                  }}
                  className="text-xs font-extrabold text-[#9E2424] underline"
                >
                  Clear Filters
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredStalls.slice(0, 48).map((s) => {
                const isConfirmed = s.allocationStatus === "confirmed" && s.status === "active";
                const isSel = selectedId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectStall(s.id, true)}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                      isSel
                        ? "border-[#EC4899] bg-[#EC4899]/10 ring-1 ring-[#EC4899]"
                        : "border-[#241A16]/12 bg-white hover:border-[#F97316]"
                    }`}
                  >
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-xl text-xs font-black text-white"
                      style={{
                        backgroundColor: isSel
                          ? "#EC4899"
                          : !isConfirmed
                            ? "#9CA3AF"
                            : s.mainCategory === "games"
                              ? "#2563EB"
                              : "#F97316",
                      }}
                    >
                      #{stallNumber(s)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-extrabold text-[#241A16]">{s.name}</div>
                      <div className="truncate text-[11px] text-[#78665A]">
                        {isConfirmed
                          ? `${s.mainCategory === "games" ? "Game Stall" : "Food Stall"} · ${s.tagline || s.vendor}`
                          : "Pending Auction Allocation"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            {filteredStalls.length > 48 && (
              <p className="mt-3 text-xs font-semibold text-[#78665A]">
                Showing first 48 matching cards above — tap any of all 152 numbered markers directly on the aerial map,
                or refine your search.
              </p>
            )}
          </section>
        )}
      </div>

      {/* Mobile Liquid Glass Bottom Sheet for Selected Stall (Portaled to document.body so parent animations never trap fixed positioning) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {selectedStall && mobileSheetOpen && (
              <div className="fixed inset-x-0 bottom-0 z-[95] lg:hidden">
                <motion.div
                  initial={{ y: "100%", opacity: 0.7 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "100%", opacity: 0.7 }}
                  transition={{ type: "spring", stiffness: 320, damping: 32 }}
                  className="mx-auto max-h-[75dvh] overflow-y-auto rounded-t-3xl border-t-2 border-[#F0449B] bg-white/95 p-4 pb-24 shadow-[0_-18px_48px_rgba(23,21,27,0.34)] backdrop-blur-2xl"
                >
                  <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-stone-300" />
                  <StallDetailCard
                    stall={selectedStall}
                    slot={selectedSlot}
                    boundaryLabel={
                      selectedSlot ? aerialMap.get(selectedSlot.id)?.side ?? selectedSlot.side : "perimeter"
                    }
                    routeOn={routeOn}
                    steps={routeResult?.steps ?? null}
                    onToggleRoute={() => setRouteOn((v) => !v)}
                    onFocus={() => selectedSlot && mapRef.current?.focusSlot(selectedSlot, 2.5)}
                    onClose={() => selectStall(null, false)}
                  />
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

function StallDetailCard({
  stall,
  slot,
  boundaryLabel,
  routeOn,
  steps,
  onToggleRoute,
  onFocus,
  onClose,
}: {
  stall: Stall;
  slot: Slot | null;
  boundaryLabel: string;
  routeOn: boolean;
  steps: string[] | null;
  onToggleRoute: () => void;
  onFocus: () => void;
  onClose: () => void;
}) {
  const isConfirmed = stall.allocationStatus === "confirmed" && stall.status === "active";
  const items = menuForStall(stall.id);
  const stallOffers = offersForStall(stall.id);
  const catColour =
    stall.mainCategory === "games"
      ? "#0284C7"
      : CATEGORY_COLOURS[stall.categoryIds[0] ?? ""]?.hex ?? "#F97316";

  const sideReadable =
    boundaryLabel === "top"
      ? "Top Boundary Row"
      : boundaryLabel === "left"
        ? "Left Boundary Row"
        : boundaryLabel === "right"
          ? "Right Boundary Row"
          : boundaryLabel === "bottom"
            ? "Bottom Boundary Row (near Main Entrance)"
            : "Perimeter Boundary Row";

  return (
    <div className="space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-lg bg-[#EC4899] px-2 py-0.5 text-xs font-black text-white">
              Stall #{stallNumber(stall)}
            </span>
            <Sticker tone={isConfirmed ? (stall.mainCategory === "games" ? "crimson" : "orange") : "mustard"}>
              {isConfirmed ? (stall.mainCategory === "games" ? "Game Stall" : "Food Stall") : "Pending Allocation"}
            </Sticker>
          </div>
          <h3 className="mt-1.5 font-display text-xl leading-tight text-[#241A16]">{stall.name}</h3>
          <p className="text-xs font-semibold text-[#78665A]">
            {isConfirmed ? stall.vendor : "Owner & category awaiting official auction allocation"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stall details"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-stone-100 text-[#241A16] hover:bg-stone-200"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      {isConfirmed && stall.image && (
        <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-[#241A16]/10">
          <img src={stall.image} alt={stall.name} className="size-full object-cover" />
          <span
            className="absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white"
            style={{ backgroundColor: catColour }}
          >
            {stall.subcategoryId || stall.categoryIds[0] || stall.mainCategory}
          </span>
        </div>
      )}

      <div className="rounded-2xl bg-[#FFF6DE] p-3 text-xs text-[#241A16]">
        <div className="flex items-center justify-between gap-2 font-bold">
          <span>{sideReadable}</span>
          {slot && (
            <span className="text-[10px] uppercase tracking-wider text-[#78665A]">
              {slot.coordinatesVerified ? "Verified Pos" : "Provisional Slot"}
            </span>
          )}
        </div>
        <p className="mt-1 text-[#78665A]">
          {isConfirmed
            ? stall.description || stall.tagline
            : "This stall slot is reserved on the official perimeter. Verified owner, menu/game and pricing will sync automatically once confirmed in Admin."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button tone="crimson" size="sm" onClick={onToggleRoute} icon="pin" className="flex-1">
          {routeOn ? "Hide Route" : "Walking Route"}
        </Button>
        <Button tone="mustard" size="sm" onClick={onFocus}>
          Zoom to Stall
        </Button>
      </div>

      {routeOn && steps && steps.length > 0 && (
        <div className="rounded-2xl border border-[#EC4899]/30 bg-pink-50/70 p-3 text-xs">
          <div className="mb-1.5 font-extrabold text-[#9E2424]">Directions from Main Entrance</div>
          <ol className="list-decimal space-y-1 pl-4 text-[#241A16]">
            {steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {isConfirmed && stall.mainCategory === "games" && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3 text-xs space-y-1">
          <div className="font-extrabold text-sky-950">{stall.gameName || stall.name}</div>
          {stall.gamePrice != null && <div className="font-bold text-sky-900">Entry Fee: ₹{stall.gamePrice}</div>}
          {stall.gameDuration && <div className="text-sky-800">Duration: {stall.gameDuration}</div>}
          {stall.gameRules && <div className="text-sky-800">{stall.gameRules}</div>}
        </div>
      )}

      {stallOffers.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#9E2424]">Active Offers</div>
          {stallOffers.map((o) => (
            <div key={o.id} className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs">
              <div className="font-extrabold text-[#241A16]">{o.title}</div>
              <div className="text-[#78665A]">
                {rupee(o.offerPrice)} <s className="opacity-70">{rupee(o.originalPrice)}</s> · {o.type}
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#9E2424]">
            Menu ({items.length} items)
          </div>
          <div className="max-h-52 divide-y divide-stone-200 overflow-y-auto rounded-2xl border border-stone-200 px-3">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <DietMark diet={item.diet} />
                  <span className="truncate font-bold text-[#241A16]">{item.name}</span>
                  {!item.available && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                      Sold out
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-black text-[#241A16]">{rupee(item.price)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isConfirmed && (
        <Link
          to={`/stall/${stall.id}`}
          className="block rounded-xl border border-[#241A16]/15 py-2 text-center text-xs font-extrabold text-[#9E2424] hover:bg-[#FFF6DE]"
        >
          View Complete Stall Page →
        </Link>
      )}
    </div>
  );
}
