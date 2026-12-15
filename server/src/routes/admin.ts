import { Router } from "express";
import { z } from "zod";
import { invalidateFestivalCache } from "../cache/festivalCache.js";
import { supabaseAdminConfigured } from "../config/env.js";
import { getSupabaseAdmin } from "../db/supabase.js";
import { requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const adminRouter = Router();

adminRouter.use("/api/admin", requireRole("admin"));

function adminDb() {
  if (!supabaseAdminConfigured) {
    throw new HttpError(503, "Supabase admin credentials are not configured.");
  }
  return getSupabaseAdmin();
}

/** Admin Manager Management (create, activate/suspend, assign up to 10 stalls) */
adminRouter.get("/api/admin/managers", async (_req, res, next) => {
  try {
    const sb = adminDb();
    const [{ data: managers, error: mgrErr }, { data: assignments, error: assErr }] = await Promise.all([
      sb.from("profiles").select("*").eq("role", "manager").order("created_at", { ascending: false }),
      sb.from("stall_managers").select("manager_id, stall_id, assigned_at"),
    ]);
    if (mgrErr) throw new HttpError(500, mgrErr.message);
    if (assErr) throw new HttpError(500, assErr.message);

    const byManager = new Map<string, string[]>();
    for (const a of assignments ?? []) {
      const list = byManager.get(a.manager_id) ?? [];
      list.push(a.stall_id);
      byManager.set(a.manager_id, list);
    }

    res.json({
      managers: (managers ?? []).map((m: any) => ({
        ...m,
        assignedStallIds: byManager.get(m.id) ?? [],
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/managers", async (req, res, next) => {
  try {
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(8),
        fullName: z.string().min(2).max(120),
        mobile: z.string().max(20).optional(),
        stallIds: z.array(z.string()).max(10, "A manager can be assigned at most 10 stalls.").default([]),
      })
      .parse(req.body);

    const sb = adminDb();
    const { data: created, error: authErr } = await sb.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      app_metadata: { role: "manager" },
      user_metadata: { full_name: body.fullName, mobile: body.mobile },
    });
    if (authErr || !created.user) {
      throw new HttpError(400, authErr?.message ?? "Failed to create manager user.");
    }

    await sb
      .from("profiles")
      .upsert({
        id: created.user.id,
        email: body.email,
        full_name: body.fullName,
        mobile: body.mobile ?? null,
        role: "manager",
        status: "active",
      });

    const uniqueStalls = Array.from(new Set(body.stallIds));
    if (uniqueStalls.length > 0) {
      const { error: assignErr } = await sb.from("stall_managers").insert(
        uniqueStalls.map((stallId) => ({
          manager_id: created.user!.id,
          stall_id: stallId,
          assigned_by: req.user!.id,
        })),
      );
      if (assignErr) throw new HttpError(400, assignErr.message);
    }

    const { data: profile } = await sb.from("profiles").select("*").eq("id", created.user.id).maybeSingle();
    invalidateFestivalCache();
    res.status(201).json({
      manager: profile ?? { id: created.user.id, email: body.email, full_name: body.fullName, role: "manager", status: "active" },
      assignedStallIds: uniqueStalls,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/api/admin/managers/:id/status", async (req, res, next) => {
  try {
    const body = z.object({ status: z.enum(["active", "suspended"]) }).parse(req.body);
    const sb = adminDb();
    const { data, error } = await sb
      .from("profiles")
      .update({ status: body.status })
      .eq("id", req.params.id)
      .eq("role", "manager")
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.json({ manager: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.put("/api/admin/managers/:id/stalls", async (req, res, next) => {
  try {
    const body = z
      .object({
        stallIds: z.array(z.string()).max(10, "A manager can be assigned at most 10 stalls."),
      })
      .parse(req.body);

    const uniqueStalls = Array.from(new Set(body.stallIds));
    const sb = adminDb();

    const { data: mgr, error: mgrErr } = await sb
      .from("profiles")
      .select("id, role")
      .eq("id", req.params.id)
      .eq("role", "manager")
      .maybeSingle();
    if (mgrErr) throw new HttpError(500, mgrErr.message);
    if (!mgr) throw new HttpError(404, "Manager not found.");

    const { error: delErr } = await sb.from("stall_managers").delete().eq("manager_id", req.params.id);
    if (delErr) throw new HttpError(400, delErr.message);

    if (uniqueStalls.length > 0) {
      const { error: insErr } = await sb.from("stall_managers").insert(
        uniqueStalls.map((stallId) => ({
          manager_id: req.params.id,
          stall_id: stallId,
          assigned_by: req.user!.id,
        })),
      );
      if (insErr) throw new HttpError(400, insErr.message);
    }

    invalidateFestivalCache();
    res.json({ managerId: req.params.id, assignedStallIds: uniqueStalls });
  } catch (err) {
    next(err);
  }
});

/** Offer approvals */
adminRouter.get("/api/admin/offers", async (_req, res, next) => {
  try {
    const sb = adminDb();
    const { data, error } = await sb.from("offers").select("*").order("created_at", { ascending: false });
    if (error) throw new HttpError(500, error.message);
    res.json({ offers: data ?? [] });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/offers/:id/review", async (req, res, next) => {
  try {
    const body = z.object({ decision: z.enum(["approved", "rejected"]) }).parse(req.body);
    const sb = adminDb();
    const { data, error } = await sb
      .from("offers")
      .update({ approval_status: body.decision })
      .eq("id", req.params.id)
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ offer: data });
  } catch (err) {
    next(err);
  }
});

/** Festival config & verification toggle */
adminRouter.patch("/api/admin/festival", async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().optional(),
        dates: z.string().optional(),
        venue: z.string().optional(),
        dataVerified: z.boolean().optional(),
      })
      .parse(req.body);

    const sb = adminDb();
    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.dates !== undefined) patch.dates = body.dates;
    if (body.venue !== undefined) patch.venue = body.venue;
    if (body.dataVerified !== undefined) patch.data_verified = body.dataVerified;

    const { data, error } = await sb
      .from("festival_config")
      .update(patch)
      .eq("id", "colours-2027")
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ festival: data });
  } catch (err) {
    next(err);
  }
});

/** Events & schedule management */
const EventSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).default(""),
  category: z.string().default("general"),
  venue: z.string().default("Main Stage"),
  dayIso: z.string().min(8),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  featured: z.boolean().default(false),
  status: z.enum(["scheduled", "live", "completed", "cancelled"]).default("scheduled"),
});

adminRouter.post("/api/admin/events", async (req, res, next) => {
  try {
    const body = EventSchema.parse(req.body);
    const sb = adminDb();
    const { data, error } = await sb
      .from("events")
      .insert({
        title: body.title,
        description: body.description,
        category: body.category,
        venue: body.venue,
        day_iso: body.dayIso,
        start_time: body.startTime,
        end_time: body.endTime,
        featured: body.featured,
        status: body.status,
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.status(201).json({ event: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/api/admin/events/:id", async (req, res, next) => {
  try {
    const body = EventSchema.partial().parse(req.body);
    const sb = adminDb();
    const patch: Record<string, unknown> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.description !== undefined) patch.description = body.description;
    if (body.category !== undefined) patch.category = body.category;
    if (body.venue !== undefined) patch.venue = body.venue;
    if (body.dayIso !== undefined) patch.day_iso = body.dayIso;
    if (body.startTime !== undefined) patch.start_time = body.startTime;
    if (body.endTime !== undefined) patch.end_time = body.endTime;
    if (body.featured !== undefined) patch.featured = body.featured;
    if (body.status !== undefined) patch.status = body.status;

    const { data, error } = await sb.from("events").update(patch).eq("id", req.params.id).select("*").single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ event: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/api/admin/events/:id", async (req, res, next) => {
  try {
    const sb = adminDb();
    const { error } = await sb.from("events").delete().eq("id", req.params.id);
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/** Ground map slot assignment */
adminRouter.patch("/api/admin/slots/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        availability: z.enum(["available", "occupied", "reserved"]).optional(),
        stallId: z.string().nullable().optional(),
      })
      .parse(req.body);
    const sb = adminDb();
    const patch: Record<string, unknown> = {};
    if (body.availability !== undefined) patch.availability = body.availability;
    if (body.stallId !== undefined) patch.stall_id = body.stallId;

    const { data, error } = await sb.from("map_slots").update(patch).eq("id", req.params.id).select("*").single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ slot: data });
  } catch (err) {
    next(err);
  }
});

/** Users & roles */
adminRouter.get("/api/admin/users", async (_req, res, next) => {
  try {
    const sb = adminDb();
    const { data, error } = await sb.from("profiles").select("*").order("created_at", { ascending: false });
    if (error) throw new HttpError(500, error.message);
    res.json({ users: data ?? [] });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/api/admin/users/:id/role", async (req, res, next) => {
  try {
    const body = z.object({ role: z.enum(["user", "manager", "admin"]) }).parse(req.body);
    const sb = adminDb();
    const { data, error } = await sb
      .from("profiles")
      .update({ role: body.role })
      .eq("id", req.params.id)
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.json({ user: data });
  } catch (err) {
    next(err);
  }
});

/** AI provider usage logs */
adminRouter.get("/api/admin/ai-usage", async (_req, res, next) => {
  try {
    const sb = adminDb();
    const { data, error } = await sb
      .from("ai_provider_usage")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new HttpError(500, error.message);
    res.json({ usage: data ?? [] });
  } catch (err) {
    next(err);
  }
});
