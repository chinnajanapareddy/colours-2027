import { supabaseAdminConfigured } from "../config/env.js";
import { getSupabaseAdmin } from "../db/supabase.js";
import { aiRegistry, type AIProviderRegistry } from "./registry.js";
import type { AIMessage } from "./types.js";
import { loadFestivalContext, retrieveRelevantContext, type FestivalContextData } from "./agents/context.js";
import { AGENT_TASK_PROFILES, buildAgentSystemPrompt, type AgentId } from "./agents/prompts.js";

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
  };
}

export interface AgentReply {
  reply: string;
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

export class AIOrchestrator {
  constructor(
    private registry: AIProviderRegistry = aiRegistry,
    private contextLoader: () => Promise<FestivalContextData> = loadFestivalContext,
  ) {}

  async runAgent(req: AgentRequest): Promise<AgentReply> {
    const fullCtx = await this.contextLoader();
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
      reply,
      stallIds: stallIds?.length ? stallIds : undefined,
      dishIds: dishIds?.length ? dishIds : undefined,
      conversationId,
      meta: {
        providerId: result.providerId,
        model: result.model,
        latencyMs: result.latencyMs,
      },
    };
  }

  async runDayPlan(req: DayPlanRequest): Promise<DayPlanReply> {
    const fullCtx = await this.contextLoader();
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

    const parsedValue = extractJsonValue(result.text);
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

    const dishToStall = new Map<string, string>();
    for (const m of fullCtx.menuItems) {
      if (m.available && !dishToStall.has(m.name.toLowerCase())) {
        dishToStall.set(m.name.toLowerCase(), m.stallId);
      }
    }

    const stallByKey = new Map<string, string>();
    for (const s of fullCtx.stalls) {
      stallByKey.set(s.id.toLowerCase(), s.id);
      stallByKey.set(s.name.toLowerCase(), s.id);
      if (s.slotId) stallByKey.set(s.slotId.toLowerCase(), s.id);
      if (s.slotNumber) {
        stallByKey.set(s.slotNumber.toLowerCase(), s.id);
        stallByKey.set(`#${s.slotNumber}`.toLowerCase(), s.id);
      }
    }
    const resolveVerifiedStallId = (rec: Record<string, unknown>): string | undefined => {
      for (const candidate of [rec.stallId, rec.stall_id, rec.stall, rec.stallName]) {
        if (typeof candidate !== "string") continue;
        const norm = candidate.trim().toLowerCase();
        const found = stallByKey.get(norm);
        if (found) return found;
        const partial = fullCtx.stalls.find(
          (s) => norm.includes(s.id.toLowerCase()) || norm.includes(s.name.toLowerCase()),
        );
        if (partial) return partial.id;
      }
      if (typeof rec.dishName === "string") {
        const byDish = dishToStall.get(rec.dishName.trim().toLowerCase());
        if (byDish) return byDish;
      }
      return undefined;
    };

    const offerMap = new Map(fullCtx.offers.map((o) => [o.id, o]));

    // Deterministic backend validation: verify stall, dish availability, real price & budget
    let runningCost = 0;
    const items: DayPlanItem[] = [];

    for (const item of rawItems) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const resolvedStallId = resolveVerifiedStallId(rec);
      if (!resolvedStallId) continue;

      const stallMenu = fullCtx.menuItems.filter((m) => m.stallId === resolvedStallId && m.available);
      const matchedDish =
        typeof rec.dishName === "string"
          ? stallMenu.find((m) => m.name.toLowerCase() === rec.dishName!.toString().toLowerCase()) ??
            stallMenu.find((m) => m.diet === req.diet || req.diet === "any")
          : stallMenu[0];

      const offer =
        typeof rec.offerId === "string" && offerMap.get(rec.offerId)?.stallId === resolvedStallId
          ? offerMap.get(rec.offerId)
          : undefined;

      const verifiedCost = offer ? offer.offerPrice : matchedDish?.price;
      if (req.budgetPerPerson != null && verifiedCost != null && runningCost + verifiedCost > req.budgetPerPerson) {
        continue;
      }
      if (verifiedCost != null) runningCost += verifiedCost;

      items.push({
        time: typeof rec.time === "string" ? rec.time : req.arrive,
        activity: typeof rec.activity === "string" ? rec.activity : "Food stop",
        stallId: resolvedStallId,
        dishName: matchedDish?.name ?? (typeof rec.dishName === "string" ? rec.dishName : undefined),
        costPerPerson: verifiedCost,
        durationMin: typeof rec.durationMin === "number" ? rec.durationMin : 30,
        offerId: offer?.id,
      });
    }

    if (items.length === 0) {
      throw new Error("Day Plan Agent returned no valid itinerary items.");
    }

    return {
      items,
      summary: typeof parsedObj?.summary === "string" ? parsedObj.summary : undefined,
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
    if (!supabaseAdminConfigured || !input.userId) return input.conversationId;
    try {
      const sb = getSupabaseAdmin();
      let convId = input.conversationId;
      if (!convId) {
        const { data } = await sb
          .from("ai_conversations")
          .insert({
            user_id: input.userId,
            agent_id: input.agentId,
            title: input.userMessage.slice(0, 80),
          })
          .select("id")
          .single();
        convId = data?.id;
      }
      if (!convId) return undefined;

      await sb.from("ai_messages").insert([
        { conversation_id: convId, role: "user", content: input.userMessage },
        {
          conversation_id: convId,
          role: "assistant",
          content: input.assistantReply,
          stall_ids: input.stallIds,
          dish_ids: input.dishIds,
          provider_id: input.providerId,
          model: input.model,
          latency_ms: input.latencyMs,
        },
      ]);
      return convId;
    } catch {
      return input.conversationId;
    }
  }
}

export const orchestrator = new AIOrchestrator();
