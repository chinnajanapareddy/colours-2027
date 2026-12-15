import { menuItems, offersForStall, offerValidOn, stallById, type Diet, type MenuItem } from "@/data";
import { addMinutes, toMinutes, type PlanItem } from "./plan";

/**
 * Rules-based "starter draft" builder.
 * This is NOT the Day Plan Agent. It sorts the festival's own (sample) menu data by simple
 * rules — time of day, diet, budget, categories — so visitors can see a timeline while the
 * AI backend is not connected. The UI labels its output accordingly.
 */

export interface DraftOptions {
  date: string;
  arrive: string;
  depart: string;
  budgetPerPerson: number | null;
  groupSize: number;
  diet: "any" | Diet;
  foodPreferences: string[]; // category ids
  activityPreferences: string[]; // "offers" | "popular" | "sweet" | "sip" | "sharing"
  seed: number;
}

const STOP_MIN = 30;
const GAP_MIN = 15;

function rng(seed: number) {
  let a = seed + 0x6d2b79f5;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mealFor(minutes: number): { label: string; cats: string[] } {
  const h = minutes / 60;
  if (h < 11) return { label: "Breakfast bite", cats: ["south-indian", "beverages"] };
  if (h < 15) return { label: "Lunch", cats: ["biryani", "rolls", "south-indian"] };
  if (h < 18) return { label: "Snack break", cats: ["chaat", "momos", "beverages"] };
  if (h < 21) return { label: "Dinner", cats: ["fast-food", "biryani", "momos", "rolls"] };
  return { label: "Late-night treat", cats: ["desserts", "beverages"] };
}

export function buildDraft(o: DraftOptions): Omit<PlanItem, "id">[] {
  const rand = rng(o.seed);
  const start = toMinutes(o.arrive);
  const end = toMinutes(o.depart);
  const window = Math.max(0, end - start);
  const count = Math.max(1, Math.min(6, Math.floor((window + GAP_MIN) / (STOP_MIN + GAP_MIN))));
  const wants = (k: string) => o.activityPreferences.includes(k);

  const pool = menuItems.filter((m) => m.available && (o.diet === "any" || m.diet === o.diet));
  const used = new Set<string>();
  let remaining = o.budgetPerPerson ?? Infinity;
  const out: Omit<PlanItem, "id">[] = [];

  const score = (m: MenuItem, cats: string[]) => {
    const st = stallById(m.stallId)!;
    let s = rand() * 2;
    if (st.categoryIds.some((c) => cats.includes(c))) s += 3;
    if (o.foodPreferences.length && st.categoryIds.some((c) => o.foodPreferences.includes(c))) s += 2.5;
    if (m.popular && (wants("popular") || true)) s += wants("popular") ? 2.5 : 0.8;
    if (wants("offers") && offersForStall(st.id).some((x) => offerValidOn(x, o.date))) s += 2.5;
    return s;
  };

  for (let i = 0; i < count; i++) {
    const at = start + i * (STOP_MIN + GAP_MIN);
    if (at + STOP_MIN > end && i > 0) break;
    let { label, cats } = mealFor(at);
    // honour sweet / sip preferences on the final stops
    if (i === count - 1 && wants("sweet")) {
      cats = ["desserts"];
      label = "Sweet finish";
    } else if (i === count - 2 && wants("sip") && count > 2) {
      cats = ["beverages"];
      label = "Sip & chill";
    }
    const stopsLeft = count - i;
    const cap = remaining === Infinity ? Infinity : Math.max(30, (remaining / stopsLeft) * 1.5);
    let cands = pool.filter((m) => !used.has(m.stallId) && m.price <= cap);
    const inCat = cands.filter((m) => stallById(m.stallId)!.categoryIds.some((c) => cats.includes(c)));
    if (inCat.length) cands = inCat;
    if (!cands.length) cands = pool.filter((m) => !used.has(m.stallId));
    if (!cands.length) break;
    cands.sort((a, b) => score(b, cats) - score(a, cats));
    const pick = cands[0];
    used.add(pick.stallId);
    remaining -= pick.price;
    const offer = offersForStall(pick.stallId).find((x) => offerValidOn(x, o.date));
    out.push({
      time: addMinutes("00:00", at),
      activity: label,
      stallId: pick.stallId,
      dishName: pick.name,
      costPerPerson: pick.price,
      durationMin: STOP_MIN,
      offerId: offer?.id,
    });
  }
  return out;
}
