import { z } from "zod";
import { ALL_OFFICIAL_EVENTS } from "../data/officialFestivalData.js";
import { env } from "../config/env.js";
import type { FestivalContextData } from "../ai/agents/context.js";

type FestivalEvent = FestivalContextData["events"][number];
type EventSource = "central-api" | "stale-cache" | "official-fallback";

const OptionalText = z.string().nullable().optional();
const CentralEventSchema = z.object({
  _id: z.string().min(1),
  slug: OptionalText,
  title: z.string().min(1),
  categoryName: OptionalText,
  subcategoryName: OptionalText,
  description: OptionalText,
  status: OptionalText,
  schedule: z.object({
    fromDate: OptionalText,
    startTime: OptionalText,
    endTime: OptionalText,
    regDeadline: OptionalText,
  }).passthrough().nullable().optional(),
  venue: z.union([
    z.string(),
    z.object({ name: OptionalText, address: OptionalText }).passthrough(),
  ]).nullable().optional(),
  participation: z.object({
    type: OptionalText,
    minTeamSize: z.number().nullable().optional(),
    maxTeamSize: z.number().nullable().optional(),
  }).passthrough().nullable().optional(),
  fee: z.object({
    amount: z.number().nullable().optional(),
    currency: OptionalText,
  }).passthrough().nullable().optional(),
  banner: z.object({ url: OptionalText }).passthrough().nullable().optional(),
  rules: z.array(z.string()).nullable().optional(),
}).passthrough();

const CentralEventsResponseSchema = z.object({
  success: z.boolean(),
  data: z.array(z.unknown()),
}).passthrough();

interface CachedEvents {
  events: FestivalEvent[];
  source: EventSource;
  expiresAt: number;
}

const CACHE_DURATION_MS = 60_000;
let cached: CachedEvents | null = null;
let inFlight: Promise<{ events: FestivalEvent[]; source: EventSource }> | null = null;

function mapSection(categoryName: string | null | undefined): FestivalEvent["section"] | null {
  const category = categoryName?.toLowerCase() ?? "";
  if (category.includes("sport")) return "sports";
  if (category.includes("cultural")) return "culturals";
  if (category.includes("creo")) return "creo";
  return null;
}

function plainText(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function formatFee(amount: number | null | undefined, currency: string | null | undefined): string | undefined {
  if (amount === null || amount === undefined) return undefined;
  const code = currency || "INR";
  const value = code === "INR" ? amount / 100 : amount;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value} ${code}`;
  }
}

function formatLocalDateTime(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("day")} ${part("month")} ${part("year")}, ${part("hour")}:${part("minute")} IST`;
}

function centralImageUrl(imagePath: string | null | undefined): string | undefined {
  if (!imagePath || !imagePath.startsWith("/uploads/central_events/")) return undefined;
  const origin = new URL(env.CENTRAL_EVENTS_ASSET_ORIGIN);
  const url = new URL(imagePath, origin);
  return url.origin === origin.origin && url.pathname.startsWith("/uploads/central_events/")
    ? url.href
    : undefined;
}

export function mapCentralEvent(value: unknown): FestivalEvent | null {
  const parsed = CentralEventSchema.safeParse(value);
  if (!parsed.success) return null;
  const event = parsed.data;
  const section = mapSection(event.categoryName);
  if (!section || (event.status && event.status.toUpperCase() !== "PUBLISHED")) return null;

  const schedule = event.schedule;
  const date = schedule?.fromDate ? new Date(schedule.fromDate) : null;
  const dayIso = date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(date)
    : "";
  const startTime = schedule?.startTime?.trim() || "Pending";
  const endTime = schedule?.endTime?.trim() || "Pending";
  const participationType = event.participation?.type?.toUpperCase();
  const teamSize = [event.participation?.minTeamSize, event.participation?.maxTeamSize]
    .filter((size): size is number => typeof size === "number");
  const formattedParticipation = participationType === "TEAM"
    ? `Team${teamSize.length ? ` (${teamSize.join("-")})` : ""}`
    : participationType === "SINGLE"
      ? "Individual"
      : event.participation?.type ?? undefined;
  const venue = typeof event.venue === "string"
    ? event.venue
    : event.venue?.address || event.venue?.name || "Venue to be announced";
  const description = event.description ? plainText(event.description) : undefined;

  return {
    id: event._id,
    slug: event.slug ?? undefined,
    title: event.title.trim(),
    section,
    subGroup: event.subcategoryName || event.categoryName || undefined,
    participationType: formattedParticipation,
    description: description || undefined,
    image: centralImageUrl(event.banner?.url),
    venue,
    dayIso,
    startTime,
    endTime,
    timingConfirmed: Boolean(date && startTime !== "Pending" && endTime !== "Pending"),
    feeInfo: formatFee(event.fee?.amount, event.fee?.currency),
    eligibility: event.rules?.[0] ? plainText(event.rules[0]) : undefined,
    rules: event.rules?.map(plainText).filter(Boolean),
    registrationDeadline: formatLocalDateTime(schedule?.regDeadline),
  };
}

function bundledEvents(): FestivalEvent[] {
  return ALL_OFFICIAL_EVENTS.map((event) => ({ ...event }));
}

async function refreshEvents(): Promise<{ events: FestivalEvent[]; source: EventSource }> {
  try {
    const response = await fetch(env.CENTRAL_EVENTS_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Central events API returned HTTP ${response.status}.`);

    const payload = CentralEventsResponseSchema.safeParse(await response.json());
    if (!payload.success || !payload.data.success) {
      throw new Error("Central events API returned an invalid response.");
    }

    const events = payload.data.data
      .map(mapCentralEvent)
      .filter((event): event is FestivalEvent => event !== null);
    if (!events.length) throw new Error("Central events API returned no usable published events.");

    cached = { events, source: "central-api", expiresAt: Date.now() + CACHE_DURATION_MS };
    return { events, source: "central-api" };
  } catch (error) {
    console.error("Central events refresh failed; using cached or bundled events.", error);
    const events = cached?.events ?? bundledEvents();
    const source = cached ? "stale-cache" : "official-fallback";
    cached = { events, source, expiresAt: Date.now() + CACHE_DURATION_MS };
    return { events, source };
  }
}

export function getCentralEvents(): Promise<{ events: FestivalEvent[]; source: EventSource }> {
  if (env.NODE_ENV === "test") {
    return Promise.resolve({ events: bundledEvents(), source: "official-fallback" });
  }
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve({ events: cached.events, source: cached.source });
  }
  if (!inFlight) {
    inFlight = refreshEvents().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
