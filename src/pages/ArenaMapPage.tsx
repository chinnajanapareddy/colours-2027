import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  categories,
  events,
  festival,
  getFestivalDataVersion,
  menuForStall,
  offersForStall,
  stallById,
  subscribeFestivalData,
} from "@/data";
import { ARENA_STALL_TO_RECORD_ID } from "@/data/arenaStallMapping";
import { ArenaMapAssistant } from "@/components/map/ArenaMapAssistant";
import { setQuery, useLocation } from "@/lib/router";
import type { FestivalStallRecord } from "../../interactive-3d-festival-model/src/venue";
import ArenaApp from "../../interactive-3d-festival-model/src/App";
import { useTheme } from "@/lib/theme";
import "../../interactive-3d-festival-model/src/index.css";
import "@/components/map/ArenaIntegration.css";

export default function ArenaMapPage() {
  const { theme, toggleTheme } = useTheme();
  const { query } = useLocation();
  const requestedLocation = query.get("location");
  const eventId = query.get("event");
  const linkedEvent = eventId
    ? events.find((event) => event.id === eventId || event.slug === eventId)
    : undefined;
  const verifiedEventLocation = linkedEvent?.venue.trim().toLocaleLowerCase() === "main entrance"
    ? "main"
    : undefined;
  const locationId = requestedLocation ?? (eventId ? verifiedEventLocation ?? "__unmapped-event__" : null);
  const clearLocation = useCallback(() => setQuery({ location: null, event: null }), []);
  const dataVersion = useSyncExternalStore(subscribeFestivalData, getFestivalDataVersion);
  const stallRecords = useMemo(() => {
    const records = new Map<number, FestivalStallRecord>();
    for (const [arenaNumber, officialId] of ARENA_STALL_TO_RECORD_ID) {
      if (arenaNumber < 1 || arenaNumber > 112) continue;
      const stall = stallById(officialId);
      if (!stall || stall.allocationStatus !== "confirmed" || (stall.status && stall.status !== "active")) continue;

      const category = categories.find(item => stall.categoryIds.includes(item.id));
      records.set(arenaNumber, {
        name: stall.name,
        vendor: stall.vendor,
        category: category?.name ?? stall.mainCategory ?? "Festival stall",
        description: stall.description || stall.tagline,
        image: stall.image,
        menuItems: menuForStall(stall.id)
          .filter(item => item.available)
          .map(({ id, name, price }) => ({ id, name, price })),
        offers: offersForStall(stall.id)
          .filter(offer => offer.validTo >= festival.startDate && offer.validFrom <= festival.endDate)
          .map(({ id, title, offerPrice, originalPrice }) => ({ id, title, offerPrice, originalPrice })),
      });
    }
    return records;
  }, [dataVersion]);
  const setDay = useCallback((day: boolean) => {
    if ((theme === "morning") !== day) toggleTheme();
  }, [theme, toggleTheme]);

  return (
    <div className="arena-map-page" role="region" aria-label="COLOURS 2027 interactive festival map">
      <ArenaApp
        stallRecords={stallRecords}
        day={theme === "morning"}
        setDay={setDay}
        locationId={locationId}
        onClearLocation={clearLocation}
      />
      <ArenaMapAssistant />
    </div>
  );
}
