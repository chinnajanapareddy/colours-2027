import raw from "./raw.json";

import biryani from "@/assets/food/biryani.jpg";
import momos from "@/assets/food/momos.jpg";
import dosa from "@/assets/food/dosa.jpg";
import chaat from "@/assets/food/chaat.jpg";
import pizza from "@/assets/food/pizza.jpg";
import rolls from "@/assets/food/rolls.jpg";
import desserts from "@/assets/food/desserts.jpg";
import drinks from "@/assets/food/drinks.jpg";

/**
 * Festival data layer.
 * All values come from the existing COLOURS 2027 fixtures (stalls, menus, offers and
 * ground-map geometry). They are flagged as sample data pending organiser verification.
 * When verified data is available, replace `raw.json` (or swap these helpers for API
 * calls) and flip `DATA_VERIFIED` to true — every card will then show "Verified".
 */
export const DATA_VERIFIED = false;

export type Diet = "veg" | "nonveg";

export interface Category {
  id: string;
  name: string;
  short: string;
  image: string;
  blurb: string;
}
export interface Stall {
  id: string;
  slotId: string;
  name: string;
  vendor: string;
  tagline: string;
  description: string;
  categoryIds: string[];
  image: string;
  accent: string;
  featured?: boolean;
  popular?: boolean;
}
export interface Slot {
  id: string;
  number: string;
  x: number;
  y: number;
  width: number;
  height: number;
  side: "top" | "right" | "bottom" | "left";
  availability: "available" | "occupied" | "reserved";
  stallId?: string;
}
export interface MenuItem {
  id: string;
  stallId: string;
  name: string;
  price: number;
  diet: Diet;
  section: string;
  description: string;
  image?: string | null;
  available: boolean;
  popular?: boolean;
}
export interface Offer {
  id: string;
  stallId: string;
  title: string;
  type: string;
  description: string;
  originalPrice: number;
  offerPrice: number;
  validFrom: string;
  validTo: string;
  image: string;
}
export interface GroundMapData {
  width: number;
  height: number;
  boundary: { x: number; y: number; width: number; height: number };
  entrance: { id: string; label: string; x: number; y: number; gateY1: number; gateY2: number };
  openArea: { x: number; y: number; width: number; height: number };
  nodes: { id: string; x: number; y: number }[];
  edges: [string, string][];
  verified: boolean;
}

const IMG: Record<string, string> = {
  "/img/biryani.jpg": biryani,
  "/img/momos.jpg": momos,
  "/img/dosa.jpg": dosa,
  "/img/chaat.jpg": chaat,
  "/img/pizza.jpg": pizza,
  "/img/rolls.jpg": rolls,
  "/img/desserts.jpg": desserts,
  "/img/drinks.jpg": drinks,
};
const img = (p: string) => (p.startsWith("http") ? p : IMG[p] ?? biryani);

export const festival = raw.festival;

export const categories: Category[] = raw.categories.map((c) => ({ ...c, image: img(c.image) }));
export const stalls: Stall[] = raw.stalls.map((s) => ({ ...s, image: img(s.image) }));
export const slots = raw.slots as Slot[];
export const menuItems = raw.menuItems as MenuItem[];
export const offers: Offer[] = raw.offers.map((o) => ({ ...o, image: img(o.image) }));
export const groundMap = raw.map as GroundMapData;

let syncPromise: Promise<void> | null = null;
let dataVersion = 0;
const listeners = new Set<() => void>();
export const subscribeFestivalData = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const getFestivalDataVersion = () => dataVersion;

export function syncFestivalFromBackend(force = false): Promise<void> {
  const base = (import.meta.env.VITE_COLOURS_AI_URL ?? "").replace(/\/+$/, "");
  if (!base) return Promise.resolve();
  if (syncPromise && !force) return syncPromise;

  syncPromise = fetch(`${base}/api/festival`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data) return;
      if (Array.isArray(data.stalls) && data.stalls.length > 0) {
        const existingById = new Map(stalls.map((s) => [s.id, s]));
        stalls.splice(
          0,
          stalls.length,
          ...data.stalls.map((s: any) => ({
            ...(existingById.get(s.id) ?? {}),
            ...s,
            image: img(s.image ?? existingById.get(s.id)?.image ?? "/img/biryani.jpg"),
            accent: s.accent ?? existingById.get(s.id)?.accent ?? "#F97316",
            description: s.description ?? existingById.get(s.id)?.description ?? s.tagline ?? "",
          })),
        );
      }
      if (Array.isArray(data.menuItems) && data.menuItems.length > 0) {
        menuItems.splice(
          0,
          menuItems.length,
          ...data.menuItems.map((m: any) => ({
            ...m,
            description: m.description ?? "",
            image: m.image ? img(m.image) : null,
          })),
        );
      }
      if (Array.isArray(data.offers) && data.offers.length > 0) {
        offers.splice(
          0,
          offers.length,
          ...data.offers.map((o: any) => ({
            ...o,
            image: img(o.image ?? "/img/biryani.jpg"),
          })),
        );
      }
      dataVersion += 1;
      listeners.forEach((fn) => fn());
    })
    .catch(() => {});

  return syncPromise;
}

/** Colour per category, drawn from the COLOURS ’27 street-food palette. */
export const CATEGORY_COLOURS: Record<string, { bg: string; fg: string; hex: string }> = {
  biryani: { bg: "bg-[#F28C28]", fg: "text-white", hex: "#F28C28" },
  momos: { bg: "bg-[#D94332]", fg: "text-white", hex: "#D94332" },
  "south-indian": { bg: "bg-[#F5B82E]", fg: "text-[#241A16]", hex: "#F5B82E" },
  chaat: { bg: "bg-[#9E2424]", fg: "text-white", hex: "#9E2424" },
  "fast-food": { bg: "bg-[#F28C28]", fg: "text-white", hex: "#F28C28" },
  rolls: { bg: "bg-[#641919]", fg: "text-white", hex: "#641919" },
  desserts: { bg: "bg-[#F5B82E]", fg: "text-[#241A16]", hex: "#F5B82E" },
  beverages: { bg: "bg-[#D94332]", fg: "text-white", hex: "#D94332" },
};

export const stallById = (id: string) => stalls.find((s) => s.id === id);
export const categoryById = (id: string) => categories.find((c) => c.id === id);
export const slotById = (id: string) => slots.find((s) => s.id === id);
export const slotForStall = (stallId: string) => slots.find((s) => s.stallId === stallId);
export const stallNumber = (stall: Stall) => slotById(stall.slotId)?.number ?? "–";
export const menuForStall = (stallId: string) => menuItems.filter((m) => m.stallId === stallId);
export const offersForStall = (stallId: string) => offers.filter((o) => o.stallId === stallId);
export const minPrice = (stallId: string) => {
  const p = menuForStall(stallId).map((m) => m.price);
  return p.length ? Math.min(...p) : null;
};
export const stallDiets = (stallId: string): Diet[] => {
  const set = new Set(menuForStall(stallId).map((m) => m.diet));
  return Array.from(set);
};
export const discountPct = (o: Offer) => Math.round(((o.originalPrice - o.offerPrice) / o.originalPrice) * 100);
export const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const FESTIVAL_DAYS = [
  { iso: "2027-01-07", label: "Thu 7 Jan", short: "7 Jan", day: 1 },
  { iso: "2027-01-08", label: "Fri 8 Jan", short: "8 Jan", day: 2 },
  { iso: "2027-01-09", label: "Sat 9 Jan", short: "9 Jan", day: 3 },
];

export const offerValidOn = (o: Offer, iso: string) => iso >= o.validFrom && iso <= o.validTo;
export const formatOfferDates = (o: Offer) => {
  const a = Number(o.validFrom.slice(8));
  const b = Number(o.validTo.slice(8));
  return a === b ? `${a} Jan 2027` : `${a}–${b} Jan 2027`;
};

/** Text search over a stall: name, vendor, number, tagline, categories and every dish on its menu. */
export function stallMatches(stall: Stall, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  const hay = [
    stall.name,
    stall.vendor,
    stall.tagline,
    stall.description,
    stallNumber(stall),
    ...stall.categoryIds.map((c) => categoryById(c)?.name ?? ""),
    ...menuForStall(stall.id).map((m) => `${m.name} ${m.section}`),
  ]
    .join(" ")
    .toLowerCase();
  return query.split(/\s+/).every((w) => hay.includes(w));
}
