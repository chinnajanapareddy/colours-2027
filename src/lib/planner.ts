import { EVENT, EVENTS, type FestEvent } from "@/data/events";
import type { PlaceId } from "@/data/places";
import { STALL } from "@/data/stalls";
import { STRANDS, type StrandId } from "@/data/strands";
import { walk } from "./route";
import type { Day } from "./time";

export interface PlanItem {
  /** Compact id used for storage and share links. */
  token: string;
  title: string;
  day: Day;
  start: number;
  end: number;
  strand: StrandId;
  place: PlaceId;
  eventId?: string;
  stallId?: string;
}

const MEAL = 45;
const VISIT = 60;

/**
 * Tokens: "solo" is an event, "flea1@900" is a drop-in visited at 15:00,
 * "~bajji@1.780" is a meal at a stall on day 1 at 13:00.
 */
export function parseToken(token: string): PlanItem | null {
  if (token.startsWith("~")) {
    const m = /^~(\w+)@([123])\.(\d+)$/.exec(token);
    const stall = m && STALL[m[1]];
    if (!m || !stall) return null;
    const start = Number(m[3]);
    return { token, title: stall.name, day: Number(m[2]) as Day, start, end: start + MEAL, strand: "food", place: "food-street", stallId: stall.id };
  }
  const [id, slot] = token.split("@");
  const e = EVENT[id];
  if (!e) return null;
  const start = slot ? Number(slot) : e.start;
  const end = slot ? start + VISIT : e.end;
  return { token, title: e.title, day: e.day, start, end, strand: e.strand, place: e.place, eventId: e.id };
}

export const parsePlan = (tokens: string[]): PlanItem[] =>
  tokens
    .map(parseToken)
    .filter((i): i is PlanItem => i !== null)
    .sort((a, b) => a.day - b.day || a.start - b.start);

export const overlaps = (a: PlanItem, b: PlanItem) => a.token !== b.token && a.day === b.day && a.start < b.end && b.start < a.end;

export const clashesWith = (item: PlanItem, items: PlanItem[]) => items.filter((o) => overlaps(item, o));

const reachable = (a: { end: number; place: PlaceId }, b: { start: number; place: PlaceId }) =>
  a.end + (a.place === b.place ? 0 : walk(a.place, b.place).minutes) <= b.start + 5;

function fits(c: { day: Day; start: number; end: number; place: PlaceId }, items: PlanItem[]) {
  return items.every((o) => o.day !== c.day || reachable(o, c) || reachable(c, o));
}

/** First free slot of a given length inside a window, scanning in quarter hours. */
function freeSlot(day: Day, place: PlaceId, from: number, to: number, length: number, items: PlanItem[]): number | null {
  for (let s = from; s + length <= to; s += 15) if (fits({ day, start: s, end: s + length, place }, items)) return s;
  return null;
}

/** Lunch at about one, sliding earlier or later around whatever is already there. */
const LUNCH_TIMES = [795, 780, 810, 765, 750, 735, 825, 840, 720];
const lunchSlot = (day: Day, items: PlanItem[]) => LUNCH_TIMES.find((s) => fits({ day, start: s, end: s + MEAL, place: "food-street" }, items)) ?? null;

/** Token for adding an event, giving drop-ins a sensible hour of their own. */
export function tokenFor(e: FestEvent, items: PlanItem[]): string {
  if (!e.dropIn) return e.id;
  const slot = freeSlot(e.day, e.place, 14 * 60, e.end, VISIT, items) ?? freeSlot(e.day, e.place, e.start, e.end, VISIT, items);
  return `${e.id}@${slot ?? 15 * 60}`;
}

export function mealToken(stallId: string, day: Day, items: PlanItem[], when: "lunch" | "dinner" | "any" = "any"): string {
  const lunch = lunchSlot(day, items);
  const dinner = freeSlot(day, "food-street", 17 * 60, 20 * 60 + 15, MEAL, items);
  const slot = when === "lunch" ? lunch : when === "dinner" ? dinner : (lunch ?? dinner ?? freeSlot(day, "food-street", 14 * 60, 21 * 60, MEAL, items));
  return `~${stallId}@${day}.${slot ?? 13 * 60}`;
}

export interface Taste {
  likes: StrandId[];
  pace: "easy" | "full";
  veg: boolean;
  days?: Day[];
}

const VEG_STALLS = ["pesarattu", "chaat", "bajji", "sweets", "coffee", "juice"];
const ANY_STALLS = ["biryani", "bajji", "seafood", "rolls", "momo", "pesarattu"];

/**
 * Greedy itinerary: headline shows first, then whatever keeps the mix balanced,
 * always leaving time to walk between places and to eat.
 */
export function buildPlan({ likes, pace, veg, days = [1, 2, 3] }: Taste, keep: string[] = []): string[] {
  const items = parsePlan(keep);
  const seen = new Map<StrandId, number>();
  items.forEach((i) => seen.set(i.strand, (seen.get(i.strand) ?? 0) + 1));
  const stalls = veg ? VEG_STALLS : ANY_STALLS;
  let meals = items.filter((i) => i.stallId).length;

  for (const day of days) {
    const cap = pace === "full" ? 6 : 3;
    const eaten = (from: number, to: number) => items.some((i) => i.day === day && i.strand === "food" && i.start >= from && i.start < to);
    const eat = (slot: number | null) => {
      if (slot !== null) items.push(parseToken(`~${stalls[meals++ % stalls.length]}@${day}.${slot}`)!);
    };

    // Headline events claim their time, then lunch, then everything else.
    const all = EVENTS.filter((e) => e.day === day && likes.includes(e.strand) && !items.some((i) => i.eventId === e.id));
    fill(all.filter((e) => e.headline));
    if (!eaten(12 * 60, 15 * 60)) {
      if (likes.includes("food") && day === 3) fill(all.filter((e) => e.id === "bhojanam"));
      if (!eaten(12 * 60, 15 * 60)) eat(lunchSlot(day, items));
    }
    fill(all.filter((e) => !items.some((i) => i.eventId === e.id)));
    if ((likes.includes("food") || pace === "full") && !eaten(16 * 60, 21 * 60)) eat(freeSlot(day, "food-street", 17 * 60, 20 * 60 + 15, MEAL, items));

    function fill(pool: FestEvent[]) {
      while (pool.length && items.filter((i) => i.day === day && i.eventId).length < cap) {
        const score = (e: FestEvent) =>
          4 / (1 + (seen.get(e.strand) ?? 0)) + (e.headline ? 2.2 : 0) + (e.kind === "Show" ? 0.4 : 0) - (e.dropIn ? 0.6 : 0) - (e.end - e.start) / 600;
        pool.sort((a, b) => score(b) - score(a) || a.start - b.start);
        const next = pool.shift()!;
        const item = parseToken(tokenFor(next, items));
        if (!item || !fits(item, items)) continue;
        items.push(item);
        seen.set(item.strand, (seen.get(item.strand) ?? 0) + 1);
      }
    }
  }
  return items.sort((a, b) => a.day - b.day || a.start - b.start).map((i) => i.token);
}

/** Minutes per strand, in wordmark order. This is what sets the letter widths. */
export function mix(items: PlanItem[]): number[] {
  return STRANDS.map((s) => items.reduce((sum, i) => (i.strand === s.id ? sum + (i.end - i.start) : sum), 0));
}
