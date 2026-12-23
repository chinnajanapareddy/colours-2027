import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { orchestrator } from "../ai/orchestrator.js";
import { env } from "../config/env.js";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const agentsRouter = Router();

const aiBurstLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.AI_RATE_LIMIT_PER_MINUTE,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "AI request limit reached. Please try again shortly." },
});

const aiDailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: env.AI_DAILY_LIMIT,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Daily AI usage limit reached for today. Please try again tomorrow." },
});

const aiGlobalDailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: env.AI_GLOBAL_DAILY_LIMIT,
  keyGenerator: () => "global",
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Festival AI service has reached today's global capacity. Please try again tomorrow." },
});

agentsRouter.use("/agents", aiDailyLimiter, aiGlobalDailyLimiter);
const aiLimiter = aiBurstLimiter;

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
    .max(10)
    .default([]),
  conversationId: z.string().uuid().optional(),
  context: z
    .object({
      budget: z.number().nonnegative().nullable().optional(),
      diet: z.enum(["veg", "nonveg", "any"]).optional(),
      selectedStallId: z.string().nullable().optional(),
      date: z.string().optional(),
      previousResultIds: z.array(z.string().max(200)).max(8).optional(),
    })
    .optional(),
});

const ClockTimeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const DayPlanReqSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  arrive: ClockTimeSchema,
  depart: ClockTimeSchema,
  budgetPerPerson: z.number().nonnegative().nullable(),
  groupSize: z.number().int().min(1).max(50),
  diet: z.enum(["veg", "nonveg", "any"]),
  foodPreferences: z.array(z.string()).default([]),
  activityPreferences: z.array(z.string()).default([]),
}).refine((value) => value.arrive < value.depart, {
  message: "Departure must be later than arrival.",
  path: ["depart"],
});

function writeSse(res: { write: (chunk: string) => boolean }, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

agentsRouter.post("/agents/dayplan/plan/stream", aiLimiter, async (req, res, next) => {
  try {
    const parsed = DayPlanReqSchema.parse(req.body);
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const abortController = new AbortController();
    const onClose = () => abortController.abort();
    res.on("close", onClose);
    try {
      const reply = await orchestrator.runDayPlanStream({
        ...parsed,
        userId: req.user?.id,
      }, (chunk) => writeSse(res, "token", { text: chunk }), abortController.signal);

      if (!res.writableEnded) {
        writeSse(res, "done", {
          items: reply.items,
          summary: reply.summary,
          meta: reply.meta,
        });
      }
    } catch (err) {
      if (!res.writableEnded && !abortController.signal.aborted) {
        console.error(JSON.stringify({
          level: "error",
          event: "dayplan_stream_error",
          userId: req.user?.id,
          message: err instanceof Error ? err.message : "Unknown day-plan streaming error",
        }));
        writeSse(res, "error", { error: "Day Plan generation failed. Please retry." });
      }
    } finally {
      res.off("close", onClose);
      if (!res.writableEnded) res.end();
    }
  } catch (err) {
    next(err);
  }
});

agentsRouter.post("/agents/:agent/stream", aiLimiter, async (req, res, next) => {
  try {
    const agentParam = z.enum(["chat", "recommend", "map", "dayplan"]).parse(req.params.agent);
    const parsed = AgentReqSchema.parse(req.body);
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const abortController = new AbortController();
    const onClose = () => abortController.abort();
    res.on("close", onClose);

    try {
      const reply = await orchestrator.runAgentStream({
        agent: agentParam,
        message: parsed.message,
        history: parsed.history,
        conversationId: parsed.conversationId,
        context: parsed.context,
        userId: req.user?.id,
      }, (chunk) => writeSse(res, "token", { text: chunk }), abortController.signal);

      if (!res.writableEnded) {
        writeSse(res, "done", {
          reply: reply.reply,
          type: reply.type,
          cards: reply.cards,
          actions: reply.actions,
          stallIds: reply.stallIds,
          dishIds: reply.dishIds,
          conversationId: reply.conversationId,
          meta: reply.meta,
        });
      }
    } catch (err) {
      if (!res.writableEnded && !abortController.signal.aborted) {
        console.error(JSON.stringify({
          level: "error",
          event: "ai_stream_error",
          agent: agentParam,
          userId: req.user?.id,
          message: err instanceof Error ? err.message : "Unknown streaming error",
        }));
        writeSse(res, "error", { error: "AI generation failed. Please retry." });
      }
    } finally {
      res.off("close", onClose);
      if (!res.writableEnded) res.end();
    }
  } catch (err) {
    next(err);
  }
});

agentsRouter.post("/agents/dayplan/plan", aiLimiter, async (req, res, next) => {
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

agentsRouter.post("/agents/:agent", aiLimiter, async (req, res, next) => {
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
    const { rows } = await query(
      `SELECT id, agent_id, title, created_at, updated_at
       FROM ai_conversations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
      [req.user!.id],
    );
    res.json({ conversations: rows });
  } catch (err) {
    next(err);
  }
});

agentsRouter.get("/api/ai/conversations/:id", requireAuth, async (req, res, next) => {
  try {
    const { rows: conversations } = await query(
      "SELECT * FROM ai_conversations WHERE id = $1 AND user_id = $2",
      [req.params.id, req.user!.id],
    );
    const conv = conversations[0];
    if (!conv) throw new HttpError(404, "Conversation not found.");

    const { rows: messages } = await query(
      "SELECT * FROM ai_messages WHERE conversation_id = $1 ORDER BY created_at ASC",
      [req.params.id],
    );

    res.json({ conversation: conv, messages });
  } catch (err) {
    next(err);
  }
});
