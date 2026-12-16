import type { AICapability } from "../types.js";
import type { FestivalContextData } from "./context.js";

export type AgentId = "chat" | "recommend" | "map" | "dayplan";

export interface AgentTaskProfile {
  capability: AICapability;
  preferredProviders: string[];
  jsonMode: boolean;
  temperature: number;
}

export const AGENT_TASK_PROFILES: Record<AgentId, AgentTaskProfile> = {
  chat: {
    capability: "chat",
    preferredProviders: ["gemini", "groq", "openai", "xai", "anthropic", "openrouter"],
    jsonMode: true,
    temperature: 0.4,
  },
  recommend: {
    capability: "structured_json",
    preferredProviders: ["gemini", "openai", "groq", "xai", "deepseek", "anthropic"],
    jsonMode: true,
    temperature: 0.3,
  },
  map: {
    capability: "reasoning",
    preferredProviders: ["gemini", "openai", "xai", "anthropic", "deepseek", "openrouter"],
    jsonMode: true,
    temperature: 0.2,
  },
  dayplan: {
    capability: "structured_json",
    preferredProviders: ["gemini", "openai", "groq", "xai", "mistral", "openrouter"],
    jsonMode: true,
    temperature: 0.35,
  },
};

function compactCatalogSummary(ctx: FestivalContextData): string {
  const stallsText = ctx.stalls
    .map((s) => {
      const coords =
        s.lat != null && s.lng != null ? `geo(${s.lat.toFixed(5)},${s.lng.toFixed(5)})` : `map(${s.x},${s.y})`;
      return `- ${s.id} | Stall #${s.slotNumber} (${s.side} row, slot ${s.slotId}, ${coords}) | "${s.name}" by ${s.vendor} | cats:[${s.categoryIds.join(",")}] | ${s.tagline}`;
    })
    .join("\n");

  const menuText = ctx.menuItems
    .filter((m) => m.available)
    .map((m) => `- ${m.id} | ${m.stallId} | ${m.name} | ₹${m.price} | ${m.diet} | ${m.section}${m.popular ? " | popular" : ""}`)
    .join("\n");

  const offersText = ctx.offers
    .map((o) => `- ${o.id} | ${o.stallId} | ${o.title} (${o.type}) | ₹${o.offerPrice} (was ₹${o.originalPrice}) | ${o.validFrom}..${o.validTo}`)
    .join("\n");

  const facilitiesText =
    ctx.facilities.length > 0
      ? ctx.facilities
          .map((f) => `- ${f.id} | ${f.name} (${f.type}) | ${f.description}`)
          .join("\n")
      : "None included for this query.";

  const eventsText =
    ctx.events.length > 0
      ? ctx.events.map((e) => `- ${e.dayIso} ${e.startTime}-${e.endTime}: ${e.title} @ ${e.venue}`).join("\n")
      : "No separate stage schedule rows loaded.";

  return `FESTIVAL: ${ctx.festival.name} (${ctx.festival.event}) at ${ctx.festival.institution}, ${ctx.festival.venue}. Dates: ${ctx.festival.dates}.
RELEVANT STALLS:
${stallsText || "None"}

AVAILABLE MENU ITEMS:
${menuText || "None"}

ACTIVE OFFERS:
${offersText || "None"}

FACILITIES:
${facilitiesText}

EVENTS:
${eventsText}`;
}

export function buildAgentSystemPrompt(
  agent: AgentId,
  ctx: FestivalContextData,
  extraContext?: { budget?: number | null; diet?: string; selectedStallId?: string | null; date?: string },
): string {
  const catalog = compactCatalogSummary(ctx);
  const filters = extraContext
    ? `USER CONSTRAINTS: budget=${extraContext.budget ?? "any"}, diet=${extraContext.diet ?? "any"}, selectedStallId=${extraContext.selectedStallId ?? "none"}, date=${extraContext.date ?? ctx.festival.startDate}`
    : "";

  const baseRules = `You are part of the COLOURS 2027 multi-agent assistant.
ONLY reference stalls, dishes, prices, slot numbers, and offers present in the FESTIVAL DATA below. Never invent stalls or prices.
Always respond with valid JSON matching the required schema.`;

  if (agent === "chat") {
    return `${baseRules}
ROLE: Chat Agent — friendly festival concierge answering general questions, dates, events, and food discovery.
${filters}
RESPONSE JSON SCHEMA:
{"reply": "concise helpful answer in markdown", "stallIds": ["optional matching stall ids"], "dishIds": ["optional matching dish ids"]}

${catalog}`;
  }

  if (agent === "recommend") {
    return `${baseRules}
ROLE: Food Recommendation Agent — recommend dishes, combos, and stalls tailored to the user's budget (in ₹), diet (veg/nonveg/any), and cravings.
${filters}
RESPONSE JSON SCHEMA:
{"reply": "helpful food recommendations with ₹ prices and stall names", "stallIds": ["recommended stall ids"], "dishIds": ["recommended dish ids"]}

${catalog}`;
  }

  if (agent === "map") {
    return `${baseRules}
ROLE: Map Agent — help visitors find stalls, explain which row/side (top/north, bottom/south, left/west near Main Entrance, right/east) they are on, and give clear walking directions from Main Entrance (west gate).
${filters}
RESPONSE JSON SCHEMA:
{"reply": "clear directions with stall numbers and rows", "stallIds": ["relevant stall ids to highlight on map"], "dishIds": []}

${catalog}`;
  }

  return `${baseRules}
ROLE: Day Plan Agent — build a realistic chronological food & festival itinerary between arrive and depart times, respecting diet, budgetPerPerson, groupSize, foodPreferences, and activityPreferences.
Each stop should be ~30 minutes with ~15 minutes between stops, using an exact "stallId" slug from RELEVANT STALLS (e.g. "chai-adda"), exact "dishName" from AVAILABLE MENU ITEMS, verified "costPerPerson", and optional "offerId". Include festival schedule events inside nearby stop activities where relevant.
Return ONLY a JSON object matching RESPONSE JSON SCHEMA (not a top-level array).
RESPONSE JSON SCHEMA:
{
  "summary": "short 1-2 sentence overview of the itinerary",
  "items": [
    {
      "time": "HH:MM",
      "activity": "short label e.g. Snack break / Lunch / Live Music & Chai",
      "stallId": "exact stall id slug from RELEVANT STALLS",
      "dishName": "valid dish name from that stall",
      "costPerPerson": 120,
      "durationMin": 30,
      "offerId": "optional valid offer id"
    }
  ]
}

${catalog}`;
}
