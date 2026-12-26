import { useCallback, useEffect, useMemo, useState } from "react";
import { CampusMap } from "@/components/CampusMap";
import { ARENA_STALL_TO_RECORD_ID } from "@/data/arenaStallMapping";
import { useApp } from "@/lib/appContext";
import { navigate, useLocation } from "@/lib/router";
import { getMapData, type MapResponse } from "@/services/api/map";
import type { FestivalStallRecord } from "../../interactive-3d-festival-model/src/venue";
import ArenaApp from "../../interactive-3d-festival-model/src/App";
import "../../interactive-3d-festival-model/src/index.css";
import "@/components/ArenaIntegration.css";

type MapSection = "food" | "overall" | "facilities";

const SECTIONS: { id: MapSection; label: string; subtitle: string }[] = [
  { id: "food", label: "Food Section · 3D", subtitle: "Interactive 3D fete ground & stalls" },
  { id: "overall", label: "Overall Map", subtitle: "Aditya University campus & walking routes" },
  { id: "facilities", label: "Facilities & Venues", subtitle: "Verified services, slots & event halls" },
];

export default function MapPage() {
  const { bundle } = useApp();
  const { query } = useLocation();
  const [day, setDay] = useState(true);
  const [mapData, setMapData] = useState<MapResponse | null>(null);
  const [mapLoading, setMapLoading] = useState(false);

  const requestedLocation = query.get("location");
  const requestedStall = query.get("stall") || query.get("number") || query.get("stallNumber");
  const requestedSection = query.get("section") as MapSection | null;
  const eventId = query.get("event");
  const linkedEvent = eventId
    ? bundle?.events.find((event) => event.id === eventId || event.slug === eventId)
    : undefined;
  const verifiedEventLocation =
    linkedEvent?.venue.trim().toLocaleLowerCase() === "main entrance" ? "main" : undefined;

  const resolvedLocationId = useMemo(() => {
    const raw = requestedLocation || requestedStall;
    if (!raw) return eventId ? verifiedEventLocation ?? "__unmapped-event__" : null;

    const trimmed = raw.trim();
    const numericCandidate = trimmed.replace(/^#/, "");
    const matchedStall = bundle?.stalls.find(
      (s) =>
        s.id === trimmed ||
        s.slotId === trimmed ||
        s.stallNumber === numericCandidate.padStart(3, "0") ||
        (s.stallNumber && Number(s.stallNumber) === Number(numericCandidate) && /^\d+$/.test(numericCandidate)),
    );

    if (matchedStall) {
      const n = parseInt(matchedStall.stallNumber || matchedStall.id.replace(/\D+/g, ""), 10);
      if (Number.isFinite(n) && n >= 1 && n <= 112) {
        return `stall-${n}`;
      }
    }

    const stallMatch = trimmed.match(/^(?:stall-)?0*(\d+)$/i);
    if (stallMatch) {
      const n = parseInt(stallMatch[1], 10);
      if (Number.isFinite(n) && n >= 1 && n <= 112) {
        return `stall-${n}`;
      }
    }

    return trimmed;
  }, [bundle?.stalls, eventId, requestedLocation, requestedStall, verifiedEventLocation]);

  const locationId = resolvedLocationId;

  const initialSection: MapSection =
    requestedSection === "food" || requestedSection === "overall" || requestedSection === "facilities"
      ? requestedSection
      : requestedLocation || requestedStall || verifiedEventLocation
        ? "food"
        : eventId
          ? "overall"
          : "food";

  const [section, setSection] = useState<MapSection>(initialSection);

  useEffect(() => {
    if (requestedSection === "food" || requestedSection === "overall" || requestedSection === "facilities") {
      setSection(requestedSection);
    } else if (requestedLocation || requestedStall || verifiedEventLocation) {
      setSection("food");
    } else if (eventId) {
      setSection("overall");
    }
  }, [requestedSection, requestedLocation, requestedStall, verifiedEventLocation, eventId]);

  useEffect(() => {
    if (section !== "facilities" || mapData) return;
    let active = true;
    setMapLoading(true);
    getMapData()
      .then((res) => {
        if (active) setMapData(res);
      })
      .catch(() => {
        // Falls back to bundle.facilities and bundle.stats already loaded in AppContext
      })
      .finally(() => {
        if (active) setMapLoading(false);
      });
    return () => {
      active = false;
    };
  }, [section, mapData]);

  const clearLocation = useCallback(() => {
    navigate("/map", { replace: true });
  }, []);

  const stallRecords = useMemo(() => {
    const records = new Map<number, FestivalStallRecord>();
    if (!bundle) return records;

    const stallsById = new Map(bundle.stalls.map((s) => [s.id, s]));
    const categories = bundle.categories;

    const addRecord = (arenaNumber: number, stall: (typeof bundle.stalls)[number]) => {
      if (arenaNumber < 1 || arenaNumber > 112) return;
      if (stall.allocationStatus !== "confirmed" || (stall.status && stall.status !== "active")) return;

      const category = categories.find((item) => stall.categoryIds.includes(item.id));
      records.set(arenaNumber, {
        name: stall.name,
        vendor: stall.vendor,
        category: category?.name ?? stall.mainCategory ?? "Festival stall",
        description: stall.description || stall.tagline,
        image: stall.image,
        menuItems: bundle.menuItems
          .filter((item) => item.stallId === stall.id && item.available)
          .map(({ id, name, price }) => ({ id, name, price })),
        offers: bundle.offers
          .filter(
            (offer) =>
              offer.stallId === stall.id &&
              offer.validTo >= bundle.festival.startDate &&
              offer.validFrom <= bundle.festival.endDate,
          )
          .map(({ id, title, offerPrice, originalPrice }) => ({ id, title, offerPrice, originalPrice })),
      });
    };

    for (const stall of bundle.stalls) {
      const n = parseInt(stall.stallNumber || "", 10);
      if (Number.isFinite(n) && n >= 1 && n <= 112) {
        addRecord(n, stall);
      }
    }

    for (const [arenaNumber, officialId] of ARENA_STALL_TO_RECORD_ID) {
      const stall = stallsById.get(officialId);
      if (stall) addRecord(arenaNumber, stall);
    }
    return records;
  }, [bundle]);

  const facilities = mapData?.facilities ?? bundle?.facilities ?? [];
  const stats = mapData?.stats ?? bundle?.stats;
  const uniqueEventVenues = useMemo(() => {
    const counts = new Map<string, { venue: string; sections: Set<string>; count: number }>();
    for (const event of bundle?.events ?? []) {
      const venue = event.venue?.trim();
      if (!venue) continue;
      const existing = counts.get(venue);
      if (existing) {
        existing.count += 1;
        existing.sections.add(event.section);
      } else {
        counts.set(venue, { venue, sections: new Set([event.section]), count: 1 });
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [bundle?.events]);

  return (
    <div className="bg-white text-ink">
      <div className="border-b border-line bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-mute uppercase">
                Aditya University · Surampalem
              </p>
              <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                Festival Map
              </h1>
            </div>

            <div
              role="tablist"
              aria-label="Festival map sections"
              className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:pb-0"
            >
              {SECTIONS.map((tab) => {
                const active = section === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSection(tab.id)}
                    className={`shrink-0 rounded-[4px] border px-3.5 py-2 text-left text-xs font-semibold transition-colors sm:text-sm ${
                      active
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-mist text-ink hover:bg-line/60"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {section === "food" && (
        <div
          className="arena-map-page"
          role="region"
          aria-label="COLOURS 2027 3D interactive food & stall map"
          style={
            {
              "--background": "#ffffff",
              "--text-primary": "#101114",
              "--text-secondary": "#5a5e69",
              "--border": "#dcdfe5",
              "--primary": "#1848c6",
              "--primary-dark": "#101114",
              "--accent-soft": "#f1f3f6",
              "--accent-gold": "#f9b503",
              "--glass-background": "rgba(255, 255, 255, 0.85)",
              "--glass-bg-strong": "rgba(255, 255, 255, 0.94)",
              "--shadow-card": "0 8px 24px rgba(16, 17, 20, 0.08)",
              "--shadow-floating": "0 16px 40px rgba(16, 17, 20, 0.14)",
            } as React.CSSProperties
          }
        >
          <ArenaApp
            stallRecords={stallRecords}
            day={day}
            setDay={setDay}
            locationId={locationId}
            onClearLocation={clearLocation}
          />
        </div>
      )}

      {section === "overall" && (
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
          <CampusMap />
        </div>
      )}

      {section === "facilities" && (
        <section
          aria-label="Campus facilities and event venues"
          className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[6px] border border-line bg-mist p-4">
              <p className="text-xs font-semibold tracking-wider text-mute uppercase">Total Stall Slots</p>
              <p className="mt-1 text-3xl font-bold text-ink">{stats?.totalStalls ?? 152}</p>
              <p className="mt-1 text-xs text-mute">
                {stats?.confirmedStalls ?? 0} confirmed · {stats?.pendingStalls ?? 0} pending allocation
              </p>
            </div>
            <div className="rounded-[6px] border border-line bg-mist p-4">
              <p className="text-xs font-semibold tracking-wider text-mute uppercase">Verified Facilities</p>
              <p className="mt-1 text-3xl font-bold text-ink">{facilities.length}</p>
              <p className="mt-1 text-xs text-mute">Entrances, first aid, water &amp; help desks</p>
            </div>
            <div className="rounded-[6px] border border-line bg-mist p-4">
              <p className="text-xs font-semibold tracking-wider text-mute uppercase">Event Venues</p>
              <p className="mt-1 text-3xl font-bold text-ink">{uniqueEventVenues.length}</p>
              <p className="mt-1 text-xs text-mute">Active stages, auditoriums &amp; grounds</p>
            </div>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="text-lg font-bold text-ink">Ground Facilities</h2>
                <button
                  type="button"
                  onClick={() => setSection("food")}
                  className="text-xs font-semibold text-ink underline underline-offset-4"
                >
                  Open 3D Food Map →
                </button>
              </div>
              {mapLoading && facilities.length === 0 ? (
                <p className="mt-4 text-sm text-mute">Loading verified facilities…</p>
              ) : facilities.length === 0 ? (
                <p className="mt-4 text-sm text-mute">No facilities returned by the server yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {facilities.map((facility) => (
                    <li key={facility.id} className="flex items-start justify-between gap-4 py-3.5">
                      <div>
                        <p className="font-semibold text-ink">{facility.name}</p>
                        <p className="mt-0.5 text-sm text-mute">{facility.description}</p>
                      </div>
                      <span className="shrink-0 rounded-[3px] bg-mist px-2.5 py-1 text-xs font-semibold text-ink capitalize">
                        {facility.type}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="text-lg font-bold text-ink">Event Venues &amp; Halls</h2>
                <button
                  type="button"
                  onClick={() => setSection("overall")}
                  className="text-xs font-semibold text-ink underline underline-offset-4"
                >
                  Open Overall Campus Map →
                </button>
              </div>
              {uniqueEventVenues.length === 0 ? (
                <p className="mt-4 text-sm text-mute">No event venues loaded.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {uniqueEventVenues.map((item) => (
                    <li key={item.venue} className="flex items-center justify-between gap-4 py-3.5">
                      <div>
                        <p className="font-semibold text-ink">{item.venue}</p>
                        <p className="mt-0.5 text-xs text-mute capitalize">
                          {Array.from(item.sections).join(", ")} · {item.count}{" "}
                          {item.count === 1 ? "event" : "events"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection("overall")}
                        className="shrink-0 rounded-[4px] border border-line px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-mist"
                      >
                        View Campus
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
