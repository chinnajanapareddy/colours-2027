import { useSyncExternalStore } from "react";

/** One stop on the user's festival day. */
export interface PlanItem {
  id: string;
  time: string; // HH:MM (24h)
  activity: string;
  stallId: string;
  dishName?: string;
  /** Estimated cost per person, from sample menu prices. */
  costPerPerson: number;
  durationMin: number;
  offerId?: string;
}
export interface Plan {
  date: string; // ISO
  groupSize: number;
  budget: number | null; // per person
  arrive: string;
  depart: string;
  items: PlanItem[];
  source: "manual" | "draft" | "agent";
  savedAt?: string;
}

const KEY = "colours2027.plan.v1";
const empty: Plan = {
  date: "2027-01-07",
  groupSize: 1,
  budget: null,
  arrive: "16:00",
  depart: "21:00",
  items: [],
  source: "manual",
};

function load(): Plan {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...empty, ...JSON.parse(raw) };
  } catch {
    /* storage unavailable */
  }
  return empty;
}

let state: Plan = typeof window === "undefined" ? empty : load();
const listeners = new Set<() => void>();

function commit(next: Plan, persist = false) {
  state = next;
  if (persist) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((l) => l());
}

export const planStore = {
  get: () => state,
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  set(patch: Partial<Plan>) {
    commit({ ...state, ...patch });
  },
  replace(plan: Plan) {
    commit(plan);
  },
  addItem(item: Omit<PlanItem, "id" | "time"> & { time?: string }) {
    const last = [...state.items].sort((a, b) => a.time.localeCompare(b.time)).pop();
    const time = item.time ?? (last ? addMinutes(last.time, last.durationMin + 15) : state.arrive);
    commit({ ...state, items: [...state.items, { ...item, time, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }] });
  },
  updateItem(id: string, patch: Partial<PlanItem>) {
    commit({ ...state, items: state.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  },
  removeItem(id: string) {
    commit({ ...state, items: state.items.filter((i) => i.id !== id) });
  },
  clear() {
    commit({ ...state, items: [], savedAt: undefined });
  },
  save() {
    commit({ ...state, savedAt: new Date().toISOString() }, true);
  },
};

export function usePlan() {
  return useSyncExternalStore(planStore.subscribe, planStore.get, planStore.get);
}

export const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};
export const fromMinutes = (n: number) => {
  const x = ((n % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
export const addMinutes = (t: string, n: number) => fromMinutes(toMinutes(t) + n);
export const formatTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
};
