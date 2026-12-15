import { Router } from "express";
import { loadFestivalContext } from "../ai/agents/context.js";
import { supabaseConfigured } from "../config/env.js";
import { getSupabasePublic } from "../db/supabase.js";
import { HttpError } from "../middleware/error.js";

export const festivalRouter = Router();

festivalRouter.get("/api/festival", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    res.json(ctx);
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/categories", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    res.json({ categories: ctx.categories });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/stalls", async (req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

    let stalls = ctx.stalls;
    if (category) {
      stalls = stalls.filter((s) => s.categoryIds.includes(category));
    }
    if (q) {
      stalls = stalls.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.vendor.toLowerCase().includes(q) ||
          s.tagline.toLowerCase().includes(q),
      );
    }
    res.json({ stalls });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/stalls/:id", async (req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const stall = ctx.stalls.find((s) => s.id === req.params.id);
    if (!stall) throw new HttpError(404, "Stall not found.");
    const menu = ctx.menuItems.filter((m) => m.stallId === stall.id);
    const offers = ctx.offers.filter((o) => o.stallId === stall.id);
    res.json({ stall, menu, offers });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/offers", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    res.json({ offers: ctx.offers });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/events", async (_req, res, next) => {
  try {
    if (!supabaseConfigured) {
      const ctx = await loadFestivalContext();
      return res.json({ events: ctx.events });
    }
    const sb = getSupabasePublic();
    const { data, error } = await sb.from("events").select("*").order("day_iso").order("start_time");
    if (error) throw new HttpError(500, error.message);
    res.json({ events: data ?? [] });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/map", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    if (!supabaseConfigured) {
      return res.json({ stalls: ctx.stalls, facilities: ctx.facilities });
    }
    const sb = getSupabasePublic();
    const [{ data: map }, { data: slots }, { data: facilities }] = await Promise.all([
      sb.from("ground_map").select("*").eq("id", "main").maybeSingle(),
      sb.from("map_slots").select("*").order("number"),
      sb.from("facilities").select("*").eq("status", "active"),
    ]);
    res.json({ map, slots: slots ?? [], facilities: facilities ?? ctx.facilities });
  } catch (err) {
    next(err);
  }
});
