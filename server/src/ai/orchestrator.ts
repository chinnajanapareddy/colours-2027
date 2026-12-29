import { databaseConfigured } from "../config/env.js";
import { query } from "../db/pool.js";
import { aiRegistry, type AIProviderRegistry } from "./registry.js";
import type { AIMessage } from "./types.js";
import { loadFestivalContext, retrieveRelevantContext, type FestivalContextData } from "./agents/context.js";
import { AGENT_TASK_PROFILES, buildAgentSystemPrompt, type AgentId } from "./agents/prompts.js";
import { getCentralEvents } from "../events/centralEvents.js";
import { HttpError } from "../middleware/error.js";
import {
  getActionsForCards,
  routeFestivalTools,
  StructuredAgentReplySchema,
  type AgentAction,
  type AgentCard,
} from "./tools.js";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AgentRequest {
  agent: AgentId;
  message: string;
  history: ChatTurn[];
  conversationId?: string;
  userId?: string;
  context?: {
    budget?: number | null;
    diet?: "veg" | "nonveg" | "any";
    selectedStallId?: string | null;
    date?: string;
    previousResultIds?: string[];
  };
}

export interface AgentReply {
  reply: string;
  type?: "general" | "events" | "food" | "location";
  cards?: AgentCard[];
  actions?: AgentAction[];
  stallIds?: string[];
  dishIds?: string[];
  conversationId?: string;
  meta?: {
    providerId: string;
    model: string;
    latencyMs: number;
  };
}

export interface DayPlanRequest {
  date: string;
  arrive: string;
  depart: string;
  budgetPerPerson: number | null;
  groupSize: number;
  diet: "veg" | "nonveg" | "any";
  foodPreferences: string[];
  activityPreferences: string[];
  userId?: string;
}

export interface DayPlanItem {
  time: string;
  activity: string;
  stallId: string;
  dishName?: string;
  costPerPerson?: number;
  durationMin: number;
  offerId?: string;
}

export interface DayPlanReply {
  items: DayPlanItem[];
  summary?: string;
  meta?: {
    providerId: string;
    model: string;
    latencyMs: number;
  };
}

function extractJsonValue(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstObj = candidate.indexOf("{");
    const lastObj = candidate.lastIndexOf("}");
    const firstArr = candidate.indexOf("[");
    const lastArr = candidate.lastIndexOf("]");

    const candidates: string[] = [];
    if (firstObj !== -1 && lastObj > firstObj && (firstArr === -1 || firstObj < firstArr)) {
      candidates.push(candidate.slice(firstObj, lastObj + 1));
    }
    if (firstArr !== -1 && lastArr > firstArr) {
      candidates.push(candidate.slice(firstArr, lastArr + 1));
    }
    if (firstObj !== -1 && lastObj > firstObj) {
      candidates.push(candidate.slice(firstObj, lastObj + 1));
    }

    for (const slice of candidates) {
      try {
        return JSON.parse(slice);
      } catch {
        // try next slice
      }
    }
    return null;
  }
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const val = extractJsonValue(raw);
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : null;
}

function clockMinutes(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export class AIOrchestrator {
  constructor(
    private registry: AIProviderRegistry = aiRegistry,
    private contextLoader: () => Promise<FestivalContextData> = loadFestivalContext,
  ) {}

  private async loadContextWithPublishedEvents(): Promise<FestivalContextData> {
    const [context, events] = await Promise.all([this.contextLoader(), getCentralEvents()]);
    return { ...context, events: events.events };
  }

  async runAgentStream(
    req: AgentRequest,
    onReplyChunk: (chunk: string) => void,
    signal?: AbortSignal,
  ): Promise<AgentReply> {
    const fullCtx = await this.loadContextWithPublishedEvents();
    const toolResult = routeFestivalTools(
      fullCtx,
      req.agent,
      req.message,
      req.context?.previousResultIds,
      req.context,
    );
    if (toolResult.handled && toolResult.type !== "general") {
      const reply = toolResult.reply ?? "I couldn't find verified festival information for that request.";
      onReplyChunk(reply);
      return this.persistToolReply(req, toolResult.type, reply, toolResult.cards, toolResult.stallIds, toolResult.dishIds);
    }

    const ctx = retrieveRelevantContext(fullCtx, req.agent, req.message, {
      budget: req.context?.budget,
      diet: req.context?.diet,
      selectedStallId: req.context?.selectedStallId,
    });
    const profile = AGENT_TASK_PROFILES[req.agent];
    const systemPrompt = buildAgentSystemPrompt(req.agent, ctx, req.context);
    const messages: AIMessage[] = [
      { role: "system", content: systemPrompt },
      ...req.history.slice(-10).map((t) => ({ role: t.role, content: t.content })),
      { role: "user", content: req.message },
    ];

    let accumulated = "";
    let emittedReply = "";
    const result = await this.registry.completeStream({
      messages,
      capability: profile.capability,
      jsonMode: profile.jsonMode,
      temperature: profile.temperature,
      preferredProviders: profile.preferredProviders,
    }, (rawChunk) => {
      accumulated += rawChunk;
      if (req.agent === "dayplan") {
        emittedReply += rawChunk;
        onReplyChunk(rawChunk);
        return;
      }
      const match = accumulated.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)/);
      if (!match?.[1]) return;
      let visible = "";
      try {
        visible = JSON.parse(`"${match[1]}"`);
      } catch {
        visible = match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
      }
      if (visible.length > emittedReply.length) {
        const delta = visible.slice(emittedReply.length);
        emittedReply = visible;
        onReplyChunk(delta);
      }
    }, signal);

    const parsed = extractJsonObject(result.text);
    const validStalls = new Set(fullCtx.stalls.map((s) => s.id));
    const validDishes = new Set(fullCtx.menuItems.map((m) => m.id));
    let reply = typeof parsed?.reply === "string" ? parsed.reply.trim() : "";
    if (!reply) {
      const match = result.text.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/);
      if (match?.[1]) {
        try { reply = JSON.parse(`"${match[1]}"`); } catch { reply = match[1]; }
      }
      if (!reply) reply = result.text;
    }
    if (reply !== emittedReply) {
      const delta = reply.startsWith(emittedReply) ? reply.slice(emittedReply.length) : reply;
      onReplyChunk(delta);
    }
    const stallIds = Array.isArray(parsed?.stallIds)
      ? parsed.stallIds.filter((id): id is string => typeof id === "string" && validStalls.has(id))
      : undefined;
    const dishIds = Array.isArray(parsed?.dishIds)
      ? parsed.dishIds.filter((id): id is string => typeof id === "string" && validDishes.has(id))
      : undefined;
    const conversationId = await this.persistConversationTurn({
      conversationId: req.conversationId,
      userId: req.userId,
      agentId: req.agent,
      userMessage: req.message,
      assistantReply: reply,
      stallIds: stallIds ?? [],
      dishIds: dishIds ?? [],
      providerId: result.providerId,
      model: result.model,
      latencyMs: result.latencyMs,
    });
    return {
      ...StructuredAgentReplySchema.parse({ reply, type: "general", cards: [], actions: [] }),
      stallIds: stallIds?.length ? stallIds : undefined,
      dishIds: dishIds?.length ? dishIds : undefined,
      conversationId,
      meta: { providerId: result.providerId, model: result.model, latencyMs: result.latencyMs },
    };
  }

  async runAgent(req: AgentRequest): Promise<AgentReply> {
    const fullCtx = await this.loadContextWithPublishedEvents();
    const toolResult = routeFestivalTools(
      fullCtx,
      req.agent,
      req.message,
      req.context?.previousResultIds,
      req.context,
    );
    if (toolResult.handled && toolResult.type !== "general") {
      const reply = toolResult.reply ?? "I couldn't find verified festival information for that request.";
      return this.persistToolReply(req, toolResult.type, reply, toolResult.cards, toolResult.stallIds, toolResult.dishIds);
    }

    const ctx = retrieveRelevantContext(fullCtx, req.agent, req.message, {
      budget: req.context?.budget,
      diet: req.context?.diet,
      selectedStallId: req.context?.selectedStallId,
    });
    const profile = AGENT_TASK_PROFILES[req.agent];
    const systemPrompt = buildAgentSystemPrompt(req.agent, ctx, req.context);

    const messages: AIMessage[] = [
      { role: "system", content: systemPrompt },
      ...req.history.slice(-10).map((t) => ({ role: t.role, content: t.content })),
      { role: "user", content: req.message },
    ];

    const result = await this.registry.complete({
      messages,
      capability: profile.capability,
      jsonMode: profile.jsonMode,
      temperature: profile.temperature,
      preferredProviders: profile.preferredProviders,
    });

    const parsed = extractJsonObject(result.text);
    const validStalls = new Set(fullCtx.stalls.map((s) => s.id));
    const validDishes = new Set(fullCtx.menuItems.map((m) => m.id));

    let reply = "";
    if (typeof parsed?.reply === "string" && parsed.reply.trim()) {
      reply = parsed.reply.trim();
    } else {
      const partialReply = result.text.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/);
      if (partialReply?.[1]) {
        try {
          reply = JSON.parse(`"${partialReply[1]}"`);
        } catch {
          reply = partialReply[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
        }
      } else {
        reply = result.text;
      }
    }

    const stallIds = Array.isArray(parsed?.stallIds)
      ? parsed.stallIds.filter((id): id is string => typeof id === "string" && validStalls.has(id))
      : undefined;

    const dishIds = Array.isArray(parsed?.dishIds)
      ? parsed.dishIds.filter((id): id is string => typeof id === "string" && validDishes.has(id))
      : undefined;

    const conversationId = await this.persistConversationTurn({
      conversationId: req.conversationId,
      userId: req.userId,
      agentId: req.agent,
      userMessage: req.message,
      assistantReply: reply,
      stallIds: stallIds ?? [],
      dishIds: dishIds ?? [],
      providerId: result.providerId,
      model: result.model,
      latencyMs: result.latencyMs,
    });

    return {
      ...StructuredAgentReplySchema.parse({ reply, type: "general", cards: [], actions: [] }),
      stallIds: stallIds?.length ? stallIds : undefined,
      dishIds: dishIds?.length ? dishIds : undefined,
      conversationId,
      meta: { providerId: result.providerId, model: result.model, latencyMs: result.latencyMs },
    };
  }

  private async persistToolReply(
    req: AgentRequest,
    type: "events" | "food" | "location",
    reply: string,
    cards: AgentCard[],
    stallIds: string[],
    dishIds: string[],
  ): Promise<AgentReply> {
    const structured = StructuredAgentReplySchema.parse({
      reply,
      type,
      cards,
      actions: getActionsForCards(cards),
    });
    const conversationId = await this.persistConversationTurn({
      conversationId: req.conversationId,
      userId: req.userId,
      agentId: req.agent,
      userMessage: req.message,
      assistantReply: reply,
      stallIds,
      dishIds,
      providerId: "festival-tools",
      model: "postgresql-context",
      latencyMs: 0,
    });
    return {
      ...structured,
      stallIds,
      dishIds,
      conversationId,
      meta: { providerId: "festival-tools", model: "postgresql-context", latencyMs: 0 },
    };
  }

  async runDayPlanStream(
    req: DayPlanRequest,
    onProgress: (chunk: string) => void,
    signal?: AbortSignal,
  ): Promise<DayPlanReply> {
    const fullCtx = await this.loadContextWithPublishedEvents();
    onProgress("Checking confirmed festival records…");
    const ctx = retrieveRelevantContext(
      fullCtx,
      "dayplan",
      [...req.foodPreferences, ...req.activityPreferences].join(" "),
      {
        budget: req.budgetPerPerson,
        diet: req.diet,
        foodPreferences: req.foodPreferences,
      },
    );
    const profile = AGENT_TASK_PROFILES.dayplan;
    const systemPrompt = buildAgentSystemPrompt("dayplan", ctx, {
      budget: req.budgetPerPerson,
      diet: req.diet,
      date: req.date,
    });
    const userPrompt = `Create a personalised COLOURS 2027 festival day plan:
- Date: ${req.date}
- Arrive: ${req.arrive}, Depart: ${req.depart}
- Group size: ${req.groupSize}
- Budget per person: ${req.budgetPerPerson ? `₹${req.budgetPerPerson}` : "flexible"}
- Diet: ${req.diet}
- Food preferences: ${req.foodPreferences.length ? req.foodPreferences.join(", ") : "any"}
- Activity preferences: ${req.activityPreferences.length ? req.activityPreferences.join(", ") : "popular"}`;

    const result = await this.registry.completeStream({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      capability: profile.capability,
      jsonMode: true,
      temperature: profile.temperature,
      preferredProviders: profile.preferredProviders,
    }, () => undefined, signal);

    const plan = this.validateDayPlanResult(fullCtx, req, result.text);
    onProgress(plan.summary ?? "A verified plan is ready.");
    return {
      ...plan,
      meta: {
        providerId: result.providerId,
        model: result.model,
        latencyMs: result.latencyMs,
      },
    };
  }

  private validateDayPlanResult(
    fullCtx: FestivalContextData,
    req: DayPlanRequest,
    rawText: string,
  ): { items: DayPlanItem[]; summary?: string } {
    const parsedValue = extractJsonValue(rawText);
    const parsedObj =
      parsedValue && typeof parsedValue === "object" && !Array.isArray(parsedValue)
        ? (parsedValue as Record<string, unknown>)
        : null;
    const rawItems: unknown[] = Array.isArray(parsedValue)
      ? parsedValue
      : Array.isArray(parsedObj?.items)
        ? parsedObj.items
        : Array.isArray(parsedObj?.itinerary)
          ? parsedObj.itinerary
          : Array.isArray(parsedObj?.plan)
            ? parsedObj.plan
            : Array.isArray(parsedObj?.schedule)
              ? parsedObj.schedule
              : Array.isArray(parsedObj?.stops)
                ? parsedObj.stops
                : Array.isArray(parsedObj?.timeline)
                  ? parsedObj.timeline
                  : parsedObj
                    ? (Object.values(parsedObj).find((v) => Array.isArray(v)) as unknown[] | undefined) ?? []
                    : [];

    const confirmedStalls = fullCtx.stalls.filter((stall) =>
      stall.allocationStatus === "confirmed" && (!stall.status || stall.status === "active"),
    );
    const dishToStalls = new Map<string, Set<string>>();
    for (const m of fullCtx.menuItems) {
      if (!m.available || !confirmedStalls.some((stall) => stall.id === m.stallId)) continue;
      const key = m.name.trim().toLowerCase();
      if (!dishToStalls.has(key)) dishToStalls.set(key, new Set());
      dishToStalls.get(key)!.add(m.stallId);
    }
    const stallByKey = new Map<string, string>();
    for (const s of confirmedStalls) {
      stallByKey.set(s.id.toLowerCase(), s.id);
      stallByKey.set(s.name.toLowerCase(), s.id);
      if (s.slotId) stallByKey.set(s.slotId.toLowerCase(), s.id);
      if (s.slotNumber) {
        stallByKey.set(s.slotNumber.toLowerCase(), s.id);
        stallByKey.set(`#${s.slotNumber}`.toLowerCase(), s.id);
      }
      if (s.stallNumber) {
        stallByKey.set(s.stallNumber.toLowerCase(), s.id);
        stallByKey.set(`#${s.stallNumber}`.toLowerCase(), s.id);
      }
    }
    const resolveVerifiedStallId = (rec: Record<string, unknown>): string | undefined => {
      for (const candidate of [rec.stallId, rec.stall_id, rec.stall, rec.stallName]) {
        if (typeof candidate !== "string") continue;
        const norm = candidate.trim().toLowerCase();
        const found = stallByKey.get(norm);
        if (found) return found;
      }
      if (typeof rec.dishName === "string") {
        const matchingStalls = dishToStalls.get(rec.dishName.trim().toLowerCase());
        if (matchingStalls?.size === 1) return [...matchingStalls][0];
      }
      return undefined;
    };

    const offerMap = new Map(fullCtx.offers.map((o) => [o.id, o]));
    let runningCost = 0;
    const items: DayPlanItem[] = [];
    const arrive = clockMinutes(req.arrive);
    const depart = clockMinutes(req.depart);
    if (arrive === undefined || depart === undefined || arrive >= depart) {
      throw new Error("Day Plan request has an invalid arrival or departure time.");
    }

    const proposals = rawItems
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
      .map((rec) => ({ rec, start: rec.time === undefined ? arrive : clockMinutes(rec.time) }))
      .filter((proposal): proposal is { rec: Record<string, unknown>; start: number } => proposal.start !== undefined)
      .sort((a, b) => a.start - b.start);

    for (const { rec, start } of proposals) {
      const resolvedStallId = resolveVerifiedStallId(rec);
      if (!resolvedStallId) continue;
      const stall = confirmedStalls.find((item) => item.id === resolvedStallId);
      if (!stall) continue;
      const isGame = stall.mainCategory === "games";
      const stallMenu = fullCtx.menuItems.filter((m) =>
        m.stallId === resolvedStallId &&
        m.available &&
        (req.diet === "any" || m.diet === req.diet),
      );
      const requestedDishName = typeof rec.dishName === "string" ? rec.dishName.trim().toLowerCase() : "";
      const matchedDish =
        requestedDishName
          ? stallMenu.find((m) => m.name.toLowerCase() === requestedDishName)
          : stallMenu[0];
      if (!isGame && !matchedDish) continue;
      const durationMin = typeof rec.durationMin === "number" ? rec.durationMin : 30;
      if (!Number.isInteger(durationMin) || durationMin < 10 || durationMin > 240) continue;
      const end = start + durationMin;
      if (start < arrive || end > depart) continue;
      if (items.some((item) => {
        const itemStart = clockMinutes(item.time);
        return itemStart !== undefined && start < itemStart + item.durationMin && itemStart < end;
      })) continue;

      const candidateOffer = typeof rec.offerId === "string" ? offerMap.get(rec.offerId) : undefined;
      const offer = candidateOffer?.stallId === resolvedStallId &&
        candidateOffer.validFrom <= req.date &&
        candidateOffer.validTo >= req.date
          ? candidateOffer
          : undefined;
      const verifiedCost = offer?.offerPrice ?? matchedDish?.price ?? (isGame ? stall.gamePrice : undefined);
      if (verifiedCost === undefined || verifiedCost === null) continue;
      if (req.budgetPerPerson != null && verifiedCost != null && runningCost + verifiedCost > req.budgetPerPerson) continue;
      if (verifiedCost != null) runningCost += verifiedCost;
      items.push({
        time: typeof rec.time === "string" ? rec.time : req.arrive,
        activity: isGame ? `${stall.gameName ?? "Game"} stop` : "Food stop",
        stallId: resolvedStallId,
        dishName: matchedDish?.name,
        costPerPerson: verifiedCost,
        durationMin,
        offerId: offer?.id,
      });
    }
    if (items.length === 0) throw new HttpError(422, "Could not find confirmed stalls matching your filters for this day plan.");
    return {
      items,
      summary: `A ${items.length}-stop plan using confirmed festival records. Unconfirmed event times and travel durations are not included.`,
    };
  }

  async runDayPlan(req: DayPlanRequest): Promise<DayPlanReply> {
    const fullCtx = await this.loadContextWithPublishedEvents();
    const hasConfirmedStalls = fullCtx.stalls.some(
      (s) => s.allocationStatus === "confirmed" && (!s.status || s.status === "active"),
    );
    if (!hasConfirmedStalls) {
      return {
        items: [],
        summary: "No confirmed stalls or menu items are published yet. Once vendors are confirmed, AI Day Plan will build your custom schedule.",
      };
    }
    const ctx = retrieveRelevantContext(
      fullCtx,
      "dayplan",
      [...req.foodPreferences, ...req.activityPreferences].join(" "),
      {
        budget: req.budgetPerPerson,
        diet: req.diet,
        foodPreferences: req.foodPreferences,
      },
    );
    const profile = AGENT_TASK_PROFILES.dayplan;
    const systemPrompt = buildAgentSystemPrompt("dayplan", ctx, {
      budget: req.budgetPerPerson,
      diet: req.diet,
      date: req.date,
    });
    const userPrompt = `Create a personalised COLOURS 2027 festival day plan:
- Date: ${req.date}
- Arrive: ${req.arrive}, Depart: ${req.depart}
- Group size: ${req.groupSize}
- Budget per person: ${req.budgetPerPerson !== null ? `₹${req.budgetPerPerson}` : "flexible"}
- Diet: ${req.diet}
- Food preferences: ${req.foodPreferences.length ? req.foodPreferences.join(", ") : "any"}
- Activity preferences: ${req.activityPreferences.length ? req.activityPreferences.join(", ") : "popular"}`;
    const result = await this.registry.complete({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      capability: profile.capability,
      jsonMode: true,
      temperature: profile.temperature,
      preferredProviders: profile.preferredProviders,
    });
    return {
      ...this.validateDayPlanResult(fullCtx, req, result.text),
      meta: {
        providerId: result.providerId,
        model: result.model,
        latencyMs: result.latencyMs,
      },
    };
  }

  private async persistConversationTurn(input: {
    conversationId?: string;
    userId?: string;
    agentId: AgentId;
    userMessage: string;
    assistantReply: string;
    stallIds: string[];
    dishIds: string[];
    providerId: string;
    model: string;
    latencyMs: number;
  }): Promise<string | undefined> {
    if (!databaseConfigured || !input.userId) return input.conversationId;
    try {
      let convId = input.conversationId;
      if (!convId) {
        const { rows } = await query<{ id: string }>(
          `INSERT INTO ai_conversations (user_id, agent_id, title)
           VALUES ($1, $2, $3) RETURNING id`,
          [input.userId, input.agentId, input.userMessage.slice(0, 80)],
        );
        convId = rows[0]?.id;
      } else {
        const { rows } = await query<{ id: string }>(
          "SELECT id FROM ai_conversations WHERE id = $1 AND user_id = $2",
          [convId, input.userId],
        );
        if (!rows[0]) return undefined;
      }
      if (!convId) return undefined;

      await query(
        `INSERT INTO ai_messages (conversation_id, role, content)
         VALUES ($1, 'user', $2)`,
        [convId, input.userMessage],
      );
      await query(
        `INSERT INTO ai_messages
          (conversation_id, role, content, stall_ids, dish_ids, provider_id, model, latency_ms)
         VALUES ($1, 'assistant', $2, $3, $4, $5, $6, $7)`,
        [convId, input.assistantReply, input.stallIds, input.dishIds, input.providerId, input.model, input.latencyMs],
      );
      await query("UPDATE ai_conversations SET updated_at = now() WHERE id = $1", [convId]);
      return convId;
    } catch {
      return input.conversationId;
    }
  }
}

export const orchestrator = new AIOrchestrator();
