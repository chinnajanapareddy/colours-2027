import { useEffect, useState } from "react";
import { syncFestivalFromBackend } from "@/data";

let warmed = false;

/**
 * Syncs live festival data (stalls, menus, prices, availability, offers) from the
 * shared backend when VITE_COLOURS_AI_URL is configured, falling back cleanly to
 * the bundled data if offline.
 */
export function useDataReady(ms = 280): "loading" | "ready" {
  const [ready, setReady] = useState(warmed);
  useEffect(() => {
    let active = true;
    const minDelay = warmed ? Promise.resolve() : new Promise<void>((r) => window.setTimeout(r, ms));
    Promise.all([syncFestivalFromBackend(), minDelay]).then(() => {
      if (!active) return;
      warmed = true;
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [ms]);
  return ready ? "ready" : "loading";
}
