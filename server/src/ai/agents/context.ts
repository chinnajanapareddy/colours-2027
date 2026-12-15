import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { festivalCache } from "../../cache/festivalCache.js";
import { supabaseAdminConfigured, supabaseConfigured } from "../../config/env.js";
import { getSupabaseAdmin, getSupabasePublic } from "../../db/supabase.js";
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
    centerLat?: number | null;
    centerLng?: number | null;
    mapZoom?: number;
  };
  categories: Array<{ id: string; name: string; short: string; blurb: string }>;
  stalls: Array<{
    id: string;
    slotId: string;
    slotNumber: string;
    side: string;
    x: number;
    y: number;
    lat?: number | null;
    lng?: number | null;
    name: string;
    vendor: string;
    tagline: string;
    categoryIds: string[];
    featured?: boolean;
    popular?: boolean;
  }>;
  menuItems: Array<{
    id: string;
    stallId: string;
    name: string;
    price: number;
    diet: "veg" | "nonveg";
    section: string;
    description?: string;
    image?: string | null;
    available: boolean;
    popular?: boolean;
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
  }>;
  events: Array<{
    id: string;
    title: string;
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
}

function loadFallbackRaw(): FestivalContextData {
  const localRawPath = path.resolve(__dirname, "../../../data/raw.json");
  const rootRawPath = path.resolve(__dirname, "../../../../src/data/raw.json");
  const rawPath = fs.existsSync(localRawPath) ? localRawPath : rootRawPath;
  const raw = JSON.parse(fs.readFileSync(rawPath, "utf-8"));
  const slotMap = new Map<string, { number: string; side: string; x: number; y: number }>(
    (raw.slots ?? []).map((s: any) => [s.id, { number: s.number, side: s.side, x: s.x, y: s.y }]),
  );

  return {
    festival: raw.festival,
    categories: (raw.categories ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      short: c.short,
      blurb: c.blurb,
    })),
    stalls: (raw.stalls ?? []).map((s: any) => {
      const sl = slotMap.get(s.slotId);
      return {
        id: s.id,
        slotId: s.slotId,
        slotNumber: sl?.number ?? "?",
        side: sl?.side ?? "unknown",
        x: sl?.x ?? 0,
        y: sl?.y ?? 0,
        name: s.name,
        vendor: s.vendor,
        tagline: s.tagline,
        categoryIds: s.categoryIds ?? [],
        featured: s.featured,
        popular: s.popular,
      };
    }),
    menuItems: (raw.menuItems ?? []).map((m: any) => ({
      id: m.id,
      stallId: m.stallId,
      name: m.name,
      price: m.price,
      diet: m.diet,
      section: m.section,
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
    })),
    events: [],
    facilities: [
      {
        id: "main-entrance",
        name: raw.map?.entrance?.label ?? "Main Entrance",
        type: "entrance",
        description: "Primary visitor entry gate on the west side of the festival ground.",
        x: raw.map?.entrance?.x ?? 20,
        y: raw.map?.entrance?.y ?? 360,
        status: "active",
      },
    ],
  };
}

export async function loadFestivalContext(): Promise<FestivalContextData> {
  const cached = festivalCache.get<FestivalContextData>();
  if (cached) return cached;

  if (process.env.NODE_ENV === "test" || (!supabaseConfigured && !supabaseAdminConfigured)) {
    const fallback = loadFallbackRaw();
    festivalCache.set(fallback);
    return fallback;
  }

  try {
    const sb = supabaseAdminConfigured ? getSupabaseAdmin() : getSupabasePublic();
    const [festRes, catRes, stallRes, slotRes, menuRes, offerRes, eventRes, facRes] = await Promise.all([
      sb.from("festival_config").select("*").limit(1).maybeSingle(),
      sb.from("categories").select("id,name,short,blurb").order("sort_order"),
      sb.from("stalls").select("id,slot_id,name,vendor,tagline,category_ids,featured,popular").eq("status", "active"),
      sb.from("map_slots").select("id,number,side,x,y,lat,lng"),
      sb.from("menu_items").select("id,stall_id,name,price,diet,section,description,image,available,popular"),
      sb.from("offers").select("id,stall_id,title,type,description,original_price,offer_price,valid_from,valid_to").eq("approval_status", "approved"),
      sb.from("events").select("id,title,venue,day_iso,start_time,end_time").neq("status", "cancelled"),
      sb.from("facilities").select("id,name,type,description,x,y,lat,lng,status").eq("status", "active"),
    ]);

    if (!festRes.data || !stallRes.data?.length) {
      const fallback = loadFallbackRaw();
      festivalCache.set(fallback);
      return fallback;
    }

    const slotMap = new Map<string, { number: string; side: string; x: number; y: number; lat?: number | null; lng?: number | null }>(
      (slotRes.data ?? []).map((s: any) => [
        s.id,
        { number: s.number, side: s.side, x: s.x, y: s.y, lat: s.lat, lng: s.lng },
      ]),
    );

    const snapshot: FestivalContextData = {
      festival: {
        name: festRes.data.name,
        institution: festRes.data.institution,
        event: festRes.data.event,
        dates: festRes.data.dates,
        startDate: festRes.data.start_date,
        endDate: festRes.data.end_date,
        venue: festRes.data.venue,
        centerLat: festRes.data.center_lat,
        centerLng: festRes.data.center_lng,
        mapZoom: festRes.data.map_zoom,
      },
      categories: (catRes.data ?? []).map((c: any) => ({
        id: c.id,
        name: c.name,
        short: c.short,
        blurb: c.blurb,
      })),
      stalls: (stallRes.data ?? []).map((s: any) => {
        const sl = slotMap.get(s.slot_id);
        return {
          id: s.id,
          slotId: s.slot_id ?? "",
          slotNumber: sl?.number ?? "?",
          side: sl?.side ?? "unknown",
          x: sl?.x ?? 0,
          y: sl?.y ?? 0,
          lat: sl?.lat ?? null,
          lng: sl?.lng ?? null,
          name: s.name,
          vendor: s.vendor,
          tagline: s.tagline,
          categoryIds: s.category_ids ?? [],
          featured: s.featured,
          popular: s.popular,
        };
      }),
      menuItems: (menuRes.data ?? []).map((m: any) => ({
        id: m.id,
        stallId: m.stall_id,
        name: m.name,
        price: Number(m.price),
        diet: m.diet,
        section: m.section,
        description: m.description ?? "",
        image: m.image ?? null,
        available: Boolean(m.available),
        popular: m.popular,
      })),
      offers: (offerRes.data ?? []).map((o: any) => ({
        id: o.id,
        stallId: o.stall_id,
        title: o.title,
        type: o.type,
        description: o.description,
        originalPrice: Number(o.original_price),
        offerPrice: Number(o.offer_price),
        validFrom: o.valid_from,
        validTo: o.valid_to,
      })),
      events: (eventRes.data ?? []).map((e: any) => ({
        id: e.id,
        title: e.title,
        venue: e.venue,
        dayIso: e.day_iso,
        startTime: e.start_time,
        endTime: e.end_time,
      })),
      facilities: (facRes.data ?? []).map((f: any) => ({
        id: f.id,
        name: f.name,
        type: f.type,
        description: f.description,
        x: f.x,
        y: f.y,
        lat: f.lat,
        lng: f.lng,
        status: f.status,
      })),
    };

    festivalCache.set(snapshot);
    return snapshot;
  } catch {
    return loadFallbackRaw();
  }
}

/**
 * Selective retrieval: extracts only relevant records for the specific agent
 * and user query instead of sending the entire database on every request.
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
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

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

  // Score stalls by relevance
  const scoredStalls = full.stalls
    .map((s) => {
      let score = 0;
      if (filters?.selectedStallId === s.id) score += 100;
      if (filters?.foodPreferences?.some((cat) => s.categoryIds.includes(cat))) score += 20;
      if (matchesText(`${s.name} ${s.vendor} ${s.tagline} ${s.side} ${s.slotNumber} ${s.categoryIds.join(" ")}`)) {
        score += 30;
      }
      const stallDishes = menuPool.filter((m) => m.stallId === s.id);
      if (stallDishes.some((m) => matchesText(`${m.name} ${m.section}`))) score += 25;
      if (s.featured || s.popular) score += 5;
      if (stallDishes.length === 0 && agent === "recommend") score -= 10;
      return { stall: s, score };
    })
    .sort((a, b) => b.score - a.score);

  const maxStalls = agent === "map" ? 18 : agent === "dayplan" ? 14 : 10;
  const selectedStalls = scoredStalls.slice(0, maxStalls).map((x) => x.stall);
  const selectedStallIds = new Set(selectedStalls.map((s) => s.id));

  const relevantMenu =
    agent === "map"
      ? [] // Map agent focuses on locations, coordinates, categories, and facilities
      : menuPool
          .filter((m) => selectedStallIds.has(m.stallId))
          .slice(0, agent === "dayplan" ? 45 : 35);

  const relevantOffers =
    agent === "map"
      ? []
      : full.offers.filter((o) => selectedStallIds.has(o.stallId) || matchesText(`${o.title} ${o.description}`));

  const relevantFacilities = agent === "map" || agent === "chat" ? full.facilities : [];
  const relevantEvents = agent === "dayplan" || agent === "chat" ? full.events : [];

  return {
    festival: full.festival,
    categories: full.categories,
    stalls: selectedStalls,
    menuItems: relevantMenu,
    offers: relevantOffers,
    events: relevantEvents,
    facilities: relevantFacilities,
  };
}
