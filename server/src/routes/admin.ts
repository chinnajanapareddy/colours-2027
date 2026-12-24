import type { PoolClient } from "pg";
import { Router } from "express";
import { z } from "zod";
import { hashPassword } from "../auth/credentials.js";
import { loadFestivalContext } from "../ai/agents/context.js";
import { invalidateFestivalCache } from "../cache/festivalCache.js";
import { PROHIBITED_GAME_NAMES } from "../data/officialFestivalData.js";
import { saveUploadedImage } from "../files/media.js";
import { pool, query } from "../db/pool.js";
import { updateRow } from "../db/records.js";
import { requireAdmin } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const adminRouter = Router();

adminRouter.use("/api/admin", requireAdmin());

async function ensureOfficialStallSlots(client: PoolClient, stallIds: string[]): Promise<void> {
  for (const stallId of stallIds) {
    const match = stallId.match(/^stall-(\d{3})$/);
    if (!match) continue;
    const num = Number(match[1]);
    if (num < 1 || num > 152) continue;
    await client.query(
      `INSERT INTO stalls (
         id, stall_number, name, vendor, main_category, allocation_status, status, tagline, description, image
       )
       VALUES ($1, $2, $3, 'Pending Allocation', 'unassigned', 'pending_allocation', 'pending',
               'Pending official stall allocation', 'Official COLOURS 2027 stall slot awaiting final allocation.', '')
       ON CONFLICT (id) DO NOTHING`,
      [stallId, match[1], `Stall ${match[1]}`],
    );
  }
}

adminRouter.get("/api/admin/managers", async (_req, res, next) => {
  try {
    const [{ rows: managers }, { rows: assignments }] = await Promise.all([
      query("SELECT * FROM profiles WHERE role = 'manager' ORDER BY created_at DESC"),
      query("SELECT manager_id, stall_id, assigned_at FROM stall_managers"),
    ]);
    const byManager = new Map<string, string[]>();
    for (const assignment of assignments) {
      const list = byManager.get(assignment.manager_id) ?? [];
      list.push(assignment.stall_id);
      byManager.set(assignment.manager_id, list);
    }
    res.json({
      managers: managers.map((manager) => ({
        ...manager,
        assignedStallIds: byManager.get(manager.id) ?? [],
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/managers", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const body = z.object({
      email: z.string().email(),
      password: z.string().min(8).max(200),
      fullName: z.string().min(2).max(120),
      mobile: z.string().max(20).optional(),
      stallIds: z.array(z.string()).max(10, "A manager can be assigned at most 10 stalls.").default([]),
    }).parse(req.body);
    const uniqueStalls = Array.from(new Set(body.stallIds));

    await client.query("BEGIN");
    const { rows: createdUsers } = await client.query<{ id: string; email: string }>(
      `INSERT INTO app_users (email, password_hash, phone, email_confirmed_at)
       VALUES (lower($1), $2, $3, now()) RETURNING id, email`,
      [body.email, hashPassword(body.password), body.mobile ?? null],
    );
    const user = createdUsers[0];
    const { rows: profiles } = await client.query(
      `INSERT INTO profiles (id, email, full_name, mobile, role, status)
       VALUES ($1, $2, $3, $4, 'manager', 'active') RETURNING *`,
      [user.id, user.email, body.fullName, body.mobile ?? null],
    );
    if (uniqueStalls.length) {
      await ensureOfficialStallSlots(client, uniqueStalls);
      const { rowCount } = await client.query(
        "SELECT id FROM stalls WHERE id = ANY($1::text[])",
        [uniqueStalls],
      );
      if (rowCount !== uniqueStalls.length) throw new HttpError(400, "One or more selected stalls do not exist.");
      await client.query(
        `INSERT INTO stall_managers (manager_id, stall_id, assigned_by)
         SELECT $1, selected.stall_id, $3 FROM unnest($2::text[]) AS selected(stall_id)`,
        [user.id, uniqueStalls, req.user!.id],
      );
    }
    await client.query("COMMIT");
    invalidateFestivalCache();
    res.status(201).json({ manager: profiles[0], assignedStallIds: uniqueStalls });
  } catch (error) {
    await client.query("ROLLBACK");
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      next(new HttpError(409, "An account with this email already exists."));
      return;
    }
    next(error);
  } finally {
    client.release();
  }
});

adminRouter.patch("/api/admin/managers/:id/status", async (req, res, next) => {
  try {
    const body = z.object({ status: z.enum(["active", "suspended"]) }).parse(req.body);
    const { rows } = await query(
      "UPDATE profiles SET status = $1 WHERE id = $2 AND role = 'manager' RETURNING *",
      [body.status, req.params.id],
    );
    if (!rows[0]) throw new HttpError(404, "Manager not found.");
    res.json({ manager: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/api/admin/managers/:id/stalls", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const body = z.object({
      stallIds: z.array(z.string()).max(10, "A manager can be assigned at most 10 stalls."),
    }).parse(req.body);
    const uniqueStalls = Array.from(new Set(body.stallIds));
    await client.query("BEGIN");
    const { rows: managers } = await client.query(
      "SELECT id FROM profiles WHERE id = $1 AND role = 'manager' FOR UPDATE",
      [req.params.id],
    );
    if (!managers[0]) throw new HttpError(404, "Manager not found.");
    if (uniqueStalls.length) {
      await ensureOfficialStallSlots(client, uniqueStalls);
      const { rowCount } = await client.query("SELECT id FROM stalls WHERE id = ANY($1::text[])", [uniqueStalls]);
      if (rowCount !== uniqueStalls.length) throw new HttpError(400, "One or more selected stalls do not exist.");
    }
    await client.query("DELETE FROM stall_managers WHERE manager_id = $1", [req.params.id]);
    if (uniqueStalls.length) {
      await client.query(
        `INSERT INTO stall_managers (manager_id, stall_id, assigned_by)
         SELECT $1, selected.stall_id, $3 FROM unnest($2::text[]) AS selected(stall_id)`,
        [req.params.id, uniqueStalls, req.user!.id],
      );
    }
    await client.query("COMMIT");
    invalidateFestivalCache();
    res.json({ managerId: req.params.id, assignedStallIds: uniqueStalls });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally {
    client.release();
  }
});

adminRouter.get("/api/admin/offers", async (_req, res, next) => {
  try {
    const { rows } = await query("SELECT * FROM offers ORDER BY created_at DESC");
    res.json({ offers: rows });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/offers/:id/review", async (req, res, next) => {
  try {
    const body = z.object({ decision: z.enum(["approved", "rejected"]) }).parse(req.body);
    const offer = await updateRow("offers", "id", req.params.id, { approval_status: body.decision });
    if (!offer) throw new HttpError(404, "Offer not found.");
    invalidateFestivalCache();
    res.json({ offer });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/api/admin/festival", async (req, res, next) => {
  try {
    const body = z.object({
      name: z.string().optional(),
      dates: z.string().optional(),
      venue: z.string().optional(),
      dataVerified: z.boolean().optional(),
    }).parse(req.body);
    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.dates !== undefined) update.dates = body.dates;
    if (body.venue !== undefined) update.venue = body.venue;
    if (body.dataVerified !== undefined) update.data_verified = body.dataVerified;
    if (Object.keys(update).length === 0) throw new HttpError(400, "Provide at least one festival field to update.");
    const { rows } = await query(
      `UPDATE festival_config SET ${Object.keys(update).map((column, i) => `"${column}" = $${i + 1}`).join(", ")}
       WHERE id = $${Object.keys(update).length + 1} RETURNING *`,
      [...Object.values(update), "colours-2027"],
    );
    if (!rows[0]) throw new HttpError(404, "Festival configuration not found.");
    invalidateFestivalCache();
    res.json({ festival: rows[0] });
  } catch (error) {
    next(error);
  }
});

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
    const { rows } = await query(
      `INSERT INTO events (title, description, category, venue, day_iso, start_time, end_time, featured, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [body.title, body.description, body.category, body.venue, body.dayIso, body.startTime, body.endTime, body.featured, body.status],
    );
    invalidateFestivalCache();
    res.status(201).json({ event: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/api/admin/events/:id", async (req, res, next) => {
  try {
    const body = EventSchema.partial().parse(req.body);
    const update: Record<string, unknown> = {};
    if (body.title !== undefined) update.title = body.title;
    if (body.description !== undefined) update.description = body.description;
    if (body.category !== undefined) update.category = body.category;
    if (body.venue !== undefined) update.venue = body.venue;
    if (body.dayIso !== undefined) update.day_iso = body.dayIso;
    if (body.startTime !== undefined) update.start_time = body.startTime;
    if (body.endTime !== undefined) update.end_time = body.endTime;
    if (body.featured !== undefined) update.featured = body.featured;
    if (body.status !== undefined) update.status = body.status;
    if (Object.keys(update).length === 0) throw new HttpError(400, "Provide at least one event field to update.");
    const event = await updateRow("events", "id", req.params.id, update);
    if (!event) throw new HttpError(404, "Event not found.");
    invalidateFestivalCache();
    res.json({ event });
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/api/admin/events/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM events WHERE id = $1", [req.params.id]);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/api/admin/slots/:id", async (req, res, next) => {
  try {
    const body = z.object({
      availability: z.enum(["available", "occupied", "reserved"]).optional(),
      stallId: z.string().nullable().optional(),
    }).parse(req.body);
    const patch: Record<string, unknown> = {};
    if (body.availability !== undefined) patch.availability = body.availability;
    if (body.stallId !== undefined) patch.stall_id = body.stallId;
    if (Object.keys(patch).length === 0) throw new HttpError(400, "Provide a slot field to update.");
    const slot = await updateRow("map_slots", "id", req.params.id, patch);
    if (!slot) throw new HttpError(404, "Map slot not found.");
    invalidateFestivalCache();
    res.json({ slot });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/api/admin/users", async (_req, res, next) => {
  try {
    const { rows } = await query("SELECT * FROM profiles ORDER BY created_at DESC");
    res.json({ users: rows });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/api/admin/users/:id/role", async (req, res, next) => {
  try {
    const body = z.object({ role: z.enum(["user", "manager", "admin"]) }).parse(req.body);
    const user = await updateRow("profiles", "id", req.params.id, { role: body.role });
    if (!user) throw new HttpError(404, "User not found.");
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/api/admin/ai-usage", async (_req, res, next) => {
  try {
    const { rows } = await query("SELECT * FROM ai_provider_usage ORDER BY created_at DESC LIMIT 200");
    res.json({ usage: rows });
  } catch (error) {
    next(error);
  }
});

function isProhibitedCategoryInput(value?: string | null): boolean {
  if (!value) return false;
  const lower = value.trim().toLowerCase();
  return lower.startsWith("prohibited-") || PROHIBITED_GAME_NAMES.some((name) => name.toLowerCase() === lower);
}

adminRouter.get("/api/admin/overview", async (_req, res, next) => {
  try {
    const context = await loadFestivalContext();
    res.json({
      festival: context.festival,
      stats: context.stats,
      categories: context.categories,
      prohibitedGames: context.prohibitedGames,
      stalls: context.stalls,
      menuItems: context.menuItems,
      offers: context.offers,
      events: context.events,
      facilities: context.facilities,
      announcements: context.announcements,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/api/admin/stalls/:id", async (req, res, next) => {
  try {
    const body = z.object({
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
    }).parse(req.body);
    if (
      isProhibitedCategoryInput(body.subcategoryId) ||
      isProhibitedCategoryInput(body.gameName) ||
      body.categoryIds?.some((category) => isProhibitedCategoryInput(category))
    ) {
      throw new HttpError(400, "Prohibited games (Dice, Cards, Lucky 7, Colour Ball) cannot be assigned.");
    }

    const { rows: currentRows } = await query("SELECT * FROM stalls WHERE id = $1", [req.params.id]);
    const existing = currentRows[0];
    const stallNumber = existing?.stall_number ?? req.params.id.match(/(\d{3})$/)?.[1];
    const patch: Record<string, unknown> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.vendor !== undefined) patch.vendor = body.vendor;
    if (body.mainCategory !== undefined) patch.main_category = body.mainCategory;
    if (body.subcategoryId !== undefined) patch.subcategory_id = body.subcategoryId;
    if (body.categoryIds !== undefined) patch.category_ids = body.categoryIds;
    if (body.allocationStatus !== undefined) {
      patch.allocation_status = body.allocationStatus;
      if (body.status === undefined) {
        patch.status = body.allocationStatus === "confirmed"
          ? "active"
          : body.allocationStatus === "suspended" ? "suspended" : "pending";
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

    let stall: import("pg").QueryResultRow | null | undefined = existing;
    if (existing && Object.keys(patch).length) {
      stall = await updateRow("stalls", "id", req.params.id, patch);
    } else if (!existing) {
      const number = stallNumber ?? "000";
      const slotId = `P${number}`;
      await query(
        `INSERT INTO map_slots (id, number, x, y, width, height, side, zone, coordinates_verified, availability)
         VALUES ($1, $2, $3, $4, 54, 46, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET x = EXCLUDED.x, y = EXCLUDED.y, side = EXCLUDED.side,
           zone = EXCLUDED.zone, coordinates_verified = EXCLUDED.coordinates_verified`,
        [
          slotId, number, Math.round(body.x ?? 0), Math.round(body.y ?? 0), body.side ?? "pending",
          body.zone ?? (body.mainCategory === "games" ? "game_zone" : "food_zone"),
          Boolean(body.coordinatesVerified), body.allocationStatus === "confirmed" ? "occupied" : "available",
        ],
      );
      const values = {
        id: req.params.id,
        slot_id: slotId,
        stall_number: number,
        name: body.name ?? `Pending Allocation — Stall #${number}`,
        vendor: body.vendor ?? "Pending Auction Allocation",
        main_category: body.mainCategory ?? "unassigned",
        allocation_status: body.allocationStatus ?? "pending_allocation",
        status: body.status ?? "pending",
        ...patch,
      };
      const columns = Object.keys(values);
      const { rows } = await query(
        `INSERT INTO stalls (${columns.map((column) => `"${column}"`).join(", ")})
         VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")}) RETURNING *`,
        Object.values(values),
      );
      stall = rows[0];
    }
    if (!stall) throw new HttpError(404, "Stall not found.");

    if (
      stall.slot_id &&
      [body.x, body.y, body.lat, body.lng, body.side, body.zone, body.coordinatesVerified].some((value) => value !== undefined)
    ) {
      const slotPatch: Record<string, unknown> = {};
      if (body.x !== undefined) slotPatch.x = Math.round(body.x);
      if (body.y !== undefined) slotPatch.y = Math.round(body.y);
      if (body.lat !== undefined) slotPatch.lat = body.lat;
      if (body.lng !== undefined) slotPatch.lng = body.lng;
      if (body.side !== undefined) slotPatch.side = body.side;
      if (body.zone !== undefined) slotPatch.zone = body.zone;
      if (body.coordinatesVerified !== undefined) slotPatch.coordinates_verified = body.coordinatesVerified;
      await updateRow("map_slots", "id", stall.slot_id, slotPatch);
    }
    invalidateFestivalCache();
    res.json({ stall });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/stalls/:stallId/menu", async (req, res, next) => {
  try {
    const body = z.object({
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
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO menu_items
       (id, stall_id, name, price, diet, section, category_id, description, image, available, popular, featured)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        `${req.params.stallId}-${Date.now()}`, req.params.stallId, body.name, body.price, body.diet,
        body.section, body.categoryId ?? null, body.description, body.image ?? null, body.available, body.popular, body.featured,
      ],
    );
    invalidateFestivalCache();
    res.status(201).json({ item: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/api/admin/menu/:id", async (req, res, next) => {
  try {
    const body = z.object({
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
    }).parse(req.body);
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
    if (Object.keys(patch).length === 0) throw new HttpError(400, "Provide at least one menu field to update.");
    const item = await updateRow("menu_items", "id", req.params.id, patch);
    if (!item) throw new HttpError(404, "Menu item not found.");
    invalidateFestivalCache();
    res.json({ item });
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/api/admin/menu/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM menu_items WHERE id = $1", [req.params.id]);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/stalls/:stallId/offers", async (req, res, next) => {
  try {
    const body = z.object({
      title: z.string().min(2).max(140),
      type: z.string().default("Combo"),
      description: z.string().max(500).default(""),
      originalPrice: z.number().nonnegative(),
      offerPrice: z.number().nonnegative(),
      validFrom: z.string().min(8),
      validTo: z.string().min(8),
      image: z.string().default("/img/biryani.jpg"),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO offers
       (id, stall_id, title, type, description, original_price, offer_price, valid_from, valid_to, image, approval_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'approved') RETURNING *`,
      [
        `offer-${req.params.stallId}-${Date.now()}`, req.params.stallId, body.title, body.type,
        body.description, body.originalPrice, body.offerPrice, body.validFrom, body.validTo, body.image,
      ],
    );
    invalidateFestivalCache();
    res.status(201).json({ offer: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/categories", async (req, res, next) => {
  try {
    const body = z.object({
      id: z.string().min(2).max(80),
      name: z.string().min(2).max(100),
      short: z.string().min(1).max(30),
      section: z.enum(["food", "games"]),
      image: z.string().default("/img/biryani.jpg"),
      blurb: z.string().max(300).default(""),
      sortOrder: z.number().int().default(200),
    }).parse(req.body);
    if (isProhibitedCategoryInput(body.name) || isProhibitedCategoryInput(body.id)) {
      throw new HttpError(400, "Prohibited game categories (Dice, Cards, Lucky 7, Colour Ball) cannot be added.");
    }
    const { rows } = await query(
      `INSERT INTO categories (id, name, short, section, image, blurb, sort_order, is_selectable, is_prohibited, is_official)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, false, true)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, short = EXCLUDED.short,
         section = EXCLUDED.section, image = EXCLUDED.image, blurb = EXCLUDED.blurb,
         sort_order = EXCLUDED.sort_order, is_selectable = true, is_prohibited = false, is_official = true
       RETURNING *`,
      [body.id, body.name, body.short, body.section, body.image, body.blurb, body.sortOrder],
    );
    invalidateFestivalCache();
    res.status(201).json({ category: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/announcements", async (req, res, next) => {
  try {
    const body = z.object({
      title: z.string().min(2).max(180),
      body: z.string().min(2).max(1500),
      category: z.string().default("general"),
      pinned: z.boolean().default(false),
      active: z.boolean().default(true),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO festival_announcements (title, body, category, pinned, active)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [body.title, body.body, body.category, body.pinned, body.active],
    );
    invalidateFestivalCache();
    res.status(201).json({ announcement: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/api/admin/announcements/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM festival_announcements WHERE id = $1", [req.params.id]);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/facilities", async (req, res, next) => {
  try {
    const body = z.object({
      id: z.string().min(2).max(80),
      name: z.string().min(2).max(120),
      type: z.enum(["entrance", "stage", "water", "first_aid", "restroom", "parking", "help_desk", "seating"]),
      description: z.string().max(400).default(""),
      x: z.number().int().nullable().optional(),
      y: z.number().int().nullable().optional(),
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO facilities (id, name, type, description, x, y, lat, lng, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type,
         description = EXCLUDED.description, x = EXCLUDED.x, y = EXCLUDED.y,
         lat = EXCLUDED.lat, lng = EXCLUDED.lng, status = 'active'
       RETURNING *`,
      [body.id, body.name, body.type, body.description, body.x ?? null, body.y ?? null, body.lat ?? null, body.lng ?? null],
    );
    invalidateFestivalCache();
    res.status(201).json({ facility: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/upload-image", async (req, res, next) => {
  try {
    const body = z.object({
      fileName: z.string().min(1).max(120),
      contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      base64: z.string().min(10).max(4_200_000).regex(/^[A-Za-z0-9+/]*={0,2}$/),
    }).parse(req.body);
    const url = await saveUploadedImage(
      req.user!.id,
      body.fileName,
      body.contentType,
      body.base64,
      `${req.protocol}://${req.get("host")}`,
    );
    res.status(201).json({ url });
  } catch (error) {
    next(error);
  }
});

adminRouter.put("/api/admin/contest/config", async (req, res, next) => {
  try {
    const body = z.object({
      title: z.string().trim().min(2).max(120).optional(),
      prize1: z.string().trim().min(1).max(120),
      prize2: z.string().trim().min(1).max(120),
      prize3: z.string().trim().min(1).max(120),
      rules: z.string().trim().min(5).max(800).optional(),
      active: z.boolean().optional(),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO photo_contest_config (id, title, prize_1, prize_2, prize_3, rules, active, updated_at)
       VALUES ('default', COALESCE($1, 'Daily Photo Contest'), $2, $3, $4, COALESCE($5, 'One contest per calendar day (12:00 AM – 11:59 PM IST). One like per verified user per photo. All entries undergo suspicious-activity review before winners are finalized.'), COALESCE($6, true), now())
       ON CONFLICT (id) DO UPDATE SET
         title = COALESCE($1, photo_contest_config.title),
         prize_1 = EXCLUDED.prize_1,
         prize_2 = EXCLUDED.prize_2,
         prize_3 = EXCLUDED.prize_3,
         rules = COALESCE($5, photo_contest_config.rules),
         active = COALESCE($6, photo_contest_config.active),
         updated_at = now()
       RETURNING *`,
      [body.title ?? null, body.prize1, body.prize2, body.prize3, body.rules ?? null, body.active ?? null],
    );
    res.json({ config: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/api/admin/contest/finalize", async (req, res, next) => {
  try {
    const body = z.object({
      contestDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      storyIds: z.array(z.string().min(1)).max(3).optional(),
    }).parse(req.body);
    const contestDate =
      body.contestDate ?? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const cfgRes = await query<{ prize_1: string; prize_2: string; prize_3: string }>(
      "SELECT prize_1, prize_2, prize_3 FROM photo_contest_config WHERE id = 'default'",
    );
    const prizes = [
      cfgRes.rows[0]?.prize_1 ?? "Admin configured",
      cfgRes.rows[0]?.prize_2 ?? "Admin configured",
      cfgRes.rows[0]?.prize_3 ?? "Admin configured",
    ];

    const entriesRes = body.storyIds?.length
      ? await query<{ id: string; user_id: string | null; name: string; image_url: string | null; text: string; loves: number }>(
          `SELECT id, user_id, name, image_url, text, loves
           FROM stories WHERE id = ANY($1::text[])`,
          [body.storyIds],
        )
      : await query<{ id: string; user_id: string | null; name: string; image_url: string | null; text: string; loves: number }>(
          `SELECT id, user_id, name, image_url, text, loves
           FROM stories
           WHERE image_url IS NOT NULL AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date
           ORDER BY loves DESC, views DESC, created_at ASC
           LIMIT 3`,
          [contestDate],
        );

    const ordered = body.storyIds?.length
      ? body.storyIds.map((id) => entriesRes.rows.find((r) => r.id === id)).filter((x): x is NonNullable<typeof x> => Boolean(x))
      : entriesRes.rows;

    await query("DELETE FROM photo_contest_winners WHERE contest_date = $1::date", [contestDate]);
    for (let i = 0; i < ordered.length; i++) {
      const entry = ordered[i];
      await query(
        `INSERT INTO photo_contest_winners (contest_date, rank, story_id, user_id, author_name, image_url, caption, loves, prize, verified_by, verified_at)
         VALUES ($1::date, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())`,
        [contestDate, i + 1, entry.id, entry.user_id, entry.name, entry.image_url, entry.text, entry.loves, prizes[i], req.user!.id],
      );
    }

    const { rows } = await query(
      `SELECT to_char(contest_date, 'YYYY-MM-DD') AS contest_date, rank, story_id, author_name, image_url, caption, loves, prize, verified_at
       FROM photo_contest_winners WHERE contest_date = $1::date ORDER BY rank ASC`,
      [contestDate],
    );
    res.json({ ok: true, contestDate, winners: rows });
  } catch (error) {
    next(error);
  }
});
