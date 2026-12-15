import { Router } from "express";
import { z } from "zod";
import { orchestrator } from "../ai/orchestrator.js";
import { supabaseConfigured } from "../config/env.js";
import { getSupabaseForUser } from "../db/supabase.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const agentsRouter = Router();

const AgentReqSchema = z.object({
  agent: z.enum(["chat", "recommend", "map", "dayplan"]).optional(),
  message: z.string().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .default([]),
  conversationId: z.string().uuid().optional(),
  context: z
    .object({
      budget: z.number().nonnegative().nullable().optional(),
      diet: z.enum(["veg", "nonveg", "any"]).optional(),
      selectedStallId: z.string().nullable().optional(),
      date: z.string().optional(),
    })
    .optional(),
});

const DayPlanReqSchema = z.object({
  date: z.string().min(4),
  arrive: z.string().min(4),
  depart: z.string().min(4),
  budgetPerPerson: z.number().nonnegative().nullable(),
  groupSize: z.number().int().min(1).max(50),
  diet: z.enum(["veg", "nonveg", "any"]),
  foodPreferences: z.array(z.string()).default([]),
  activityPreferences: z.array(z.string()).default([]),
});

agentsRouter.post("/agents/dayplan/plan", async (req, res, next) => {
  try {
    const parsed = DayPlanReqSchema.parse(req.body);
    const reply = await orchestrator.runDayPlan({
      ...parsed,
      userId: req.user?.id,
    });
    res.json(reply);
  } catch (err) {
    next(err);
  }
});

agentsRouter.post("/agents/:agent", async (req, res, next) => {
  try {
    const agentParam = z.enum(["chat", "recommend", "map", "dayplan"]).parse(req.params.agent);
    const parsed = AgentReqSchema.parse(req.body);
    const reply = await orchestrator.runAgent({
      agent: agentParam,
      message: parsed.message,
      history: parsed.history,
      conversationId: parsed.conversationId,
      context: parsed.context,
      userId: req.user?.id,
    });
    res.json(reply);
  } catch (err) {
    next(err);
  }
});

agentsRouter.get("/api/ai/conversations", requireAuth, async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb
      .from("ai_conversations")
      .select("id, agent_id, title, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw new HttpError(500, error.message);
    res.json({ conversations: data ?? [] });
  } catch (err) {
    next(err);
  }
});

agentsRouter.get("/api/ai/conversations/:id", requireAuth, async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data: conv, error: convErr } = await sb
      .from("ai_conversations")
      .select("*")
      .eq("id", req.params.id)
      .maybeSingle();
    if (convErr) throw new HttpError(500, convErr.message);
    if (!conv) throw new HttpError(404, "Conversation not found.");

    const { data: messages, error: msgErr } = await sb
      .from("ai_messages")
      .select("*")
      .eq("conversation_id", req.params.id)
      .order("created_at", { ascending: true });
    if (msgErr) throw new HttpError(500, msgErr.message);

    res.json({ conversation: conv, messages: messages ?? [] });
  } catch (err) {
    next(err);
  }
});
