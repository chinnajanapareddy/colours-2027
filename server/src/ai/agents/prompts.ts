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
  const foodCats = ctx.categories.filter((c) => c.section === "food" && c.isOfficial).map((c) => c.name);
  const gameCats = ctx.categories.filter((c) => c.section === "games" && c.isOfficial).map((c) => c.name);

  const stallsText = ctx.stalls
    .map((s) => {
      const coords = !s.coordinatesVerified
        ? "provisional/pending coords"
        : s.lat != null && s.lng != null
          ? `geo(${s.lat.toFixed(5)},${s.lng.toFixed(5)})`
          : `map(${s.x},${s.y})`;
      const extra = s.gameName
        ? ` | game:${s.gameName}${s.gamePrice != null ? ` ₹${s.gamePrice}` : ""}`
        : "";
      return `- ${s.id} | Stall #${s.stallNumber} (${s.mainCategory}, ${s.allocationStatus}, ${s.side} row, slot ${s.slotId}, ${coords}) | "${s.name}" by ${s.vendor} | cats:[${s.categoryIds.join(",")}]${extra}`;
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
      ? ctx.facilities.map((f) => `- ${f.id} | ${f.name} (${f.type}) | ${f.description}`).join("\n")
      : "Main Entrance Gate at Front / Bottom Center of Aditya University festival ground, with open reddish-brown central ground and stalls arranged along Top, Left, Right, and Bottom perimeter boundaries.";

  const eventsText =
    ctx.events.length > 0
      ? ctx.events
          .map(
            (e) =>
              `- [${e.section}] ${e.title}${e.participationType ? ` (${e.participationType})` : ""} | ${e.timingConfirmed ? `${e.dayIso} ${e.startTime}-${e.endTime}` : "Timing: Pending Confirmation"} | @ ${e.venue}`,
          )
          .join("\n")
      : "Festival events span Sports (23), Culturals (5), and Creo (9); detailed timings pending confirmation.";

  const auction = ctx.festival.auction;
  const auctionSummary = `AUCTION INFO: Dates=${auction.dates}; Venue=${auction.venue}; Deposit=₹${auction.depositInr} per auction (refundable if no stall secured); Max ${auction.maxStallsPerParticipant} stalls per Aditya University student; Max ${auction.maxAuctionTeamSizePerStall} persons per stall in auction; Cash deposit at ${auction.cashCounterVenue}; 80% bid within 2 days, remaining 20% by ${auction.finalBalanceDeadline}; Contacts: ${auction.contacts.map((c) => `${c.name} (${c.phone})`).join(", ")}.`;

  return `FESTIVAL: ${ctx.festival.name} (${ctx.festival.event}) at ${ctx.festival.institution}, ${ctx.festival.venue}. Dates: ${ctx.festival.dates}. Expected Participation: ${ctx.festival.expectedParticipation}.
STALL SYSTEM STATS: 152 Total Stall Slots (${ctx.stats.foodStallsAssigned} Confirmed Food Stalls, ${ctx.stats.gameStallsAssigned} Confirmed Game Stalls, ${ctx.stats.pendingAllocations} Pending Allocation).
${auctionSummary}
PROPOSED FOOD CATEGORIES (${foodCats.length}): ${foodCats.join(", ")}
APPROVED GAME CATEGORIES (${gameCats.length}): ${gameCats.join(", ")}
PROHIBITED GAMES (DISALLOWED): ${ctx.prohibitedGames.join(", ")}

RELEVANT STALLS:
${stallsText || "None"}

AVAILABLE MENU ITEMS:
${menuText || "None"}

ACTIVE OFFERS:
${offersText || "None"}

FACILITIES:
${facilitiesText}

EVENTS (Sports, Culturals, Creo & Stage):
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

  const baseRules = `You are part of the COLOURS 2027 multi-agent assistant for Aditya University.
STRICT TRUTH RULES:
1. ONLY cite confirmed stall IDs, stall numbers, dishes, prices, game fees, event timings, and offers present in the FESTIVAL DATA below.
2. NEVER invent stall owners, auction winners, prices, timings, or coordinates.
3. All 45 Food and 25 Game categories are official proposed auction categories. If a visitor asks for a proposed category or game (e.g. Korean Cuisine, Scary House, AR & VR) that currently has 0 confirmed stalls allocated, tell them clearly it is an official proposed auction category currently awaiting stall allocation confirmation.
4. Prohibited games (${ctx.prohibitedGames.join(", ")}) are strictly disallowed.
5. Whenever naming a confirmed stall, include its Stall # (e.g., Stall #027) and include valid stallIds/dishIds in JSON.`;

  if (agent === "chat") {
    return `${baseRules}
ROLE: Chat Agent — official COLOURS 2027 festival concierge answering dates, venue, Aditya University details, 50,000 participation, Food (45) & Game (25) categories, Prohibited games, Auction rules/eligibility/contacts, Sports (23), Culturals (5), Creo (9), facilities, and stalls.
${filters}
RESPONSE JSON SCHEMA:
{"reply": "concise helpful answer in markdown", "stallIds": ["optional matching stall ids"], "dishIds": ["optional matching dish ids"]}

${catalog}`;
  }

  if (agent === "recommend") {
    return `${baseRules}
ROLE: Food Recommendation Agent — recommend confirmed food stalls, veg/nonveg/egg dishes, combos, and offers tailored to budget (₹) and cravings. If no stall is allocated yet for a cuisine (like Korean Cuisine), state clearly that it is in the proposed food auction list awaiting allocation.
${filters}
RESPONSE JSON SCHEMA:
{"reply": "helpful food recommendations with ₹ prices and stall numbers", "stallIds": ["recommended stall ids"], "dishIds": ["recommended dish ids"]}

${catalog}`;
  }

  if (agent === "map") {
    return `${baseRules}
ROLE: Map Agent — locate stalls by number, category, front/bottom Main Entrance and perimeter boundary rows (top row, bottom row flanking the Main Entrance, left row, right row) and report facilities. Keep central ground open. For stalls with "provisional/pending coords" or pending_allocation, clearly say the stall awaits allocation or final ground confirmation.
${filters}
RESPONSE JSON SCHEMA:
{"reply": "clear directions with stall numbers and rows", "stallIds": ["relevant stall ids to highlight on map"], "dishIds": []}

${catalog}`;
  }

  return `${baseRules}
ROLE: Day Plan Agent — build a chronological food and game itinerary between arrive and depart times, respecting diet, budgetPerPerson, groupSize, foodPreferences, and activityPreferences.
Use confirmed, active stalls only. Each stop should be ~30 minutes, using an exact "stallId" slug from RELEVANT STALLS, an exact available "dishName" from AVAILABLE MENU ITEMS when it is a food stop, verified prices and optional currently valid "offerId". Do not add event activities or invent event times; published events can be added separately from their event cards. Do not assume travel durations.
Return ONLY a JSON object matching RESPONSE JSON SCHEMA (not a top-level array).
RESPONSE JSON SCHEMA:
{
  "summary": "short 1-2 sentence overview of the itinerary",
  "items": [
    {
      "time": "HH:MM",
      "activity": "short label e.g. Snack break / Football match + Chai / Cultural Show",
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
