import { z } from "zod";
import type { FestivalContextData } from "./agents/context.js";
import type { AgentId } from "./agents/prompts.js";

export const MAP_LOCATION_IDS = [
  "main",
  "west",
  "southwest",
  "east",
  "north",
  "stage",
  "wheel",
  "automobile",
  "columbus",
  "toe",
  "dining",
  "sugar",
] as const;

export const MapLocationIdSchema = z.enum(MAP_LOCATION_IDS);
export type MapLocationId = z.infer<typeof MapLocationIdSchema>;

const OptionalText = z.string().optional();
const EventCardSchema = z.object({
  type: z.literal("event"),
  id: z.string().min(1),
  title: z.string().min(1),
  section: z.enum(["sports", "culturals", "creo", "general"]),
  description: OptionalText,
  date: OptionalText,
  startTime: OptionalText,
  endTime: OptionalText,
  timingConfirmed: z.boolean(),
  feeInfo: OptionalText,
  registrationDeadline: OptionalText,
  eligibility: OptionalText,
  venue: z.string(),
  image: OptionalText,
  mapLocationId: MapLocationIdSchema.optional(),
});

const FoodCardSchema = z.object({
  type: z.literal("food"),
  id: z.string().min(1),
  stallId: z.string().min(1),
  stallName: z.string().min(1),
  stallNumber: z.string().min(1),
  dishName: z.string().min(1),
  price: z.number().nonnegative(),
  diet: z.string(),
  category: OptionalText,
  offer: z.object({ title: z.string(), price: z.number().nonnegative() }).optional(),
  mapUnavailableReason: OptionalText,
});

const LocationCardSchema = z.object({
  type: z.literal("location"),
  id: z.string().min(1),
  name: z.string().min(1),
  description: OptionalText,
  venue: OptionalText,
  mapLocationId: MapLocationIdSchema.optional(),
  mapUnavailableReason: OptionalText,
});

export const AgentCardSchema = z.discriminatedUnion("type", [
  EventCardSchema,
  FoodCardSchema,
  LocationCardSchema,
]);
export type AgentCard = z.infer<typeof AgentCardSchema>;

export const AgentActionSchema = z.object({
  type: z.literal("OPEN_MAP"),
  label: z.string().min(1),
  locationId: MapLocationIdSchema,
});
export type AgentAction = z.infer<typeof AgentActionSchema>;

export const StructuredAgentReplySchema = z.object({
  reply: z.string().min(1),
  type: z.enum(["general", "events", "food", "location"]),
  cards: z.array(AgentCardSchema).max(8),
  actions: z.array(AgentActionSchema).max(8),
});

type FestivalEvent = FestivalContextData["events"][number];
type FestivalStall = FestivalContextData["stalls"][number];
type FestivalDish = FestivalContextData["menuItems"][number];

export interface FestivalToolResult {
  handled: boolean;
  type: "general" | "events" | "food" | "location";
  reply?: string;
  cards: AgentCard[];
  stallIds: string[];
  dishIds: string[];
}

interface ToolFilters {
  budget?: number | null;
  diet?: "veg" | "nonveg" | "any";
}

const MAP_FACILITY_IDS: Record<string, MapLocationId> = {
  "main-entrance": "main",
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function tokens(value: string): string[] {
  return normalize(value)
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "at", "can", "could", "do", "does", "for", "find",
  "from", "get", "give", "have", "help", "in", "is", "it", "me", "my", "of",
  "on", "please", "show", "take", "tell", "the", "there", "to", "what", "when",
  "where", "which", "who", "with", "would", "events",
]);

function eventText(event: FestivalEvent): string {
  return normalize([
    event.title,
    event.description ?? "",
    event.section,
    event.subGroup ?? "",
    event.participationType ?? "",
    event.venue,
  ].join(" "));
}

function matchedEvents(events: FestivalEvent[], query: string, previousIds: string[]): FestivalEvent[] {
  const requested = new Set(previousIds.filter((id) => id.startsWith("event:")).map((id) => id.slice(6)));
  const words = tokens(query);
  const monthDay = parseMonthDay(query);
  let candidates = events.filter((event) => requested.has(event.id));

  if (!candidates.length) {
    const section = /\bsport/i.test(query)
      ? "sports"
      : /\bcultur|dance|drama|music|sing|theatre|theater|skit/i.test(query)
        ? "culturals"
        : /\bcreo\b/i.test(query)
          ? "creo"
          : undefined;
    const sectionOnly = new Set(["sport", "sports", "cultural", "culturals", "creo", "event", "events"]);
    const specificWords = words.filter((word) => !sectionOnly.has(word));
    if (section && specificWords.length === 0) {
      candidates = events.filter((event) => event.section === section);
    } else {
      const scored = events
        .map((event) => ({
          event,
          score: specificWords.reduce((score, word) => {
            const title = normalize(`${event.title} ${event.subGroup ?? ""}`);
            return score + (title.includes(word) ? 1 : 0);
          }, 0),
        }))
        .sort((a, b) => b.score - a.score || a.event.title.localeCompare(b.event.title));
      candidates = scored.filter(({ score }) => score > 0).map(({ event }) => event);
      if (!candidates.length && section) candidates = events.filter((event) => event.section === section);
    }
  }

  if (monthDay) {
    candidates = candidates.filter((event) => {
      const date = event.dayIso;
      return /^\d{4}-\d{2}-\d{2}$/.test(date) && date.slice(5) === monthDay;
    });
  }

  if (/\b(first|1st)\b/i.test(query)) return candidates.slice(0, 1);
  if (/\b(last|final)\b/i.test(query)) return candidates.slice(-1);
  return candidates.slice(0, 6);
}

function parseMonthDay(query: string): string | undefined {
  const monthNames: Record<string, string> = {
    jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03",
    apr: "04", april: "04", may: "05", jun: "06", june: "06", jul: "07",
    july: "07", aug: "08", august: "08", sep: "09", sept: "09", september: "09",
    oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12",
  };
  const match = query.toLowerCase().match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/);
  if (!match) return undefined;
  const month = monthNames[match[1]];
  return `${month}-${match[2].padStart(2, "0")}`;
}

export function searchEvents(events: FestivalEvent[], query: string, previousIds: string[] = []): FestivalEvent[] {
  return matchedEvents(events, query, previousIds);
}

export function getEventDetails(events: FestivalEvent[], id: string): FestivalEvent | undefined {
  return events.find((event) => event.id === id);
}

export function checkEligibility(event: FestivalEvent): string | undefined {
  return event.eligibility?.trim() || undefined;
}

export function getRegistrationFee(event: FestivalEvent): string | undefined {
  return event.feeInfo?.trim() || undefined;
}

export function getEventSchedule(event: FestivalEvent): Pick<FestivalEvent, "dayIso" | "startTime" | "endTime" | "timingConfirmed"> {
  return {
    dayIso: event.dayIso,
    startTime: event.startTime,
    endTime: event.endTime,
    timingConfirmed: event.timingConfirmed,
  };
}

function activeStall(stall: FestivalStall): boolean {
  return stall.allocationStatus === "confirmed" && (!stall.status || stall.status === "active");
}

function activeOffers(context: FestivalContextData, stallId: string): FestivalContextData["offers"] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return context.offers.filter((offer) =>
    offer.stallId === stallId && offer.validFrom <= today && offer.validTo >= today,
  );
}

export function searchFoodItems(
  context: FestivalContextData,
  query: string,
  filters: ToolFilters = {},
): Array<{ dish: FestivalDish; stall: FestivalStall }> {
  const words = tokens(query);
  const budgetMatch = query.match(/(?:under|below|less than|within)\s*(?:₹|rs\.?\s*)?(\d+)/i);
  const budget = filters.budget ?? (budgetMatch ? Number(budgetMatch[1]) : undefined);
  return context.menuItems
    .filter((dish) => {
      const stall = context.stalls.find((item) => item.id === dish.stallId);
      return dish.available &&
        (!filters.diet || filters.diet === "any" || dish.diet === filters.diet) &&
        (budget === undefined || budget === null || dish.price <= budget) &&
        Boolean(stall && activeStall(stall));
    })
    .map((dish) => {
      const stall = context.stalls.find((item) => item.id === dish.stallId)!;
      const searchable = normalize([
        dish.name, dish.description ?? "", dish.section, dish.categoryId ?? "",
        stall.name, stall.vendor, stall.tagline, stall.categoryIds.join(" "),
      ].join(" "));
      const score = words.reduce((value, word) => value + (searchable.includes(word) ? 1 : 0), 0);
      return { dish, stall, score };
    })
    .filter(({ score }) => !words.length || score > 0)
    .sort((a, b) => b.score - a.score || a.dish.price - b.dish.price)
    .slice(0, 6)
    .map(({ dish, stall }) => ({ dish, stall }));
}

export function searchFoodStalls(context: FestivalContextData, query: string): FestivalStall[] {
  const words = tokens(query);
  const number = query.match(/\b\d{1,3}\b/)?.[0];
  return context.stalls
    .filter(activeStall)
    .map((stall) => ({
      stall,
      score: words.reduce((score, word) => {
        const searchable = normalize([
          stall.name, stall.vendor, stall.tagline, stall.stallNumber, stall.slotNumber,
          stall.gameName ?? "", stall.categoryIds.join(" "),
        ].join(" "));
        return score + (searchable.includes(word) ? 1 : 0);
      }, 0) + (number && (
        Number(stall.stallNumber) === Number(number) ||
        Number(stall.slotNumber) === Number(number)
      ) ? 2 : 0),
    }))
    .filter(({ score }) => !words.length || score > 0)
    .sort((a, b) => b.score - a.score || a.stall.stallNumber.localeCompare(b.stall.stallNumber))
    .slice(0, 6)
    .map(({ stall }) => stall);
}

export function getStallDetails(context: FestivalContextData, id: string): FestivalStall | undefined {
  return context.stalls.find((stall) => stall.id === id && activeStall(stall));
}

export function searchMapLocations(context: FestivalContextData, query: string): FestivalContextData["facilities"] {
  const words = tokens(query);
  return context.facilities
    .filter((facility) => facility.status === "active")
    .map((facility) => ({
      facility,
      score: words.reduce((score, word) => {
        const searchable = normalize(`${facility.name} ${facility.description} ${facility.type}`);
        return score + (searchable.includes(word) ? 1 : 0);
      }, 0),
    }))
    .filter(({ facility, score }) => !words.length || score > 0 || normalize(facility.name) === normalize(query))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ facility }) => facility);
}

export function getLocationDetails(context: FestivalContextData, id: string): FestivalContextData["facilities"][number] | undefined {
  return context.facilities.find((facility) => facility.id === id && facility.status === "active");
}

export function getLocationByEvent(
  context: FestivalContextData,
  event: FestivalEvent,
): FestivalContextData["facilities"][number] | undefined {
  const venue = normalize(event.venue);
  return context.facilities.find((facility) =>
    facility.status === "active" && (
      normalize(facility.name) === venue ||
      normalize(facility.id) === venue
    ),
  );
}

function mapIdForFacility(facilityId: string): MapLocationId | undefined {
  const mapped = MAP_FACILITY_IDS[facilityId] ?? facilityId;
  const result = MapLocationIdSchema.safeParse(mapped);
  return result.success ? result.data : undefined;
}

function eventCard(context: FestivalContextData, event: FestivalEvent): AgentCard {
  const facility = getLocationByEvent(context, event);
  const mapLocationId = facility ? mapIdForFacility(facility.id) : undefined;
  return AgentCardSchema.parse({
    type: "event",
    id: event.id,
    title: event.title,
    section: event.section,
    description: event.description,
    date: /^\d{4}-\d{2}-\d{2}$/.test(event.dayIso) ? event.dayIso : undefined,
    startTime: event.startTime === "Pending" ? undefined : event.startTime,
    endTime: event.endTime === "Pending" ? undefined : event.endTime,
    timingConfirmed: event.timingConfirmed,
    feeInfo: getRegistrationFee(event),
    registrationDeadline: event.registrationDeadline,
    eligibility: checkEligibility(event),
    venue: event.venue,
    image: event.image,
    mapLocationId,
  });
}

function foodCard(context: FestivalContextData, dish: FestivalDish, stall: FestivalStall): AgentCard {
  const category = context.categories.find((item) => item.id === dish.categoryId)?.name;
  const offer = activeOffers(context, stall.id)[0];
  return AgentCardSchema.parse({
    type: "food",
    id: dish.id,
    stallId: stall.id,
    stallName: stall.name,
    stallNumber: stall.stallNumber,
    dishName: dish.name,
    price: dish.price,
    diet: dish.diet,
    category,
    offer: offer ? { title: offer.title, price: offer.offerPrice } : undefined,
    mapUnavailableReason: "No approved physical map position is linked to this stall yet.",
  });
}

function locationCard(
  facility: FestivalContextData["facilities"][number],
  event?: FestivalEvent,
): AgentCard {
  const mapLocationId = mapIdForFacility(facility.id);
  return AgentCardSchema.parse({
    type: "location",
    id: facility.id,
    name: facility.name,
    description: facility.description,
    venue: event?.venue,
    mapLocationId,
    mapUnavailableReason: mapLocationId ? undefined : "This location is not linked to a verified place on the festival map.",
  });
}

function buildActions(cards: AgentCard[]): AgentAction[] {
  return cards.flatMap((card) =>
    "mapLocationId" in card && card.mapLocationId
      ? [AgentActionSchema.parse({
          type: "OPEN_MAP",
          label: "View on map",
          locationId: card.mapLocationId,
        })]
      : [],
  ).filter((action, index, actions) =>
    actions.findIndex((other) => other.locationId === action.locationId) === index,
  );
}

function summarizeEvents(cards: AgentCard[]): string {
  const events = cards.filter((card): card is Extract<AgentCard, { type: "event" }> => card.type === "event");
  if (events.length === 1) {
    const event = events[0];
    const dateTime = event.timingConfirmed
      ? ` on ${event.date} from ${event.startTime} to ${event.endTime}`
      : event.date ? ` on ${event.date}; the time is not confirmed` : " (date and time are not published)";
    const fee = event.feeInfo ? ` Registration fee: ${event.feeInfo}.` : " Registration fee: not published.";
    const deadline = event.registrationDeadline
      ? ` Registration deadline: ${event.registrationDeadline}.`
      : " Registration deadline: not published.";
    const eligibility = event.eligibility ? ` Eligibility: ${event.eligibility}` : " Eligibility details are not published.";
    return `${event.title} is listed at ${event.venue}${dateTime}.${fee}${deadline}${eligibility}`;
  }
  if (events.length) return `I found ${events.length} matching published events. Their verified details are shown below.`;
  return "I couldn't find a matching published event. I won't guess its schedule, fee, eligibility or venue.";
}

function summarizeFood(cards: AgentCard[]): string {
  const foods = cards.filter((card): card is Extract<AgentCard, { type: "food" }> => card.type === "food");
  if (!foods.length) return "I couldn't find a matching currently available dish at a confirmed stall.";
  const picks = foods.map((food) =>
    `${food.dishName} at ${food.stallName} (Stall #${food.stallNumber}) — ₹${food.price}`,
  );
  return `Verified options: ${picks.join("; ")}. Stall-specific map positions are not yet approved.`;
}

function summarizeLocations(cards: AgentCard[]): string {
  const locations = cards.filter((card): card is Extract<AgentCard, { type: "location" }> => card.type === "location");
  if (!locations.length) return "I couldn't match that venue to a verified location on the festival map, so I haven't opened or highlighted a location.";
  return locations[0].mapLocationId
    ? `${locations[0].name} is available on the verified festival map.`
    : `${locations[0].name} is in the festival records, but it has no verified map link.`;
}

export function routeFestivalTools(
  context: FestivalContextData,
  agent: AgentId,
  message: string,
  previousResultIds: string[] = [],
  filters: ToolFilters = {},
): FestivalToolResult {
  const query = message.trim();
  const lower = query.toLowerCase();
  const previousEventIds = previousResultIds
    .filter((id) => id.startsWith("event:"))
    .map((id) => id.slice(6));
  const isEventQuery = /\b(event|schedule|eligib|registration|register|fee|deadline|competition|match|sport|cultur|creo|performance|show)\b/.test(lower);
  const isFoodQuery = /\b(food|dish|menu|stall|eat|hungry|veg|nonveg|price|offer|chai|momos?|biryani|snacks?)\b/.test(lower);
  const isMapQuery = /\b(map|location|directions|route|navigate)\b/.test(lower) ||
    (/\bwhere\b/.test(lower) && !isFoodQuery);

  if (isMapQuery && previousEventIds.length) {
    const cards = previousEventIds
      .map((id) => getEventDetails(context.events, id))
      .filter((event): event is FestivalEvent => Boolean(event))
      .slice(0, 1)
      .map((event) => {
        const facility = getLocationByEvent(context, event);
        return facility
          ? locationCard(facility, event)
          : AgentCardSchema.parse({
              type: "location",
              id: event.id,
              name: event.venue,
              venue: event.venue,
              description: `Venue for ${event.title}.`,
              mapUnavailableReason: "The event venue is not linked to a verified map location.",
            });
      });
    return {
      handled: true,
      type: "location",
      reply: summarizeLocations(cards),
      cards,
      stallIds: [],
      dishIds: [],
    };
  }

  const eventResults = searchEvents(context.events, query, previousResultIds);
  if (agent === "map" || isMapQuery) {
    const facilities = searchMapLocations(context, query);
    if (facilities.length) {
      const cards = facilities.map((facility) => locationCard(facility));
      return {
        handled: true,
        type: "location",
        reply: summarizeLocations(cards),
        cards,
        stallIds: [],
        dishIds: [],
      };
    }
    if (eventResults.length) {
      const cards = eventResults.map((event) => eventCard(context, event));
      return {
        handled: true,
        type: "events",
        reply: summarizeEvents(cards),
        cards,
        stallIds: [],
        dishIds: [],
      };
    }
    if (agent === "map") {
      const stalls = searchFoodStalls(context, query);
      const cards = stalls.flatMap((stall) =>
        context.menuItems
          .filter((dish) => dish.stallId === stall.id && dish.available)
          .slice(0, 1)
          .map((dish) => foodCard(context, dish, stall)),
      ).slice(0, 6);
      if (cards.length) {
        return {
          handled: true,
          type: "food",
          reply: summarizeFood(cards),
          cards,
          stallIds: stalls.map((stall) => stall.id),
          dishIds: cards.filter((card): card is Extract<AgentCard, { type: "food" }> => card.type === "food").map((card) => card.id),
        };
      }
    }
    if (agent === "map" || isMapQuery) {
      return {
        handled: true,
        type: "location",
        reply: summarizeLocations([]),
        cards: [],
        stallIds: [],
        dishIds: [],
      };
    }
  }

  if ((agent === "recommend" || isFoodQuery) && !isEventQuery) {
    const previousDishIds = previousResultIds
      .filter((id) => id.startsWith("food:"))
      .map((id) => id.slice(5));
    const foodResults = previousDishIds.length
      ? context.menuItems
          .filter((dish) => previousDishIds.includes(dish.id))
          .map((dish) => ({ dish, stall: context.stalls.find((stall) => stall.id === dish.stallId) }))
          .filter((item): item is { dish: FestivalDish; stall: FestivalStall } => Boolean(item.stall && activeStall(item.stall)))
      : searchFoodItems(context, query, filters);
    const stalls = foodResults.length ? [] : searchFoodStalls(context, query);
    const cards = foodResults.length
      ? foodResults.map(({ dish, stall }) => foodCard(context, dish, stall))
      : stalls.flatMap((stall) =>
          context.menuItems
            .filter((dish) => dish.stallId === stall.id && dish.available)
            .slice(0, 1)
            .map((dish) => foodCard(context, dish, stall)),
        ).slice(0, 6);
    return {
      handled: true,
      type: "food",
      reply: summarizeFood(cards),
      cards,
      stallIds: [...new Set(cards.filter((card): card is Extract<AgentCard, { type: "food" }> => card.type === "food").map((card) => card.stallId))],
      dishIds: cards.filter((card): card is Extract<AgentCard, { type: "food" }> => card.type === "food").map((card) => card.id),
    };
  }

  if (agent === "chat" && (isEventQuery || eventResults.length)) {
    const cards = eventResults.map((event) => eventCard(context, event));
    return {
      handled: true,
      type: "events",
      reply: summarizeEvents(cards),
      cards,
      stallIds: [],
      dishIds: [],
    };
  }

  return { handled: false, type: "general", cards: [], stallIds: [], dishIds: [] };
}

export function getActionsForCards(cards: AgentCard[]): AgentAction[] {
  return buildActions(cards);
}
