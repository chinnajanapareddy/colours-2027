import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db/pool.js";
import { saveUploadedImage } from "../files/media.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const ownerRouter = Router();

ownerRouter.use("/api/owner", requireAuth);

interface OwnerContext {
  accountId: string;
  userId: string;
  stallId: string;
  planId: string;
  planName: string;
  planTagline: string;
  maxFoodItems: number;
  entitlements: Record<string, unknown>;
  accountStatus: "active" | "suspended";
  expiresAt: string;
  activatedAt: string;
  assignedManagerId: string;
}

async function getActiveOwnerContext(userId: string): Promise<OwnerContext> {
  const { rows } = await query<{
    account_id: string;
    user_id: string;
    stall_id: string;
    plan_id: string;
    plan_name: string;
    plan_tagline: string;
    max_food_items: number;
    entitlements: Record<string, unknown>;
    account_status: "active" | "suspended";
    expires_at: string;
    activated_at: string;
    assigned_manager_id: string;
  }>(
    `SELECT oa.id AS account_id, oa.user_id, oa.stall_id, oa.plan_id,
            sp.name AS plan_name, sp.tagline AS plan_tagline, sp.max_food_items, sp.entitlements,
            oa.account_status, oa.expires_at, oa.activated_at, oa.assigned_manager_id
     FROM stall_owner_accounts oa
     JOIN subscription_plans sp ON sp.id = oa.plan_id
     WHERE oa.user_id = $1
     LIMIT 1`,
    [userId],
  );
  const ctx = rows[0];
  if (!ctx) {
    throw new HttpError(403, "No activated stall owner account found. Complete onboarding and wait for admin activation.");
  }
  if (ctx.account_status !== "active") {
    throw new HttpError(403, "Your stall owner account is currently suspended. Contact an administrator.");
  }
  if (new Date(ctx.expires_at).getTime() <= Date.now()) {
    throw new HttpError(403, "Your subscription has expired. Contact an administrator to renew.");
  }
  return {
    accountId: ctx.account_id,
    userId: ctx.user_id,
    stallId: ctx.stall_id,
    planId: ctx.plan_id,
    planName: ctx.plan_name,
    planTagline: ctx.plan_tagline,
    maxFoodItems: ctx.max_food_items,
    entitlements: ctx.entitlements ?? {},
    accountStatus: ctx.account_status,
    expiresAt: ctx.expires_at,
    activatedAt: ctx.activated_at,
    assignedManagerId: ctx.assigned_manager_id,
  };
}

const OwnerMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  price: z.coerce.number().min(0).max(50000),
  diet: z.enum(["veg", "nonveg", "egg"]),
  section: z.string().trim().min(1).max(60).default("Mains"),
  description: z.string().trim().max(400).default(""),
  image: z.string().trim().max(500).nullable().optional(),
  available: z.boolean().default(true),
});

const OwnerOfferSchema = z.object({
  title: z.string().trim().min(3).max(120),
  type: z.enum(["Combo", "Discount", "Student Deal", "Flash Offer"]).default("Combo"),
  description: z.string().trim().max(400).default(""),
  originalPrice: z.coerce.number().min(0).max(50000),
  offerPrice: z.coerce.number().min(0).max(50000),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  image: z.string().trim().max(500).optional(),
});

ownerRouter.get("/api/owner/dashboard", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    const [stallRes, managerRes, menuRes, offersRes, paymentsRes] = await Promise.all([
      query(
        `SELECT id, stall_number, name, vendor, tagline, description, main_category, image, status, featured
         FROM stalls WHERE id = $1`,
        [ctx.stallId],
      ),
      query(
        `SELECT id, full_name, email, mobile FROM profiles WHERE id = $1`,
        [ctx.assignedManagerId],
      ),
      query(
        `SELECT id, name, price, diet, section, description, image, available, created_at
         FROM menu_items WHERE stall_id = $1 ORDER BY created_at DESC`,
        [ctx.stallId],
      ),
      query(
        `SELECT id, title, type, description, original_price, offer_price, valid_from, valid_to, image, approval_status, created_at
         FROM offers WHERE stall_id = $1 ORDER BY created_at DESC`,
        [ctx.stallId],
      ),
      query(
        `SELECT sp.id, sp.amount_inr, sp.utr_number, sp.payment_status, sp.created_at, sp.verified_at,
                a.application_code
         FROM subscription_payments sp
         JOIN stall_owner_applications a ON a.id = sp.application_id
         JOIN stall_owner_accounts oa ON oa.application_id = a.id
         WHERE oa.id = $1
         ORDER BY sp.created_at DESC`,
        [ctx.accountId],
      ),
    ]);

    res.json({
      account: {
        id: ctx.accountId,
        status: ctx.accountStatus,
        planId: ctx.planId,
        planName: ctx.planName,
        planTagline: ctx.planTagline,
        maxFoodItems: ctx.maxFoodItems,
        entitlements: ctx.entitlements,
        expiresAt: ctx.expiresAt,
        activatedAt: ctx.activatedAt,
      },
      stall: stallRes.rows[0] ?? null,
      assignedManager: managerRes.rows[0] ?? null,
      menuItems: menuRes.rows,
      offers: offersRes.rows,
      payments: paymentsRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

ownerRouter.post("/api/owner/menu", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    const body = OwnerMenuItemSchema.parse(req.body);

    const created = await withTransaction(async (client) => {
      const countRes = await client.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM menu_items WHERE stall_id = $1`,
        [ctx.stallId],
      );
      const count = Number(countRes.rows[0]?.count ?? 0);
      if (count >= ctx.maxFoodItems) {
        throw new HttpError(
          403,
          `Your ${ctx.planName} plan allows up to ${ctx.maxFoodItems} food items. Remove an item or upgrade your plan.`,
        );
      }

      const id = `item-${randomUUID().slice(0, 8)}`;
      const { rows } = await client.query(
        `INSERT INTO menu_items (id, stall_id, name, price, diet, section, description, image, available)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [id, ctx.stallId, body.name, body.price, body.diet, body.section, body.description, body.image ?? null, body.available],
      );
      return rows[0];
    });

    res.status(201).json({ item: created });
  } catch (error) {
    next(error);
  }
});

ownerRouter.patch("/api/owner/menu/:itemId", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    const body = OwnerMenuItemSchema.partial().parse(req.body);

    const { rows } = await query(
      `UPDATE menu_items
       SET name = COALESCE($3, name),
           price = COALESCE($4, price),
           diet = COALESCE($5, diet),
           section = COALESCE($6, section),
           description = COALESCE($7, description),
           image = COALESCE($8, image),
           available = COALESCE($9, available),
           updated_at = now()
       WHERE id = $1 AND stall_id = $2
       RETURNING *`,
      [
        req.params.itemId,
        ctx.stallId,
        body.name ?? null,
        body.price ?? null,
        body.diet ?? null,
        body.section ?? null,
        body.description ?? null,
        body.image ?? null,
        body.available ?? null,
      ],
    );
    if (!rows[0]) throw new HttpError(404, "Menu item not found for your stall.");
    res.json({ item: rows[0] });
  } catch (error) {
    next(error);
  }
});

ownerRouter.patch("/api/owner/menu/:itemId/availability", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    const body = z.object({ available: z.boolean() }).parse(req.body);
    const { rows } = await query(
      `UPDATE menu_items SET available = $3, updated_at = now()
       WHERE id = $1 AND stall_id = $2 RETURNING *`,
      [req.params.itemId, ctx.stallId, body.available],
    );
    if (!rows[0]) throw new HttpError(404, "Menu item not found for your stall.");
    res.json({ item: rows[0] });
  } catch (error) {
    next(error);
  }
});

ownerRouter.delete("/api/owner/menu/:itemId", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    const { rowCount } = await query(
      `DELETE FROM menu_items WHERE id = $1 AND stall_id = $2`,
      [req.params.itemId, ctx.stallId],
    );
    if (!rowCount) throw new HttpError(404, "Menu item not found for your stall.");
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

ownerRouter.post("/api/owner/offers", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    if (!ctx.entitlements.homepage_offers) {
      throw new HttpError(403, `Promotional offers require the Growth or Premium plan (current plan: ${ctx.planName}).`);
    }
    const body = OwnerOfferSchema.parse(req.body);
    if (body.offerPrice > body.originalPrice) {
      throw new HttpError(400, "Offer price cannot exceed original price.");
    }
    const id = `offer-${randomUUID().slice(0, 8)}`;
    const { rows } = await query(
      `INSERT INTO offers (id, stall_id, title, type, description, original_price, offer_price, valid_from, valid_to, image, approval_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
       RETURNING *`,
      [
        id,
        ctx.stallId,
        body.title,
        body.type,
        body.description,
        body.originalPrice,
        body.offerPrice,
        body.validFrom,
        body.validTo,
        body.image || "/img/biryani.jpg",
      ],
    );
    res.status(201).json({ offer: rows[0] });
  } catch (error) {
    next(error);
  }
});

ownerRouter.delete("/api/owner/offers/:offerId", async (req, res, next) => {
  try {
    const ctx = await getActiveOwnerContext(req.user!.id);
    const { rowCount } = await query(
      `DELETE FROM offers WHERE id = $1 AND stall_id = $2`,
      [req.params.offerId, ctx.stallId],
    );
    if (!rowCount) throw new HttpError(404, "Offer not found for your stall.");
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

ownerRouter.post("/api/owner/upload-image", async (req, res, next) => {
  try {
    await getActiveOwnerContext(req.user!.id);
    const body = z.object({
      fileName: z.string().trim().min(1).max(120),
      contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      base64: z.string().min(20),
    }).parse(req.body);
    const url = await saveUploadedImage(
      req.user!.id,
      body.fileName,
      body.contentType,
      body.base64,
      `${req.protocol}://${req.get("host")}`,
      "owners",
    );
    res.status(201).json({ url });
  } catch (error) {
    next(error);
  }
});
