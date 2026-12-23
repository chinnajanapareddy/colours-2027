import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { festivalCache } from "../../cache/festivalCache.js";
import { databaseConfigured } from "../../config/env.js";
import {
  ALL_OFFICIAL_CATEGORIES,
  ALL_OFFICIAL_EVENTS,
  OFFICIAL_AUCTION_INFO,
  OFFICIAL_FESTIVAL_INFO,
  OFFICIAL_FOOD_CATEGORIES,
  OFFICIAL_GAME_CATEGORIES,
  PROHIBITED_GAME_NAMES,
  type AllocationStatus,
  type DietType,
  type MainStallCategory,
  type OfficialSection,
} from "../../data/officialFestivalData.js";
import { query } from "../../db/pool.js";
import type { AgentId } from "./prompts.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface FestivalContextData {
  festival: {
    name: string;
    institution: string;
    event: string;
    dates: string;
    startDate: string;
    endDate: string;
    venue: string;
    expectedParticipation: string;
    sections: string[];
    totalStallSlots: number;
    centerLat?: number | null;
    centerLng?: number | null;
    mapZoom?: number;
    auction: typeof OFFICIAL_AUCTION_INFO;
  };
  categories: Array<{
    id: string;
    name: string;
    short: string;
    blurb: string;
    image?: string;
    section: OfficialSection;
    officialNumber?: number;
    isSelectable: boolean;
    isProhibited: boolean;
    isOfficial: boolean;
  }>;
  prohibitedGames: readonly string[];
  stalls: Array<{
    id: string;
    slotId: string;
    slotNumber: string;
    stallNumber: string;
    side: string;
    zone?: string;
    x: number;
    y: number;
    lat?: number | null;
    lng?: number | null;
    coordinatesVerified: boolean;
    name: string;
    vendor: string;
    tagline: string;
    description?: string;
    image?: string;
    logoUrl?: string | null;
    bannerUrl?: string | null;
    accent?: string;
    mainCategory: MainStallCategory;
    subcategoryId?: string | null;
    allocationStatus: AllocationStatus;
    categoryIds: string[];
    gameName?: string | null;
    gameRules?: string | null;
    gameDuration?: string | null;
    gamePrice?: number | null;
    featured?: boolean;
    popular?: boolean;
    status?: string;
  }>;
  menuItems: Array<{
    id: string;
    stallId: string;
    name: string;
    price: number;
    diet: DietType;
    section: string;
    categoryId?: string | null;
    description?: string;
    image?: string | null;
    available: boolean;
    popular?: boolean;
    featured?: boolean;
  }>;
  offers: Array<{
    id: string;
    stallId: string;
    title: string;
    type: string;
    description: string;
    originalPrice: number;
    offerPrice: number;
    validFrom: string;
    validTo: string;
    image?: string;
  }>;
  events: Array<{
    id: string;
    slug?: string;
    title: string;
    description?: string;
    section: "general" | "sports" | "culturals" | "creo";
    subGroup?: string;
    participationType?: string;
    eligibility?: string;
    feeInfo?: string;
    registrationDeadline?: string;
    image?: string;
    rules?: string[];
    timingConfirmed?: boolean;
    venue: string;
    dayIso: string;
    startTime: string;
    endTime: string;
  }>;
  facilities: Array<{
    id: string;
    name: string;
    type: string;
    description: string;
    x?: number | null;
    y?: number | null;
    lat?: number | null;
    lng?: number | null;
    status: string;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    category: string;
    pinned: boolean;
  }>;
  stats: {
    totalStalls: number;
    foodStallsAssigned: number;
    gameStallsAssigned: number;
    pendingAllocations: number;
    officialFoodCategories: number;
    officialGameCategories: number;
    prohibitedGamesCount: number;
    totalEvents: number;
    missingCoordinatesCount: number;
  };
}

function pad3(numStr: string | number): string {
  const digits = String(numStr).replace(/\D/g, "");
  return (digits || "0").padStart(3, "0");
}

function mergeOfficialCategories(
  dbCategories: Array<{
    id: string;
    name: string;
    short: string;
    blurb?: string;
    image?: string;
    section?: OfficialSection;
    official_number?: number;
    is_selectable?: boolean;
    is_prohibited?: boolean;
    is_official?: boolean;
  }>,
): FestivalContextData["categories"] {
  const byId = new Map<string, FestivalContextData["categories"][number]>();

  for (const off of ALL_OFFICIAL_CATEGORIES) {
    byId.set(off.id, {
      id: off.id,
      name: off.name,
      short: off.short,
      blurb: off.blurb,
      image: off.image,
      section: off.section,
      officialNumber: off.officialNumber,
      isSelectable: off.isSelectable,
      isProhibited: off.isProhibited,
      isOfficial: true,
    });
  }

  for (const c of dbCategories) {
    const existing = byId.get(c.id);
    if (existing) {
      byId.set(c.id, {
        ...existing,
        name: c.name || existing.name,
        short: c.short || existing.short,
        blurb: c.blurb || existing.blurb,
        image: c.image || existing.image,
        isSelectable: c.is_prohibited ? false : (c.is_selectable ?? existing.isSelectable),
        isProhibited: c.is_prohibited ?? existing.isProhibited,
      });
    } else {
      byId.set(c.id, {
        id: c.id,
        name: c.name,
        short: c.short,
        blurb: c.blurb ?? "",
        image: c.image,
        section: c.section ?? "food",
        officialNumber: c.official_number,
        isSelectable: c.is_prohibited ? false : (c.is_selectable ?? true),
        isProhibited: c.is_prohibited ?? false,
        isOfficial: c.is_official ?? false,
      });
    }
  }

  return Array.from(byId.values());
}

function normalizeStallsTo152(
  rawStalls: FestivalContextData["stalls"],
  slotsMap: Map<string, { id: string; number: string; side: string; x: number; y: number; lat?: number | null; lng?: number | null; coordinatesVerified?: boolean; zone?: string }>,
): FestivalContextData["stalls"] {
  const byNum = new Map<string, FestivalContextData["stalls"][number]>();
  const usedSlots = new Set<string>();

  for (const s of rawStalls) {
    const num = pad3(s.stallNumber || s.slotNumber || "0");
    if (num !== "000") {
      byNum.set(num, { ...s, stallNumber: num });
    }
    if (s.slotId) usedSlots.add(s.slotId);
  }

  const slotByNum = new Map<string, { id: string; number: string; side: string; x: number; y: number; lat?: number | null; lng?: number | null; coordinatesVerified?: boolean; zone?: string }>();
  for (const sl of slotsMap.values()) {
    slotByNum.set(pad3(sl.number), sl);
  }

  const out: FestivalContextData["stalls"] = [];
  for (let i = 1; i <= 152; i++) {
    const num = pad3(i);
    const existing = byNum.get(num);
    if (existing) {
      out.push(existing);
      continue;
    }

    const sl = slotByNum.get(num);
    const hasVerifiedCoords = Boolean(sl && (sl.coordinatesVerified || /^(T|R|B|L)\d{2}$/.test(sl.id)));
    out.push({
      id: `pending-stall-${num}`,
      slotId: sl?.id ?? `P${num}`,
      slotNumber: sl?.number ?? num,
      stallNumber: num,
      side: sl?.side ?? "pending",
      zone: sl?.zone ?? (i <= 110 ? "food_zone" : "game_zone"),
      x: sl?.x ?? 0,
      y: sl?.y ?? 0,
      lat: sl?.lat ?? null,
      lng: sl?.lng ?? null,
      coordinatesVerified: hasVerifiedCoords,
      name: `Pending Allocation — Stall #${num}`,
      vendor: "Pending Auction Allocation",
      tagline: "Awaiting official auction allocation",
      description: "Reserved ground slot awaiting official COLOURS 2027 auction allocation confirmation.",
      image: "/img/biryani.jpg",
      accent: "#78665A",
      mainCategory: "unassigned",
      subcategoryId: null,
      allocationStatus: "pending_allocation",
      categoryIds: [],
      featured: false,
      popular: false,
      status: "pending",
    });
  }

  return out;
}

function mergeOfficialEvents(dbEvents: FestivalContextData["events"]): FestivalContextData["events"] {
  const byKey = new Map<string, FestivalContextData["events"][number]>();
  for (const e of ALL_OFFICIAL_EVENTS) {
    byKey.set(e.title.toLowerCase(), {
      id: e.id,
      slug: e.id,
      title: e.title,
      description: e.description,
      section: e.section,
      subGroup: e.subGroup,
      participationType: e.participationType,
      eligibility: e.eligibility,
      feeInfo: e.feeInfo,
      timingConfirmed: e.timingConfirmed,
      venue: e.venue,
      dayIso: e.dayIso,
      startTime: e.startTime,
      endTime: e.endTime,
    });
  }
  for (const e of dbEvents) {
    byKey.set(e.title.toLowerCase(), e);
  }
  return Array.from(byKey.values());
}

function computeStats(
  stalls: FestivalContextData["stalls"],
  categories: FestivalContextData["categories"],
  events: FestivalContextData["events"],
): FestivalContextData["stats"] {
  const foodStallsAssigned = stalls.filter((s) => s.allocationStatus === "confirmed" && s.mainCategory === "food").length;
  const gameStallsAssigned = stalls.filter((s) => s.allocationStatus === "confirmed" && s.mainCategory === "games").length;
  const pendingAllocations = stalls.filter((s) => s.allocationStatus !== "confirmed").length;
  const missingCoordinatesCount = stalls.filter((s) => !s.coordinatesVerified).length;

  return {
    totalStalls: stalls.length,
    foodStallsAssigned,
    gameStallsAssigned,
    pendingAllocations,
    officialFoodCategories: categories.filter((c) => c.section === "food" && c.isOfficial).length || OFFICIAL_FOOD_CATEGORIES.length,
    officialGameCategories: categories.filter((c) => c.section === "games" && c.isOfficial).length || OFFICIAL_GAME_CATEGORIES.length,
    prohibitedGamesCount: PROHIBITED_GAME_NAMES.length,
    totalEvents: events.length,
    missingCoordinatesCount,
  };
}

function loadFallbackRaw(): FestivalContextData {
  const localRawPath = path.resolve(__dirname, "../../../data/raw.json");
  const rootRawPath = path.resolve(__dirname, "../../../../src/data/raw.json");
  const rawPath = fs.existsSync(localRawPath) ? localRawPath : rootRawPath;
  const raw = JSON.parse(fs.readFileSync(rawPath, "utf-8"));

  const slotMap = new Map<
    string,
    { id: string; number: string; side: string; x: number; y: number; coordinatesVerified?: boolean; zone?: string }
  >(
    (raw.slots ?? []).map((s: any) => [
      s.id,
      { id: s.id, number: s.number, side: s.side, x: s.x, y: s.y, coordinatesVerified: true, zone: "food_zone" },
    ]),
  );

  const rawStalls: FestivalContextData["stalls"] = (raw.stalls ?? []).map((s: any) => {
    const sl = slotMap.get(s.slotId);
    const num = pad3(sl?.number ?? "0");
    return {
      id: s.id,
      slotId: s.slotId,
      slotNumber: sl?.number ?? "?",
      stallNumber: num,
      side: sl?.side ?? "unknown",
      zone: "food_zone",
      x: sl?.x ?? 0,
      y: sl?.y ?? 0,
      coordinatesVerified: Boolean(sl),
      name: s.name,
      vendor: s.vendor,
      tagline: s.tagline,
      description: s.description,
      image: s.image,
      accent: s.accent,
      mainCategory: "food",
      subcategoryId: null,
      allocationStatus: "confirmed",
      categoryIds: s.categoryIds ?? [],
      featured: s.featured,
      popular: s.popular,
      status: "active",
    };
  });

  const stalls = normalizeStallsTo152(rawStalls, slotMap);
  const categories = mergeOfficialCategories(raw.categories ?? []);
  const events = mergeOfficialEvents([]);

  return {
    festival: {
      ...OFFICIAL_FESTIVAL_INFO,
      centerLat: raw.festival?.centerLat ?? null,
      centerLng: raw.festival?.centerLng ?? null,
      mapZoom: raw.festival?.mapZoom ?? 17,
      auction: OFFICIAL_AUCTION_INFO,
    },
    categories,
    prohibitedGames: PROHIBITED_GAME_NAMES,
    stalls,
    menuItems: (raw.menuItems ?? []).map((m: any) => ({
      id: m.id,
      stallId: m.stallId,
      name: m.name,
      price: m.price,
      diet: m.diet,
      section: m.section,
      description: m.description,
      available: Boolean(m.available),
      popular: m.popular,
    })),
    offers: (raw.offers ?? []).map((o: any) => ({
      id: o.id,
      stallId: o.stallId,
      title: o.title,
      type: o.type,
      description: o.description,
      originalPrice: o.originalPrice,
      offerPrice: o.offerPrice,
      validFrom: o.validFrom,
      validTo: o.validTo,
      image: o.image,
    })),
    events,
    facilities: [
      {
        id: "main-entrance",
        name: raw.map?.entrance?.label ?? "Main Entrance",
        type: "entrance",
        description:
          "COLOURS '27 Main Entrance Archway at the Front / Bottom Center of Aditya University festival ground (open central field with 152 stalls arranged 38 Top, 38 Bottom, 38 Left, 38 Right).",
        x: 512,
        y: 516,
        status: "active",
      },
    ],
    announcements: [
      {
        id: "auction-notice",
        title: "COLOURS 2027 Fete Food & Game Stall Auctions",
        body: "16 and 17 December 2026 at Abdul Kalam Bhavan Seminar Hall. Participation deposit ₹10,000 per auction.",
        category: "auction",
        pinned: true,
      },
    ],
    stats: computeStats(stalls, categories, events),
  };
}

export async function loadFestivalContext(): Promise<FestivalContextData> {
  const cached = festivalCache.get<FestivalContextData>();
  if (cached) return cached;

  if (process.env.NODE_ENV === "test") {
    const fallback = loadFallbackRaw();
    festivalCache.set(fallback);
    return fallback;
  }
  if (!databaseConfigured) throw new Error("DATABASE_URL is not configured.");

  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const datePart = (type: string) => dateParts.find((part) => part.type === type)?.value ?? "";
  const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
  const [festRes, catRes, stallRes, slotRes, menuRes, offerRes, eventRes, facRes, annRes] = await Promise.all([
    query("SELECT * FROM festival_config ORDER BY id LIMIT 1"),
    query<{
      id: string;
      name: string;
      short: string;
      blurb?: string;
      image?: string;
      section?: OfficialSection;
      official_number?: number;
      is_selectable?: boolean;
      is_prohibited?: boolean;
      is_official?: boolean;
    }>("SELECT * FROM categories ORDER BY sort_order"),
    query("SELECT * FROM stalls WHERE status = ANY($1::text[])", [["active", "pending"]]),
    query("SELECT * FROM map_slots ORDER BY number"),
    query("SELECT * FROM menu_items"),
    query("SELECT * FROM offers WHERE approval_status = 'approved' AND valid_to >= $1", [today]),
    query("SELECT * FROM events WHERE status <> 'cancelled'"),
    query("SELECT * FROM facilities WHERE status = 'active'"),
    query("SELECT * FROM festival_announcements WHERE active = true ORDER BY pinned DESC"),
  ]);
  const festival = festRes.rows[0];
  if (!festival || !stallRes.rows.length) {
      const fallback = loadFallbackRaw();
      festivalCache.set(fallback);
      return fallback;
  }

    const slotMap = new Map<
      string,
      { id: string; number: string; side: string; x: number; y: number; lat?: number | null; lng?: number | null; coordinatesVerified?: boolean; zone?: string }
    >(
      slotRes.rows.map((s: any) => [
        s.id,
        {
          id: s.id,
          number: s.number,
          side: s.side,
          x: s.x,
          y: s.y,
          lat: s.lat,
          lng: s.lng,
          coordinatesVerified: s.coordinates_verified ?? /^(T|R|B|L)\d{2}$/.test(s.id),
          zone: s.zone ?? "food_zone",
        },
      ]),
    );

    const dbStalls: FestivalContextData["stalls"] = stallRes.rows.map((s: any) => {
      const sl = slotMap.get(s.slot_id);
      const isPending = s.allocation_status === "pending_allocation" || s.status === "pending";
      const num = pad3(s.stall_number ?? sl?.number ?? "0");
      return {
        id: s.id,
        slotId: s.slot_id ?? "",
        slotNumber: sl?.number ?? s.stall_number ?? "?",
        stallNumber: num,
        side: sl?.side ?? "pending",
        zone: sl?.zone ?? (s.main_category === "games" ? "game_zone" : "food_zone"),
        x: sl?.x ?? 0,
        y: sl?.y ?? 0,
        lat: sl?.lat ?? null,
        lng: sl?.lng ?? null,
        coordinatesVerified: Boolean(s.coordinates_verified ?? sl?.coordinatesVerified ?? false),
        name: s.name,
        vendor: s.vendor,
        tagline: s.tagline ?? "",
        description: s.description ?? "",
        image: s.image ?? "/img/biryani.jpg",
        logoUrl: s.logo_url ?? null,
        bannerUrl: s.banner_url ?? null,
        accent: s.accent ?? "#F97316",
        mainCategory: (s.main_category as MainStallCategory) ?? (isPending ? "unassigned" : "food"),
        subcategoryId: s.subcategory_id ?? null,
        allocationStatus: (s.allocation_status as AllocationStatus) ?? (isPending ? "pending_allocation" : "confirmed"),
        categoryIds: s.category_ids ?? [],
        gameName: s.game_name ?? null,
        gameRules: s.game_rules ?? null,
        gameDuration: s.game_duration ?? null,
        gamePrice: s.game_price != null ? Number(s.game_price) : null,
        featured: Boolean(s.featured),
        popular: Boolean(s.popular),
        status: s.status ?? "active",
      };
    });

    const stalls = normalizeStallsTo152(dbStalls, slotMap);
    const categories = mergeOfficialCategories(catRes.rows);
    const dbEvents: FestivalContextData["events"] = eventRes.rows.map((e: any) => ({
      id: e.id,
      slug: e.slug ?? undefined,
      title: e.title,
      description: e.description ?? "",
      section: (e.section as FestivalContextData["events"][number]["section"]) ?? "general",
      subGroup: e.sub_group ?? "",
      participationType: e.participation_type ?? "",
      eligibility: e.eligibility ?? "",
      feeInfo: e.fee_info ?? "Pending confirmation",
      timingConfirmed: Boolean(e.timing_confirmed),
      venue: e.venue ?? "Aditya University Campus",
      dayIso: e.day_iso,
      startTime: e.start_time,
      endTime: e.end_time,
    }));
    const events = mergeOfficialEvents(dbEvents);

    const announcements =
      annRes.rows.length
        ? annRes.rows.map((a: any) => ({
            id: a.id,
            title: a.title,
            body: a.body,
            category: a.category,
            pinned: Boolean(a.pinned),
          }))
        : [
            {
              id: "auction-notice",
              title: "COLOURS 2027 Fete Food & Game Stall Auctions",
              body: "16 and 17 December 2026 at Abdul Kalam Bhavan Seminar Hall. Participation deposit ₹10,000 per auction.",
              category: "auction",
              pinned: true,
            },
          ];

    const snapshot: FestivalContextData = {
      festival: {
        name: festival.name || OFFICIAL_FESTIVAL_INFO.name,
        institution: festival.institution || OFFICIAL_FESTIVAL_INFO.institution,
        event: festival.event || OFFICIAL_FESTIVAL_INFO.event,
        dates: festival.dates || OFFICIAL_FESTIVAL_INFO.dates,
        startDate: festival.start_date || OFFICIAL_FESTIVAL_INFO.startDate,
        endDate: festival.end_date || OFFICIAL_FESTIVAL_INFO.endDate,
        venue: festival.venue || OFFICIAL_FESTIVAL_INFO.venue,
        expectedParticipation: festival.expected_participation || OFFICIAL_FESTIVAL_INFO.expectedParticipation,
        sections: OFFICIAL_FESTIVAL_INFO.sections,
        totalStallSlots: 152,
        centerLat: festival.center_lat,
        centerLng: festival.center_lng,
        mapZoom: festival.map_zoom,
        auction: OFFICIAL_AUCTION_INFO,
      },
      categories,
      prohibitedGames: PROHIBITED_GAME_NAMES,
      stalls,
      menuItems: menuRes.rows.map((m: any) => ({
        id: m.id,
        stallId: m.stall_id,
        name: m.name,
        price: Number(m.price),
        diet: (m.diet as DietType) ?? "veg",
        section: m.section,
        categoryId: m.category_id ?? null,
        description: m.description ?? "",
        image: m.image ?? null,
        available: Boolean(m.available),
        popular: Boolean(m.popular),
        featured: Boolean(m.featured),
      })),
      offers: offerRes.rows.map((o: any) => ({
        id: o.id,
        stallId: o.stall_id,
        title: o.title,
        type: o.type,
        description: o.description,
        originalPrice: Number(o.original_price),
        offerPrice: Number(o.offer_price),
        validFrom: o.valid_from,
        validTo: o.valid_to,
        image: o.image,
      })),
      events,
      facilities: facRes.rows.map((f: any) => ({
        id: f.id,
        name: f.name,
        type: f.type,
        description:
          f.id === "main-entrance" || f.type === "entrance"
            ? "COLOURS '27 Main Entrance Archway at the Front / Bottom Center of the rectangular Aditya University festival ground (open central ground, 152 stalls arranged 38 per side: Top, Bottom, Left, Right)."
            : f.description,
        x: f.id === "main-entrance" || f.type === "entrance" ? 512 : f.x,
        y: f.id === "main-entrance" || f.type === "entrance" ? 516 : f.y,
        lat: f.lat,
        lng: f.lng,
        status: f.status,
      })),
      announcements,
      stats: computeStats(stalls, categories, events),
    };

    festivalCache.set(snapshot);
    return snapshot;
}

/**
 * Selective retrieval across all 152 stalls, 45 Food + 25 Game categories,
 * Sports/Culturals/Creo events, and official auction rules.
 */
export function retrieveRelevantContext(
  full: FestivalContextData,
  agent: AgentId,
  query: string,
  filters?: {
    budget?: number | null;
    diet?: "veg" | "nonveg" | "any";
    selectedStallId?: string | null;
    foodPreferences?: string[];
  },
): FestivalContextData {
  const lowerQuery = query.toLowerCase();
  const tokens = lowerQuery
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  const numericTokens = lowerQuery.match(/\d+/g)?.map((n) => n.padStart(3, "0")) ?? [];

  const matchesText = (hay: string) => {
    if (tokens.length === 0) return false;
    const lower = hay.toLowerCase();
    return tokens.some((t) => lower.includes(t));
  };

  let menuPool = full.menuItems.filter((m) => m.available);
  if (filters?.diet && filters.diet !== "any") {
    menuPool = menuPool.filter((m) => m.diet === filters.diet);
  }
  if (filters?.budget && filters.budget > 0) {
    menuPool = menuPool.filter((m) => m.price <= filters.budget!);
  }

  const wantsGames = /\b(game|games|scary|vr|ar|archery|dart|jukebox|tattoo|shoot|ping pong|biking|prohibit|dice|cards)\b/i.test(lowerQuery);

  const scoredStalls = full.stalls
    .map((s) => {
      let score = 0;
      if (filters?.selectedStallId === s.id) score += 200;
      if (numericTokens.includes(s.stallNumber) || numericTokens.includes(pad3(s.slotNumber))) score += 250;
      if (s.allocationStatus === "confirmed") score += 25;
      else score -= 15; // prioritize confirmed allocations unless exact stall # queried

      if (wantsGames && s.mainCategory === "games") score += 45;
      if (!wantsGames && s.mainCategory === "food") score += 10;
      if (filters?.foodPreferences?.some((cat) => s.categoryIds.includes(cat))) score += 25;

      const hay = `${s.id} ${s.stallNumber} ${s.slotNumber} ${s.name} ${s.vendor} ${s.tagline} ${s.mainCategory} ${s.subcategoryId ?? ""} ${s.gameName ?? ""} ${s.side} ${s.categoryIds.join(" ")}`;
      if (matchesText(hay)) score += 40;

      const stallDishes = menuPool.filter((m) => m.stallId === s.id);
      if (stallDishes.some((m) => matchesText(`${m.name} ${m.section} ${m.description ?? ""}`))) score += 35;
      if (s.featured || s.popular) score += 6;
      if (stallDishes.length === 0 && agent === "recommend" && s.mainCategory !== "food") score -= 20;
      return { stall: s, score };
    })
    .sort((a, b) => b.score - a.score);

  const maxStalls = agent === "map" ? 22 : agent === "dayplan" ? 18 : 14;
  const selectedStalls = scoredStalls.slice(0, maxStalls).map((x) => x.stall);
  const selectedStallIds = new Set(selectedStalls.map((s) => s.id));

  const relevantMenu =
    agent === "map"
      ? []
      : menuPool.filter((m) => selectedStallIds.has(m.stallId)).slice(0, agent === "dayplan" ? 45 : 38);

  const relevantOffers =
    agent === "map"
      ? []
      : full.offers.filter((o) => selectedStallIds.has(o.stallId) || matchesText(`${o.title} ${o.description}`));

  const relevantFacilities = agent === "map" || agent === "chat" ? full.facilities : [];

  const relevantEvents =
    agent === "dayplan" || agent === "chat"
      ? full.events
          .filter((e) => {
            if (agent === "dayplan") return true;
            return (
              e.section === "general" ||
              matchesText(`${e.title} ${e.section} ${e.subGroup ?? ""} ${e.participationType ?? ""}`) ||
              /sport|cultural|creo|event|competition|schedule|dance|singing|football|chess|fashion/i.test(lowerQuery)
            );
          })
          .slice(0, agent === "dayplan" ? 30 : 25)
      : [];

  return {
    festival: full.festival,
    categories: full.categories,
    prohibitedGames: full.prohibitedGames,
    stalls: selectedStalls,
    menuItems: relevantMenu,
    offers: relevantOffers,
    events: relevantEvents,
    facilities: relevantFacilities,
    announcements: full.announcements,
    stats: full.stats,
  };
}
