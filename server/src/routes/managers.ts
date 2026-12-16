import { Router } from "express";
import { z } from "zod";
import { invalidateFestivalCache } from "../cache/festivalCache.js";
import { supabaseAdminConfigured, supabaseConfigured } from "../config/env.js";
import { getSupabaseAdmin, getSupabaseForUser } from "../db/supabase.js";
import { requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const managersRouter = Router();

managersRouter.use("/api/manager", requireRole("manager", "admin"));

const MenuItemSchema = z.object({
  name: z.string().min(1).max(120),
  price: z.number().nonnegative(),
  diet: z.enum(["veg", "nonveg", "egg"]),
  section: z.string().min(1).max(60).default("Mains"),
  categoryId: z.string().nullable().optional(),
  description: z.string().max(400).default(""),
  image: z.string().max(1000).nullable().optional(),
  available: z.boolean().default(true),
  popular: z.boolean().default(false),
  featured: z.boolean().default(false),
});

const OfferSchema = z.object({
  title: z.string().min(2).max(140),
  type: z.string().min(2).max(40).default("Combo"),
  description: z.string().max(500).default(""),
  originalPrice: z.number().nonnegative(),
  offerPrice: z.number().nonnegative(),
  validFrom: z.string().min(8),
  validTo: z.string().min(8),
  image: z.string().default("/img/biryani.jpg"),
});

async function getAssignedStallIds(userId: string, accessToken: string, isAdmin: boolean): Promise<string[]> {
  const sb = supabaseAdminConfigured ? getSupabaseAdmin() : getSupabaseForUser(accessToken);
  if (isAdmin) {
    const { data } = await sb.from("stalls").select("id").order("name");
    return (data ?? []).map((s: { id: string }) => s.id);
  }

  const [{ data: viaJoin }, { data: viaOwner }] = await Promise.all([
    sb.from("stall_managers").select("stall_id").eq("manager_id", userId).limit(10),
    sb.from("stalls").select("id").eq("owner_id", userId).limit(10),
  ]);

  const set = new Set<string>();
  for (const r of viaJoin ?? []) set.add((r as { stall_id: string }).stall_id);
  for (const r of viaOwner ?? []) set.add((r as { id: string }).id);
  return Array.from(set).slice(0, 10);
}

async function assertAssignedStall(
  userId: string,
  accessToken: string,
  isAdmin: boolean,
  stallId: string,
): Promise<void> {
  if (isAdmin) return;
  const assigned = await getAssignedStallIds(userId, accessToken, false);
  if (!assigned.includes(stallId)) {
    throw new HttpError(403, "Forbidden: you are not assigned to manage this stall.");
  }
}

/** Manager dashboard overview: returns only assigned stalls (max 10), menus, and offers */
managersRouter.get("/api/manager/stalls", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const isAdmin = req.user!.role === "admin";
    const assignedIds = await getAssignedStallIds(req.user!.id, req.user!.accessToken, isAdmin);

    if (assignedIds.length === 0) {
      return res.json({ stalls: [], menuItems: [], offers: [] });
    }

    const sb = getSupabaseForUser(req.user!.accessToken);
    const [stallsRes, menuRes, offersRes] = await Promise.all([
      sb.from("stalls").select("*").in("id", assignedIds).order("name"),
      sb.from("menu_items").select("*").in("stall_id", assignedIds).order("section"),
      sb.from("offers").select("*").in("stall_id", assignedIds).order("created_at", { ascending: false }),
    ]);

    if (stallsRes.error) throw new HttpError(500, stallsRes.error.message);

    res.json({
      stalls: stallsRes.data ?? [],
      menuItems: menuRes.data ?? [],
      offers: offersRes.data ?? [],
    });
  } catch (err) {
    next(err);
  }
});

/** Update an assigned stall's profile */
managersRouter.patch("/api/manager/stalls/:stallId", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const { stallId } = req.params;
    await assertAssignedStall(req.user!.id, req.user!.accessToken, req.user!.role === "admin", stallId);

    const body = z
      .object({
        name: z.string().min(2).max(120).optional(),
        tagline: z.string().max(180).optional(),
        description: z.string().max(1500).optional(),
        image: z.string().optional(),
        logoUrl: z.string().url().nullable().optional(),
        bannerUrl: z.string().url().nullable().optional(),
        gameName: z.string().max(120).nullable().optional(),
        gameRules: z.string().max(1000).nullable().optional(),
        gameDuration: z.string().max(80).nullable().optional(),
        gamePrice: z.number().nonnegative().nullable().optional(),
      })
      .parse(req.body);

    const update: Record<string, unknown> = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.tagline !== undefined) update.tagline = body.tagline;
    if (body.description !== undefined) update.description = body.description;
    if (body.image !== undefined) update.image = body.image;
    if (body.logoUrl !== undefined) update.logo_url = body.logoUrl;
    if (body.bannerUrl !== undefined) update.banner_url = body.bannerUrl;
    if (body.gameName !== undefined) update.game_name = body.gameName;
    if (body.gameRules !== undefined) update.game_rules = body.gameRules;
    if (body.gameDuration !== undefined) update.game_duration = body.gameDuration;
    if (body.gamePrice !== undefined) update.game_price = body.gamePrice;

    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb.from("stalls").update(update).eq("id", stallId).select("*").single();
    if (error) throw new HttpError(400, error.message);

    invalidateFestivalCache();
    res.json({ stall: data });
  } catch (err) {
    next(err);
  }
});

/** Create menu item for an assigned stall */
managersRouter.post("/api/manager/stalls/:stallId/menu", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const { stallId } = req.params;
    await assertAssignedStall(req.user!.id, req.user!.accessToken, req.user!.role === "admin", stallId);

    const body = MenuItemSchema.parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);
    const id = `${stallId}-${Date.now()}`;

    const { data, error } = await sb
      .from("menu_items")
      .insert({
        id,
        stall_id: stallId,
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

/** Update menu item on an assigned stall */
managersRouter.patch("/api/manager/menu/:id", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const body = MenuItemSchema.partial().parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);

    const { data: existing, error: fetchErr } = await sb
      .from("menu_items")
      .select("id, stall_id")
      .eq("id", req.params.id)
      .maybeSingle();
    if (fetchErr) throw new HttpError(500, fetchErr.message);
    if (!existing) throw new HttpError(404, "Menu item not found.");

    await assertAssignedStall(req.user!.id, req.user!.accessToken, req.user!.role === "admin", existing.stall_id);

    const updatePatch: Record<string, unknown> = {};
    if (body.name !== undefined) updatePatch.name = body.name;
    if (body.price !== undefined) updatePatch.price = body.price;
    if (body.diet !== undefined) updatePatch.diet = body.diet;
    if (body.section !== undefined) updatePatch.section = body.section;
    if (body.categoryId !== undefined) updatePatch.category_id = body.categoryId;
    if (body.description !== undefined) updatePatch.description = body.description;
    if (body.image !== undefined) updatePatch.image = body.image;
    if (body.available !== undefined) updatePatch.available = body.available;
    if (body.popular !== undefined) updatePatch.popular = body.popular;
    if (body.featured !== undefined) updatePatch.featured = body.featured;

    const { data, error } = await sb.from("menu_items").update(updatePatch).eq("id", req.params.id).select("*").single();
    if (error) throw new HttpError(400, error.message);

    invalidateFestivalCache();
    res.json({ item: data });
  } catch (err) {
    next(err);
  }
});

/** Delete menu item on an assigned stall */
managersRouter.delete("/api/manager/menu/:id", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);

    const { data: existing, error: fetchErr } = await sb
      .from("menu_items")
      .select("id, stall_id")
      .eq("id", req.params.id)
      .maybeSingle();
    if (fetchErr) throw new HttpError(500, fetchErr.message);
    if (!existing) throw new HttpError(404, "Menu item not found.");

    await assertAssignedStall(req.user!.id, req.user!.accessToken, req.user!.role === "admin", existing.stall_id);

    const { error } = await sb.from("menu_items").delete().eq("id", req.params.id);
    if (error) throw new HttpError(400, error.message);

    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/** Create offer for an assigned stall (pending Admin approval unless created by Admin) */
managersRouter.post("/api/manager/stalls/:stallId/offers", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const { stallId } = req.params;
    await assertAssignedStall(req.user!.id, req.user!.accessToken, req.user!.role === "admin", stallId);

    const body = OfferSchema.parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);
    const id = `offer-${stallId}-${Date.now()}`;

    const { data, error } = await sb
      .from("offers")
      .insert({
        id,
        stall_id: stallId,
        title: body.title,
        type: body.type,
        description: body.description,
        original_price: body.originalPrice,
        offer_price: body.offerPrice,
        valid_from: body.validFrom,
        valid_to: body.validTo,
        image: body.image,
        approval_status: req.user!.role === "admin" ? "approved" : "pending",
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

/** Upload a food/stall image to Supabase Storage (colours-media bucket) */
managersRouter.post("/api/manager/upload-image", async (req, res, next) => {
  try {
    if (!supabaseAdminConfigured) {
      throw new HttpError(503, "Supabase Storage is not configured.");
    }
    const body = z
      .object({
        fileName: z.string().min(1).max(120),
        contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64: z.string().min(10),
      })
      .parse(req.body);

    const sb = getSupabaseAdmin();
    const bucket = "colours-media";
    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === bucket)) {
      await sb.storage.createBucket(bucket, { public: true });
    }

    const ext = body.contentType === "image/png" ? "png" : body.contentType === "image/webp" ? "webp" : "jpg";
    const safeName = body.fileName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
    const objectPath = `managers/${req.user!.id}/${Date.now()}-${safeName}.${ext}`;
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
