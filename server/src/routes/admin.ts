import { Router } from "express";
import { z } from "zod";
import { loadFestivalContext } from "../ai/agents/context.js";
import { invalidateFestivalCache } from "../cache/festivalCache.js";
import { supabaseAdminConfigured } from "../config/env.js";
import { PROHIBITED_GAME_NAMES } from "../data/officialFestivalData.js";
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

/** 152-Stall Admin Management & Official Category Allocation */
function isProhibitedCategoryInput(val?: string | null): boolean {
  if (!val) return false;
  const lower = val.trim().toLowerCase();
  return (
    lower.startsWith("prohibited-") ||
    PROHIBITED_GAME_NAMES.some((name) => name.toLowerCase() === lower)
  );
}

adminRouter.get("/api/admin/overview", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    res.json({
      festival: ctx.festival,
      stats: ctx.stats,
      categories: ctx.categories,
      prohibitedGames: ctx.prohibitedGames,
      stalls: ctx.stalls,
      menuItems: ctx.menuItems,
      offers: ctx.offers,
      events: ctx.events,
      facilities: ctx.facilities,
      announcements: ctx.announcements,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/api/admin/stalls/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().min(2).max(160).optional(),
        vendor: z.string().min(2).max(160).optional(),
        mainCategory: z.enum(["food", "games", "unassigned"]).optional(),
        subcategoryId: z.string().nullable().optional(),
        categoryIds: z.array(z.string()).optional(),
        allocationStatus: z.enum(["confirmed", "pending_allocation", "suspended"]).optional(),
        status: z.enum(["active", "pending", "suspended"]).optional(),
        tagline: z.string().max(240).optional(),
        description: z.string().max(2000).optional(),
        image: z.string().max(1200).optional(),
        featured: z.boolean().optional(),
        popular: z.boolean().optional(),
        gameName: z.string().max(160).nullable().optional(),
        gameRules: z.string().max(2000).nullable().optional(),
        gameDuration: z.string().max(100).nullable().optional(),
        gamePrice: z.number().nonnegative().nullable().optional(),
        coordinatesVerified: z.boolean().optional(),
        x: z.number().optional(),
        y: z.number().optional(),
        lat: z.number().nullable().optional(),
        lng: z.number().nullable().optional(),
        side: z.enum(["top", "right", "bottom", "left", "pending"]).optional(),
        zone: z.string().optional(),
      })
      .parse(req.body);

    if (
      isProhibitedCategoryInput(body.subcategoryId) ||
      isProhibitedCategoryInput(body.gameName) ||
      body.categoryIds?.some((c) => isProhibitedCategoryInput(c))
    ) {
      throw new HttpError(400, "Prohibited games (Dice, Cards, Lucky 7, Colour Ball) cannot be assigned.");
    }

    const sb = adminDb();
    const { data: existing } = await sb.from("stalls").select("*").eq("id", req.params.id).maybeSingle();
    const stallNumMatch = req.params.id.match(/(\d{3})$/);
    const stallNumber = existing?.stall_number ?? (stallNumMatch ? stallNumMatch[1] : undefined);

    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.vendor !== undefined) patch.vendor = body.vendor;
    if (body.mainCategory !== undefined) patch.main_category = body.mainCategory;
    if (body.subcategoryId !== undefined) patch.subcategory_id = body.subcategoryId;
    if (body.categoryIds !== undefined) patch.category_ids = body.categoryIds;
    if (body.allocationStatus !== undefined) {
      patch.allocation_status = body.allocationStatus;
      if (body.status === undefined) {
        patch.status =
          body.allocationStatus === "confirmed"
            ? "active"
            : body.allocationStatus === "suspended"
              ? "suspended"
              : "pending";
      }
    }
    if (body.status !== undefined) patch.status = body.status;
    if (body.tagline !== undefined) patch.tagline = body.tagline;
    if (body.description !== undefined) patch.description = body.description;
    if (body.image !== undefined) patch.image = body.image;
    if (body.featured !== undefined) patch.featured = body.featured;
    if (body.popular !== undefined) patch.popular = body.popular;
    if (body.gameName !== undefined) patch.game_name = body.gameName;
    if (body.gameRules !== undefined) patch.game_rules = body.gameRules;
    if (body.gameDuration !== undefined) patch.game_duration = body.gameDuration;
    if (body.gamePrice !== undefined) patch.game_price = body.gamePrice;
    if (body.coordinatesVerified !== undefined) patch.coordinates_verified = body.coordinatesVerified;

    let updatedStall: any;
    if (existing) {
      const { data, error } = await sb.from("stalls").update(patch).eq("id", req.params.id).select("*").single();
      if (error) throw new HttpError(400, error.message);
      updatedStall = data;
    } else {
      const num = stallNumber ?? "000";
      const slotId = `P${num}`;
      await sb.from("map_slots").upsert({
        id: slotId,
        number: num,
        x: Math.round(body.x ?? 0),
        y: Math.round(body.y ?? 0),
        width: 54,
        height: 46,
        side: body.side ?? "pending",
        zone: body.zone ?? (body.mainCategory === "games" ? "game_zone" : "food_zone"),
        coordinates_verified: Boolean(body.coordinatesVerified),
        availability: body.allocationStatus === "confirmed" ? "occupied" : "available",
      });
      const { data, error } = await sb
        .from("stalls")
        .upsert({
          id: req.params.id,
          slot_id: slotId,
          stall_number: num,
          name: body.name ?? `Pending Allocation — Stall #${num}`,
          vendor: body.vendor ?? "Pending Auction Allocation",
          main_category: body.mainCategory ?? "unassigned",
          allocation_status: body.allocationStatus ?? "pending_allocation",
          status: body.status ?? "pending",
          ...patch,
        })
        .select("*")
        .single();
      if (error) throw new HttpError(400, error.message);
      updatedStall = data;
    }

    if (
      updatedStall?.slot_id &&
      (body.x !== undefined ||
        body.y !== undefined ||
        body.lat !== undefined ||
        body.lng !== undefined ||
        body.side !== undefined ||
        body.zone !== undefined ||
        body.coordinatesVerified !== undefined)
    ) {
      const slotPatch: Record<string, unknown> = {};
      if (body.x !== undefined) slotPatch.x = Math.round(body.x);
      if (body.y !== undefined) slotPatch.y = Math.round(body.y);
      if (body.lat !== undefined) slotPatch.lat = body.lat;
      if (body.lng !== undefined) slotPatch.lng = body.lng;
      if (body.side !== undefined) slotPatch.side = body.side;
      if (body.zone !== undefined) slotPatch.zone = body.zone;
      if (body.coordinatesVerified !== undefined) slotPatch.coordinates_verified = body.coordinatesVerified;
      await sb.from("map_slots").update(slotPatch).eq("id", updatedStall.slot_id);
    }

    invalidateFestivalCache();
    res.json({ stall: updatedStall });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/stalls/:stallId/menu", async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().min(1).max(140),
        price: z.number().nonnegative(),
        diet: z.enum(["veg", "nonveg", "egg"]),
        section: z.string().min(1).max(60).default("Mains"),
        categoryId: z.string().nullable().optional(),
        description: z.string().max(400).default(""),
        image: z.string().max(1000).nullable().optional(),
        available: z.boolean().default(true),
        popular: z.boolean().default(false),
        featured: z.boolean().default(false),
      })
      .parse(req.body);

    const sb = adminDb();
    const id = `${req.params.stallId}-${Date.now()}`;
    const { data, error } = await sb
      .from("menu_items")
      .insert({
        id,
        stall_id: req.params.stallId,
        name: body.name,
        price: body.price,
        diet: body.diet,
        section: body.section,
        category_id: body.categoryId ?? null,
        description: body.description,
        image: body.image ?? null,
        available: body.available,
        popular: body.popular,
        featured: body.featured,
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.status(201).json({ item: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/api/admin/menu/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().min(1).max(140).optional(),
        price: z.number().nonnegative().optional(),
        diet: z.enum(["veg", "nonveg", "egg"]).optional(),
        section: z.string().min(1).max(60).optional(),
        categoryId: z.string().nullable().optional(),
        description: z.string().max(400).optional(),
        image: z.string().max(1000).nullable().optional(),
        available: z.boolean().optional(),
        popular: z.boolean().optional(),
        featured: z.boolean().optional(),
      })
      .parse(req.body);

    const sb = adminDb();
    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.price !== undefined) patch.price = body.price;
    if (body.diet !== undefined) patch.diet = body.diet;
    if (body.section !== undefined) patch.section = body.section;
    if (body.categoryId !== undefined) patch.category_id = body.categoryId;
    if (body.description !== undefined) patch.description = body.description;
    if (body.image !== undefined) patch.image = body.image;
    if (body.available !== undefined) patch.available = body.available;
    if (body.popular !== undefined) patch.popular = body.popular;
    if (body.featured !== undefined) patch.featured = body.featured;

    const { data, error } = await sb.from("menu_items").update(patch).eq("id", req.params.id).select("*").single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ item: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/api/admin/menu/:id", async (req, res, next) => {
  try {
    const sb = adminDb();
    const { error } = await sb.from("menu_items").delete().eq("id", req.params.id);
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/stalls/:stallId/offers", async (req, res, next) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).max(140),
        type: z.string().default("Combo"),
        description: z.string().max(500).default(""),
        originalPrice: z.number().nonnegative(),
        offerPrice: z.number().nonnegative(),
        validFrom: z.string().min(8),
        validTo: z.string().min(8),
        image: z.string().default("/img/biryani.jpg"),
      })
      .parse(req.body);

    const sb = adminDb();
    const { data, error } = await sb
      .from("offers")
      .insert({
        id: `offer-${req.params.stallId}-${Date.now()}`,
        stall_id: req.params.stallId,
        title: body.title,
        type: body.type,
        description: body.description,
        original_price: body.originalPrice,
        offer_price: body.offerPrice,
        valid_from: body.validFrom,
        valid_to: body.validTo,
        image: body.image,
        approval_status: "approved",
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.status(201).json({ offer: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/categories", async (req, res, next) => {
  try {
    const body = z
      .object({
        id: z.string().min(2).max(80),
        name: z.string().min(2).max(100),
        short: z.string().min(1).max(30),
        section: z.enum(["food", "games"]),
        image: z.string().default("/img/biryani.jpg"),
        blurb: z.string().max(300).default(""),
        sortOrder: z.number().int().default(200),
      })
      .parse(req.body);

    if (isProhibitedCategoryInput(body.name) || isProhibitedCategoryInput(body.id)) {
      throw new HttpError(400, "Prohibited game categories (Dice, Cards, Lucky 7, Colour Ball) cannot be added.");
    }

    const sb = adminDb();
    const { data, error } = await sb
      .from("categories")
      .upsert({
        id: body.id,
        name: body.name,
        short: body.short,
        section: body.section,
        image: body.image,
        blurb: body.blurb,
        sort_order: body.sortOrder,
        is_selectable: true,
        is_prohibited: false,
        is_official: true,
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.status(201).json({ category: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/announcements", async (req, res, next) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).max(180),
        body: z.string().min(2).max(1500),
        category: z.string().default("general"),
        pinned: z.boolean().default(false),
        active: z.boolean().default(true),
      })
      .parse(req.body);

    const sb = adminDb();
    const { data, error } = await sb.from("festival_announcements").insert(body).select("*").single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.status(201).json({ announcement: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/api/admin/announcements/:id", async (req, res, next) => {
  try {
    const sb = adminDb();
    const { error } = await sb.from("festival_announcements").delete().eq("id", req.params.id);
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/facilities", async (req, res, next) => {
  try {
    const body = z
      .object({
        id: z.string().min(2).max(80),
        name: z.string().min(2).max(120),
        type: z.enum(["entrance", "stage", "water", "first_aid", "restroom", "parking", "help_desk", "seating"]),
        description: z.string().max(400).default(""),
        x: z.number().int().nullable().optional(),
        y: z.number().int().nullable().optional(),
        lat: z.number().nullable().optional(),
        lng: z.number().nullable().optional(),
      })
      .parse(req.body);
    const sb = adminDb();
    const { data, error } = await sb
      .from("facilities")
      .upsert({ ...body, status: "active" })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    invalidateFestivalCache();
    res.status(201).json({ facility: data });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/api/admin/upload-image", async (req, res, next) => {
  try {
    const body = z
      .object({
        fileName: z.string().min(1).max(120),
        contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64: z.string().min(10),
      })
      .parse(req.body);

    const sb = adminDb();
    const bucket = "colours-media";
    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === bucket)) {
      await sb.storage.createBucket(bucket, { public: true });
    }

    const ext = body.contentType === "image/png" ? "png" : body.contentType === "image/webp" ? "webp" : "jpg";
    const safeName = body.fileName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
    const objectPath = `admin/${Date.now()}-${safeName}.${ext}`;
    const buffer = Buffer.from(body.base64, "base64");

    const { error: upErr } = await sb.storage
      .from(bucket)
      .upload(objectPath, buffer, { contentType: body.contentType, upsert: false });
    if (upErr) throw new HttpError(400, upErr.message);

    const { data: pub } = sb.storage.from(bucket).getPublicUrl(objectPath);
    res.status(201).json({ url: pub.publicUrl });
  } catch (err) {
    next(err);
  }
});
