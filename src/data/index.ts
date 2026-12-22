import raw from "./raw.json";
import {
  OFFICIAL_AUCTION_INFO,
  OFFICIAL_CREO_EVENTS,
  OFFICIAL_CULTURAL_EVENTS,
  OFFICIAL_FESTIVAL_INFO,
  OFFICIAL_FOOD_CATEGORIES,
  OFFICIAL_GAME_CATEGORIES,
  OFFICIAL_SPORTS_EVENTS,
  PROHIBITED_GAME_NAMES,
  type AllocationStatus,
  type AnnouncementItem,
  type DietType,
  type MainStallCategory,
  type OfficialCategorySeed,
  type OfficialEventItem,
  type OfficialSection,
} from "./officialFestival";

import biryani from "@/assets/food/biryani.jpg";
import momos from "@/assets/food/momos.jpg";
import dosa from "@/assets/food/dosa.jpg";
import chaat from "@/assets/food/chaat.jpg";
import pizza from "@/assets/food/pizza.jpg";
import rolls from "@/assets/food/rolls.jpg";
import desserts from "@/assets/food/desserts.jpg";
import drinks from "@/assets/food/drinks.jpg";

export const DATA_VERIFIED = false;

export type Diet = DietType;
export type { AllocationStatus, AnnouncementItem, MainStallCategory, OfficialEventItem, OfficialSection };

export interface Category {
  id: string;
  name: string;
  short: string;
  image: string;
  blurb: string;
  section?: OfficialSection;
  officialNumber?: number;
  isSelectable?: boolean;
  isProhibited?: boolean;
  isOfficial?: boolean;
}

export interface Stall {
  id: string;
  slotId: string;
  stallNumber?: string;
  name: string;
  vendor: string;
  tagline: string;
  description: string;
  categoryIds: string[];
  image: string;
  accent: string;
  featured?: boolean;
  popular?: boolean;
  mainCategory?: MainStallCategory;
  subcategoryId?: string | null;
  allocationStatus?: AllocationStatus;
  gameName?: string | null;
  gameRules?: string | null;
  gameDuration?: string | null;
  gamePrice?: number | null;
  coordinatesVerified?: boolean;
  side?: string;
  zone?: string;
  status?: string;
}

export interface Slot {
  id: string;
  number: string;
  stallNumber?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  lat?: number | null;
  lng?: number | null;
  side: "top" | "right" | "bottom" | "left" | "pending";
  zone?: string;
  coordinatesVerified?: boolean;
  availability: "available" | "occupied" | "reserved";
  stallId?: string;
  mainCategory?: MainStallCategory;
  allocationStatus?: AllocationStatus;
}

export interface MenuItem {
  id: string;
  stallId: string;
  name: string;
  price: number;
  diet: Diet;
  section: string;
  categoryId?: string | null;
  description: string;
  image?: string | null;
  available: boolean;
  popular?: boolean;
  featured?: boolean;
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
const img = (p?: string | null) => (!p ? biryani : p.startsWith("http") || p.startsWith("data:") ? p : IMG[p] ?? biryani);

export const festival = {
  ...raw.festival,
  ...OFFICIAL_FESTIVAL_INFO,
};
export const auctionInfo = OFFICIAL_AUCTION_INFO;
export const prohibitedGames = PROHIBITED_GAME_NAMES;

const legacyCategories: Category[] = raw.categories.map((c) => ({
  ...c,
  image: img(c.image),
  section: "food" as OfficialSection,
  isSelectable: true,
  isProhibited: false,
  isOfficial: false,
}));

const mapOfficialCat = (c: OfficialCategorySeed): Category => ({
  id: c.id,
  name: c.name,
  short: c.short,
  image: img(c.image),
  blurb: c.blurb,
  section: c.section,
  officialNumber: c.officialNumber,
  isSelectable: c.isSelectable,
  isProhibited: c.isProhibited,
  isOfficial: true,
});

export const categories: Category[] = [
  ...OFFICIAL_FOOD_CATEGORIES.map(mapOfficialCat),
  ...OFFICIAL_GAME_CATEGORIES.map(mapOfficialCat),
  ...legacyCategories,
];

function buildInitialSlots(): Slot[] {
  const base = (raw.slots as Slot[]).map((s) => ({
    ...s,
    stallNumber: s.number.padStart(3, "0"),
    coordinatesVerified: true,
    zone: "food_zone",
  }));
  for (let i = 39; i <= 152; i++) {
    const pad3 = String(i).padStart(3, "0");
    base.push({
      id: `P${pad3}`,
      number: pad3,
      stallNumber: pad3,
      x: 0,
      y: 0,
      width: 54,
      height: 46,
      side: "pending",
      zone: i <= 110 ? "food_zone" : "game_zone",
      coordinatesVerified: false,
      availability: "available",
      stallId: `pending-stall-${pad3}`,
      mainCategory: "unassigned",
      allocationStatus: "pending_allocation",
    });
  }
  return base;
}

export const slots: Slot[] = buildInitialSlots();

function buildInitialStalls(): Stall[] {
  const slotMap = new Map(slots.map((s) => [s.id, s]));
  const existing: Stall[] = raw.stalls.map((s) => {
    const sl = slotMap.get(s.slotId);
    const num = (sl?.number ?? "000").padStart(3, "0");
    return {
      ...s,
      stallNumber: num,
      image: img(s.image),
      mainCategory: "food",
      allocationStatus: "confirmed",
      coordinatesVerified: Boolean(sl?.coordinatesVerified),
      side: sl?.side,
      zone: "food_zone",
      status: "active",
    };
  });
  const occupiedNums = new Set(existing.map((s) => s.stallNumber));
  for (let i = 1; i <= 152; i++) {
    const num = String(i).padStart(3, "0");
    if (occupiedNums.has(num)) continue;
    const sl = slots.find((x) => (x.stallNumber ?? x.number.padStart(3, "0")) === num);
    if (sl && !sl.stallId) sl.stallId = `pending-stall-${num}`;
    existing.push({
      id: `pending-stall-${num}`,
      slotId: sl?.id ?? `P${num}`,
      stallNumber: num,
      name: `Pending Allocation — Stall #${num}`,
      vendor: "Pending Auction Allocation",
      tagline: "Awaiting official auction allocation",
      description: "Reserved ground slot awaiting official COLOURS 2027 auction allocation confirmation.",
      categoryIds: [],
      image: biryani,
      accent: "#78665A",
      mainCategory: "unassigned",
      subcategoryId: null,
      allocationStatus: "pending_allocation",
      coordinatesVerified: Boolean(sl?.coordinatesVerified),
      side: sl?.side ?? "pending",
      zone: sl?.zone ?? (i <= 110 ? "food_zone" : "game_zone"),
      status: "pending",
    });
  }
  return existing.sort((a, b) => Number(a.stallNumber ?? 0) - Number(b.stallNumber ?? 0));
}

export const stalls: Stall[] = buildInitialStalls();
export const menuItems: MenuItem[] = raw.menuItems.map((m) => ({ ...m, diet: m.diet as Diet }));
export const offers: Offer[] = raw.offers.map((o) => ({ ...o, image: img(o.image) }));
export const events: OfficialEventItem[] = [
  ...OFFICIAL_SPORTS_EVENTS,
  ...OFFICIAL_CULTURAL_EVENTS,
  ...OFFICIAL_CREO_EVENTS,
];
export const announcements: AnnouncementItem[] = [
  {
    id: "auction-notice",
    title: "COLOURS 2027 Fete Food & Game Stall Auctions",
    body: "16 and 17 December 2026 at Abdul Kalam Bhavan Seminar Hall. ₹10,000 deposit per auction; 80% bid within 2 days and 20% by 28 Dec 2026 at Cotton Bhavan Cash Counter.",
    category: "auction",
    pinned: true,
  },
];
export const groundMap = raw.map as GroundMapData;

let syncPromise: Promise<void> | null = null;
let latestSyncRequest = 0;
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
  const base = (
    import.meta.env.VITE_COLOURS_AI_URL?.trim() ||
    (import.meta.env.DEV ? "http://localhost:4000" : "")
  ).replace(/\/+$/, "");
  if (syncPromise && !force) return syncPromise;

  const requestId = ++latestSyncRequest;
  const request = fetch(`${base}/api/festival`, { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error(`Festival API request failed (${response.status}).`);
      return response.json();
    })
    .then((data) => {
      if (requestId !== latestSyncRequest) return;
      if (!data || typeof data !== "object") return;
      if (Array.isArray(data.categories)) {
        categories.splice(
          0,
          categories.length,
          ...data.categories.map((c: any) => ({
            ...c,
            image: img(c.image),
          })),
        );
      }
      if (Array.isArray(data.stalls)) {
        const existingById = new Map(stalls.map((s) => [s.id, s]));
        const nextStalls: Stall[] = data.stalls.map((s: any) => ({
          ...(existingById.get(s.id) ?? {}),
          ...s,
          image: img(s.image ?? existingById.get(s.id)?.image ?? "/img/biryani.jpg"),
          accent: s.accent ?? existingById.get(s.id)?.accent ?? "#8A574B",
          description: s.description ?? existingById.get(s.id)?.description ?? s.tagline ?? "",
        }));
        stalls.splice(0, stalls.length, ...nextStalls);

        // Keep slots synced with stall locations & allocation statuses
        const slotByIdMap = new Map(slots.map((sl) => [sl.id, sl]));
        const syncedSlots: Slot[] = nextStalls.map((st) => {
          const prev = slotByIdMap.get(st.slotId);
          return {
            id: st.slotId || prev?.id || `P${st.stallNumber ?? "000"}`,
            number: st.slotId ? (prev?.number ?? String(Number(st.stallNumber ?? 0)).padStart(2, "0")) : (st.stallNumber ?? "000"),
            stallNumber: st.stallNumber,
            x: (st as any).x ?? prev?.x ?? 0,
            y: (st as any).y ?? prev?.y ?? 0,
            width: prev?.width ?? 54,
            height: prev?.height ?? 46,
            lat: (st as any).lat ?? prev?.lat ?? null,
            lng: (st as any).lng ?? prev?.lng ?? null,
            side: ((st.side ?? prev?.side ?? "pending") as Slot["side"]),
            zone: st.zone ?? prev?.zone ?? (st.mainCategory === "games" ? "game_zone" : "food_zone"),
            coordinatesVerified: st.coordinatesVerified ?? prev?.coordinatesVerified ?? false,
            availability: st.allocationStatus === "confirmed" ? "occupied" : "available",
            stallId: st.id,
            mainCategory: st.mainCategory,
            allocationStatus: st.allocationStatus,
          };
        });
        slots.splice(0, slots.length, ...syncedSlots);
      }
      if (Array.isArray(data.menuItems)) {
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
      if (Array.isArray(data.offers)) {
        offers.splice(
          0,
          offers.length,
          ...data.offers.map((o: any) => ({
            ...o,
            image: img(o.image ?? "/img/biryani.jpg"),
          })),
        );
      }
      if (Array.isArray(data.events)) {
        events.splice(0, events.length, ...data.events);
      }
      if (Array.isArray(data.announcements)) {
        announcements.splice(0, announcements.length, ...data.announcements);
      }
      dataVersion += 1;
      listeners.forEach((fn) => fn());
    })
    .catch((error: unknown) => {
      console.error("Festival data sync failed; keeping the bundled festival data.", error);
    });

  syncPromise = request;
  return request.finally(() => {
    if (syncPromise === request) syncPromise = null;
  });
}

export const CATEGORY_COLOURS: Record<string, { bg: string; fg: string; hex: string }> = {
  biryani: { bg: "bg-[#681B2C]", fg: "text-white", hex: "#681B2C" },
  momos: { bg: "bg-[#8A574B]", fg: "text-white", hex: "#8A574B" },
  "south-indian": { bg: "bg-[#F3EEE6]", fg: "text-[#191615]", hex: "#F3EEE6" },
  chaat: { bg: "bg-[#681B2C]", fg: "text-white", hex: "#681B2C" },
  "fast-food": { bg: "bg-[#8A574B]", fg: "text-white", hex: "#8A574B" },
  rolls: { bg: "bg-[#4F1220]", fg: "text-white", hex: "#4F1220" },
  desserts: { bg: "bg-[#F3EEE6]", fg: "text-[#191615]", hex: "#F3EEE6" },
  beverages: { bg: "bg-[#8A574B]", fg: "text-white", hex: "#8A574B" },
  games: { bg: "bg-[#681B2C]", fg: "text-white", hex: "#681B2C" },
  pending: { bg: "bg-[#817873]", fg: "text-white", hex: "#817873" },
};

export const stallById = (id: string) => stalls.find((s) => s.id === id || s.stallNumber === id.padStart(3, "0"));
export const categoryById = (id: string) => categories.find((c) => c.id === id);
export const slotById = (id: string) => slots.find((s) => s.id === id);
export const slotForStall = (stallId: string) => slots.find((s) => s.stallId === stallId);
export const stallNumber = (stall: Stall) => stall.stallNumber ?? slotById(stall.slotId)?.number ?? "–";
export const officialFoodCategories = () => categories.filter((c) => c.section === "food" && c.isOfficial);
export const officialGameCategories = () => categories.filter((c) => c.section === "games" && c.isOfficial && !c.isProhibited);
export const confirmedStalls = () => stalls.filter((s) => s.allocationStatus !== "pending_allocation" && s.status !== "pending");
export const pendingStalls = () => stalls.filter((s) => s.allocationStatus === "pending_allocation" || s.status === "pending");
export const menuForStall = (stallId: string) => menuItems.filter((m) => m.stallId === stallId);
export const offersForStall = (stallId: string) => offers.filter((o) => o.stallId === stallId);
export const minPrice = (stallId: string) => {
  const st = stallById(stallId);
  if (st?.mainCategory === "games" && st.gamePrice != null) return st.gamePrice;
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

export function stallMatches(stall: Stall, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  const hay = [
    stall.name,
    stall.vendor,
    stall.tagline,
    stall.description,
    stallNumber(stall),
    stall.mainCategory ?? "",
    stall.gameName ?? "",
    stall.subcategoryId ? (categoryById(stall.subcategoryId)?.name ?? "") : "",
    ...stall.categoryIds.map((c) => categoryById(c)?.name ?? ""),
    ...menuForStall(stall.id).map((m) => `${m.name} ${m.section}`),
  ]
    .join(" ")
    .toLowerCase();
  return query.split(/\s+/).every((w) => hay.includes(w));
}
