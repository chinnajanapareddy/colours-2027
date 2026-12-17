import { useSyncExternalStore } from "react";
import { toast } from "@/components/ui/toast";

const KEY = "colours27_favourites_v1";

function load(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

let favIds: string[] = typeof window === "undefined" ? [] : load();
const subs = new Set<() => void>();

function save(next: string[]) {
  favIds = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
  subs.forEach((s) => s());
}

export const favouritesStore = {
  get: () => favIds,
  subscribe(cb: () => void) {
    subs.add(cb);
    return () => subs.delete(cb);
  },
  has(id: string) {
    return favIds.includes(id);
  },
  toggle(id: string, label?: string) {
    const exists = favIds.includes(id);
    const next = exists ? favIds.filter((x) => x !== id) : [...favIds, id];
    save(next);
    if (label) {
      toast(exists ? `Removed ${label} from favourites` : `Saved ${label} to favourites`);
    }
    return !exists;
  },
};

export function useFavourites() {
  return useSyncExternalStore(favouritesStore.subscribe, favouritesStore.get, favouritesStore.get);
}
