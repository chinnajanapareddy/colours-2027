import { Router } from "express";
import { z } from "zod";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const userRouter = Router();

userRouter.use("/api/user", requireAuth);

userRouter.get("/api/user/preferences", async (req, res, next) => {
  try {
    const { rows } = await query(
      "SELECT * FROM user_preferences WHERE user_id = $1",
      [req.user!.id],
    );
    res.json({ preferences: rows[0] ?? { diet: "any", default_budget: null, favourite_categories: [] } });
  } catch (error) {
    next(error);
  }
});

userRouter.put("/api/user/preferences", async (req, res, next) => {
  try {
    const body = z.object({
      diet: z.enum(["any", "veg", "nonveg"]).default("any"),
      defaultBudget: z.number().nonnegative().nullable().optional(),
      favouriteCategories: z.array(z.string()).default([]),
    }).parse(req.body);
    const { rows } = await query(
      `INSERT INTO user_preferences (user_id, diet, default_budget, favourite_categories)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET diet = EXCLUDED.diet,
         default_budget = EXCLUDED.default_budget, favourite_categories = EXCLUDED.favourite_categories
       RETURNING *`,
      [req.user!.id, body.diet, body.defaultBudget ?? null, body.favouriteCategories],
    );
    res.json({ preferences: rows[0] });
  } catch (error) {
    next(error);
  }
});

userRouter.get("/api/user/favourites", async (req, res, next) => {
  try {
    const { rows } = await query(
      "SELECT * FROM user_favourites WHERE user_id = $1 ORDER BY created_at DESC",
      [req.user!.id],
    );
    res.json({ favourites: rows });
  } catch (error) {
    next(error);
  }
});

userRouter.post("/api/user/favourites", async (req, res, next) => {
  try {
    const body = z.object({
      stallId: z.string().optional(),
      menuItemId: z.string().optional(),
    }).refine((value) => Boolean(value.stallId || value.menuItemId), "Provide stallId or menuItemId").parse(req.body);
    const { rows } = await query(
      `INSERT INTO user_favourites (user_id, stall_id, menu_item_id)
       VALUES ($1, $2, $3) RETURNING *`,
      [req.user!.id, body.stallId ?? null, body.menuItemId ?? null],
    );
    res.status(201).json({ favourite: rows[0] });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      next(new HttpError(409, "That item is already in your favourites."));
      return;
    }
    next(error);
  }
});

userRouter.delete("/api/user/favourites/:id", async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    await query("DELETE FROM user_favourites WHERE id = $1 AND user_id = $2", [id, req.user!.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

const ItinerarySchema = z.object({
  title: z.string().min(1).max(140).default("My COLOURS 2027 Plan"),
  date: z.string().min(8),
  arrive: z.string().min(4),
  depart: z.string().min(4),
  budgetPerPerson: z.number().nonnegative().nullable().optional(),
  groupSize: z.number().int().min(1).max(50).default(1),
  items: z.array(z.record(z.string(), z.unknown())).default([]),
  source: z.enum(["agent", "draft", "manual"]).default("agent"),
});

userRouter.get("/api/user/itineraries", async (req, res, next) => {
  try {
    const { rows } = await query(
      "SELECT * FROM saved_itineraries WHERE user_id = $1 ORDER BY updated_at DESC",
      [req.user!.id],
    );
    res.json({ itineraries: rows });
  } catch (error) {
    next(error);
  }
});

userRouter.post("/api/user/itineraries", async (req, res, next) => {
  try {
    const body = ItinerarySchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO saved_itineraries
        (user_id, title, date, arrive, depart, budget_per_person, group_size, items, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        req.user!.id,
        body.title,
        body.date,
        body.arrive,
        body.depart,
        body.budgetPerPerson ?? null,
        body.groupSize,
        JSON.stringify(body.items),
        body.source,
      ],
    );
    res.status(201).json({ itinerary: rows[0] });
  } catch (error) {
    next(error);
  }
});

userRouter.patch("/api/user/itineraries/:id", async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = ItinerarySchema.partial().parse(req.body);
    const values: Record<string, unknown> = {};
    if (body.title !== undefined) values.title = body.title;
    if (body.date !== undefined) values.date = body.date;
    if (body.arrive !== undefined) values.arrive = body.arrive;
    if (body.depart !== undefined) values.depart = body.depart;
    if (body.budgetPerPerson !== undefined) values.budget_per_person = body.budgetPerPerson;
    if (body.groupSize !== undefined) values.group_size = body.groupSize;
    if (body.items !== undefined) values.items = JSON.stringify(body.items);
    if (body.source !== undefined) values.source = body.source;
    if (Object.keys(values).length === 0) throw new HttpError(400, "Provide at least one itinerary field to update.");

    const entries = Object.entries(values);
    const assignments = entries.map(([column], index) => `"${column}" = $${index + 1}`).join(", ");
    const { rows } = await query(
      `UPDATE saved_itineraries SET ${assignments}
       WHERE id = $${entries.length + 1} AND user_id = $${entries.length + 2} RETURNING *`,
      [...entries.map(([, value]) => value), id, req.user!.id],
    );
    if (!rows[0]) throw new HttpError(404, "Itinerary not found.");
    res.json({ itinerary: rows[0] });
  } catch (error) {
    next(error);
  }
});

userRouter.delete("/api/user/itineraries/:id", async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    await query("DELETE FROM saved_itineraries WHERE id = $1 AND user_id = $2", [id, req.user!.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
