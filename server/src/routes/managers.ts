import { Router } from "express";
import { z } from "zod";
import { saveUploadedImage } from "../files/media.js";
import { query } from "../db/pool.js";
import { updateRow } from "../db/records.js";
import { requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { invalidateFestivalCache } from "../cache/festivalCache.js";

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

// Updates must not reuse the create schema: its defaults would overwrite every field
// the request left out (e.g. "mark sold out" would erase the description).
const MenuItemPatchSchema = z.object({
  name: MenuItemSchema.shape.name.optional(),
  price: MenuItemSchema.shape.price.optional(),
  diet: MenuItemSchema.shape.diet.optional(),
  section: z.string().min(1).max(60).optional(),
  categoryId: z.string().nullable().optional(),
  description: z.string().max(400).optional(),
  image: z.string().max(1000).nullable().optional(),
  available: z.boolean().optional(),
  popular: z.boolean().optional(),
  featured: z.boolean().optional(),
});

const OfferSchema = z.object({
  title: z.string().min(2).max(140),
  type: z.string().min(2).max(40).default("Combo"),
  description: z.string().max(500).default(""),
  originalPrice: z.number().nonnegative(),
  offerPrice: z.number().nonnegative(),
  validFrom: z.string().date(),
  validTo: z.string().date(),
  image: z.string().default("/img/biryani.jpg"),
}).superRefine((offer, ctx) => {
  if (offer.offerPrice > offer.originalPrice) {
    ctx.addIssue({
      code: "custom",
      path: ["offerPrice"],
      message: "Offer price cannot exceed the original price.",
    });
  }
  if (offer.validFrom > offer.validTo) {
    ctx.addIssue({
      code: "custom",
      path: ["validTo"],
      message: "Offer end date must be on or after the start date.",
    });
  }
});

const OfferPatchSchema = z.object({
  title: z.string().min(2).max(140).optional(),
  type: z.string().min(2).max(40).optional(),
  description: z.string().max(500).optional(),
  originalPrice: z.number().nonnegative().optional(),
  offerPrice: z.number().nonnegative().optional(),
  validFrom: z.string().date().optional(),
  validTo: z.string().date().optional(),
  image: z.string().max(1000).optional(),
}).refine((patch) => Object.keys(patch).length > 0, "Provide at least one offer field to update.");

async function getAssignedStallIds(userId: string, isAdmin: boolean): Promise<string[]> {
  if (isAdmin) {
    const { rows } = await query<{ id: string }>("SELECT id FROM stalls ORDER BY name");
    return rows.map((stall) => stall.id);
  }
  const { rows } = await query<{ stall_id: string }>(
    `SELECT stall_id FROM stall_managers WHERE manager_id = $1
     UNION SELECT id AS stall_id FROM stalls WHERE owner_id = $1
     LIMIT 10`,
    [userId],
  );
  return rows.map((stall) => stall.stall_id);
}

async function assertAssignedStall(userId: string, isAdmin: boolean, stallId: string): Promise<void> {
  if (isAdmin) return;
  const assigned = await getAssignedStallIds(userId, false);
  if (!assigned.includes(stallId)) {
    throw new HttpError(403, "Forbidden: you are not assigned to manage this stall.");
  }
}

managersRouter.get("/api/manager/stalls", async (req, res, next) => {
  try {
    const assignedIds = await getAssignedStallIds(req.user!.id, req.user!.role === "admin");
    if (assignedIds.length === 0) {
      res.json({ stalls: [], menuItems: [], offers: [] });
      return;
    }

    const [stalls, menuItems, offers] = await Promise.all([
      query("SELECT * FROM stalls WHERE id = ANY($1::text[]) ORDER BY name", [assignedIds]),
      query("SELECT * FROM menu_items WHERE stall_id = ANY($1::text[]) ORDER BY section", [assignedIds]),
      query("SELECT * FROM offers WHERE stall_id = ANY($1::text[]) ORDER BY created_at DESC", [assignedIds]),
    ]);
    res.json({ stalls: stalls.rows, menuItems: menuItems.rows, offers: offers.rows });
  } catch (error) {
    next(error);
  }
});

managersRouter.patch("/api/manager/stalls/:stallId", async (req, res, next) => {
  try {
    const { stallId } = req.params;
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", stallId);
    const body = z.object({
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
    }).parse(req.body);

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
    if (Object.keys(update).length === 0) throw new HttpError(400, "Provide at least one stall field to update.");

    const stall = await updateRow("stalls", "id", stallId, update);
    if (!stall) throw new HttpError(404, "Stall not found.");
    invalidateFestivalCache();
    res.json({ stall });
  } catch (error) {
    next(error);
  }
});

managersRouter.post("/api/manager/stalls/:stallId/menu", async (req, res, next) => {
  try {
    const { stallId } = req.params;
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", stallId);
    const body = MenuItemSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO menu_items
        (id, stall_id, name, price, diet, section, category_id, description, image, available, popular, featured)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        `${stallId}-${Date.now()}`, stallId, body.name, body.price, body.diet, body.section,
        body.categoryId ?? null, body.description, body.image ?? null, body.available, body.popular, body.featured,
      ],
    );
    invalidateFestivalCache();
    res.status(201).json({ item: rows[0] });
  } catch (error) {
    next(error);
  }
});

managersRouter.patch("/api/manager/menu/:id", async (req, res, next) => {
  try {
    const body = MenuItemPatchSchema.parse(req.body);
    const existing = await query<{ stall_id: string }>("SELECT stall_id FROM menu_items WHERE id = $1", [req.params.id]);
    if (!existing.rows[0]) throw new HttpError(404, "Menu item not found.");
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", existing.rows[0].stall_id);

    const fields = {
      name: body.name,
      price: body.price,
      diet: body.diet,
      section: body.section,
      category_id: body.categoryId,
      description: body.description,
      image: body.image,
      available: body.available,
      popular: body.popular,
      featured: body.featured,
    };
    const update = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
    if (Object.keys(update).length === 0) throw new HttpError(400, "Provide at least one menu field to update.");
    const item = await updateRow("menu_items", "id", req.params.id, update);
    if (!item) throw new HttpError(404, "Menu item not found.");
    invalidateFestivalCache();
    res.json({ item });
  } catch (error) {
    next(error);
  }
});

managersRouter.delete("/api/manager/menu/:id", async (req, res, next) => {
  try {
    const existing = await query<{ stall_id: string }>("SELECT stall_id FROM menu_items WHERE id = $1", [req.params.id]);
    if (!existing.rows[0]) throw new HttpError(404, "Menu item not found.");
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", existing.rows[0].stall_id);
    await query("DELETE FROM menu_items WHERE id = $1", [req.params.id]);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

managersRouter.post("/api/manager/stalls/:stallId/offers", async (req, res, next) => {
  try {
    const { stallId } = req.params;
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", stallId);
    const body = OfferSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO offers
        (id, stall_id, title, type, description, original_price, offer_price, valid_from, valid_to, image, approval_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        `offer-${stallId}-${Date.now()}`, stallId, body.title, body.type, body.description,
        body.originalPrice, body.offerPrice, body.validFrom, body.validTo, body.image,
        req.user!.role === "admin" ? "approved" : "pending",
      ],
    );
    invalidateFestivalCache();
    res.status(201).json({ offer: rows[0] });
  } catch (error) {
    next(error);
  }
});

managersRouter.patch("/api/manager/offers/:id", async (req, res, next) => {
  try {
    const existing = await query<{
      id: string;
      stall_id: string;
      title: string;
      type: string;
      description: string;
      original_price: string;
      offer_price: string;
      valid_from: string;
      valid_to: string;
      image: string;
    }>(
      `SELECT id, stall_id, title, type, description, original_price, offer_price, valid_from, valid_to, image
       FROM offers WHERE id = $1`,
      [req.params.id],
    );
    const offer = existing.rows[0];
    if (!offer) throw new HttpError(404, "Offer not found.");
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", offer.stall_id);
    const patch = OfferPatchSchema.parse(req.body);
    const nextOffer = OfferSchema.parse({
      title: offer.title,
      type: offer.type,
      description: offer.description,
      originalPrice: Number(offer.original_price),
      offerPrice: Number(offer.offer_price),
      validFrom: offer.valid_from,
      validTo: offer.valid_to,
      image: offer.image,
      ...patch,
    });
    const update: Record<string, unknown> = {
      title: nextOffer.title,
      type: nextOffer.type,
      description: nextOffer.description,
      original_price: nextOffer.originalPrice,
      offer_price: nextOffer.offerPrice,
      valid_from: nextOffer.validFrom,
      valid_to: nextOffer.validTo,
      image: nextOffer.image,
    };
    if (req.user!.role !== "admin") update.approval_status = "pending";
    const updated = await updateRow("offers", "id", req.params.id, update);
    if (!updated) throw new HttpError(404, "Offer not found.");
    invalidateFestivalCache();
    res.json({ offer: updated });
  } catch (error) {
    next(error);
  }
});

managersRouter.delete("/api/manager/offers/:id", async (req, res, next) => {
  try {
    const existing = await query<{ stall_id: string }>("SELECT stall_id FROM offers WHERE id = $1", [req.params.id]);
    if (!existing.rows[0]) throw new HttpError(404, "Offer not found.");
    await assertAssignedStall(req.user!.id, req.user!.role === "admin", existing.rows[0].stall_id);
    await query("DELETE FROM offers WHERE id = $1", [req.params.id]);
    invalidateFestivalCache();
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

managersRouter.post("/api/manager/upload-image", async (req, res, next) => {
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
