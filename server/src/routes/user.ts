import { Router } from "express";
import { z } from "zod";
import { supabaseConfigured } from "../config/env.js";
import { getSupabaseForUser } from "../db/supabase.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const userRouter = Router();

userRouter.use("/api/user", requireAuth);

userRouter.get("/api/user/preferences", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb.from("user_preferences").select("*").eq("user_id", req.user!.id).maybeSingle();
    if (error) throw new HttpError(500, error.message);
    res.json({ preferences: data ?? { diet: "any", default_budget: null, favourite_categories: [] } });
  } catch (err) {
    next(err);
  }
});

userRouter.put("/api/user/preferences", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const body = z
      .object({
        diet: z.enum(["any", "veg", "nonveg"]).default("any"),
        defaultBudget: z.number().nonnegative().nullable().optional(),
        favouriteCategories: z.array(z.string()).default([]),
      })
      .parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb
      .from("user_preferences")
      .upsert({
        user_id: req.user!.id,
        diet: body.diet,
        default_budget: body.defaultBudget ?? null,
        favourite_categories: body.favouriteCategories,
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.json({ preferences: data });
  } catch (err) {
    next(err);
  }
});

userRouter.get("/api/user/favourites", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb.from("user_favourites").select("*").order("created_at", { ascending: false });
    if (error) throw new HttpError(500, error.message);
    res.json({ favourites: data ?? [] });
  } catch (err) {
    next(err);
  }
});

userRouter.post("/api/user/favourites", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const body = z
      .object({
        stallId: z.string().optional(),
        menuItemId: z.string().optional(),
      })
      .refine((v) => Boolean(v.stallId || v.menuItemId), "Provide stallId or menuItemId")
      .parse(req.body);

    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb
      .from("user_favourites")
      .insert({
        user_id: req.user!.id,
        stall_id: body.stallId ?? null,
        menu_item_id: body.menuItemId ?? null,
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.status(201).json({ favourite: data });
  } catch (err) {
    next(err);
  }
});

userRouter.delete("/api/user/favourites/:id", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { error } = await sb.from("user_favourites").delete().eq("id", req.params.id);
    if (error) throw new HttpError(400, error.message);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const ItinerarySchema = z.object({
  title: z.string().min(1).max(140).default("My COLOURS 2027 Plan"),
  date: z.string().min(8),
  arrive: z.string().min(4),
  depart: z.string().min(4),
  budgetPerPerson: z.number().nonnegative().nullable().optional(),
  groupSize: z.number().int().min(1).max(50).default(1),
  items: z.array(z.record(z.unknown())).default([]),
  source: z.enum(["agent", "draft", "manual"]).default("agent"),
});

userRouter.get("/api/user/itineraries", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb.from("saved_itineraries").select("*").order("updated_at", { ascending: false });
    if (error) throw new HttpError(500, error.message);
    res.json({ itineraries: data ?? [] });
  } catch (err) {
    next(err);
  }
});

userRouter.post("/api/user/itineraries", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const body = ItinerarySchema.parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data, error } = await sb
      .from("saved_itineraries")
      .insert({
        user_id: req.user!.id,
        title: body.title,
        date: body.date,
        arrive: body.arrive,
        depart: body.depart,
        budget_per_person: body.budgetPerPerson ?? null,
        group_size: body.groupSize,
        items: body.items,
        source: body.source,
      })
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.status(201).json({ itinerary: data });
  } catch (err) {
    next(err);
  }
});

userRouter.patch("/api/user/itineraries/:id", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const body = ItinerarySchema.partial().parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);
    const patch: Record<string, unknown> = {};
    if (body.title !== undefined) patch.title = body.title;
    if (body.date !== undefined) patch.date = body.date;
    if (body.arrive !== undefined) patch.arrive = body.arrive;
    if (body.depart !== undefined) patch.depart = body.depart;
    if (body.budgetPerPerson !== undefined) patch.budget_per_person = body.budgetPerPerson;
    if (body.groupSize !== undefined) patch.group_size = body.groupSize;
    if (body.items !== undefined) patch.items = body.items;
    if (body.source !== undefined) patch.source = body.source;

    const { data, error } = await sb
      .from("saved_itineraries")
      .update(patch)
      .eq("id", req.params.id)
      .select("*")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.json({ itinerary: data });
  } catch (err) {
    next(err);
  }
});

userRouter.delete("/api/user/itineraries/:id", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { error } = await sb.from("saved_itineraries").delete().eq("id", req.params.id);
    if (error) throw new HttpError(400, error.message);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
