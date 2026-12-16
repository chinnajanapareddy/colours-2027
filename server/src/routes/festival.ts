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

festivalRouter.get("/api/categories", async (req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const section = typeof req.query.section === "string" ? req.query.section : undefined;
    const includeProhibited = req.query.includeProhibited === "true";

    let categories = ctx.categories.filter((c) => c.isOfficial);
    if (!includeProhibited) {
      categories = categories.filter((c) => !c.isProhibited && c.isSelectable);
    }
    if (section) {
      categories = categories.filter((c) => c.section === section);
    }
    res.json({
      categories,
      prohibitedGames: ctx.prohibitedGames,
      counts: {
        food: ctx.categories.filter((c) => c.section === "food" && c.isOfficial).length,
        games: ctx.categories.filter((c) => c.section === "games" && c.isOfficial).length,
        prohibited: ctx.prohibitedGames.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/stalls", async (req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const mainCategory = typeof req.query.mainCategory === "string" ? req.query.mainCategory : undefined;
    const allocationStatus = typeof req.query.status === "string" ? req.query.status : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

    let stalls = ctx.stalls;
    if (mainCategory) {
      stalls = stalls.filter((s) => s.mainCategory === mainCategory);
    }
    if (allocationStatus) {
      stalls = stalls.filter((s) => s.allocationStatus === allocationStatus);
    }
    if (category) {
      stalls = stalls.filter((s) => s.categoryIds.includes(category) || s.subcategoryId === category);
    }
    if (q) {
      stalls = stalls.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.vendor.toLowerCase().includes(q) ||
          s.tagline.toLowerCase().includes(q) ||
          s.stallNumber.includes(q) ||
          s.slotNumber.toLowerCase().includes(q) ||
          (s.gameName ?? "").toLowerCase().includes(q),
      );
    }
    res.json({ stalls, stats: ctx.stats });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/stalls/:id", async (req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const stall = ctx.stalls.find((s) => s.id === req.params.id || s.stallNumber === req.params.id.padStart(3, "0"));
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

festivalRouter.get("/api/events", async (req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const section = typeof req.query.section === "string" ? req.query.section : undefined;
    const events = section ? ctx.events.filter((e) => e.section === section) : ctx.events;
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/auction", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    res.json({
      festival: ctx.festival,
      auction: ctx.festival.auction,
      prohibitedGames: ctx.prohibitedGames,
      stats: ctx.stats,
    });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/announcements", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    res.json({ announcements: ctx.announcements });
  } catch (err) {
    next(err);
  }
});

festivalRouter.get("/api/map", async (_req, res, next) => {
  try {
    const ctx = await loadFestivalContext();
    const allSlots = ctx.stalls.map((s) => ({
      id: s.slotId || `P${s.stallNumber}`,
      number: s.slotNumber || s.stallNumber,
      stallNumber: s.stallNumber,
      x: s.x,
      y: s.y,
      width: 54,
      height: 46,
      lat: s.lat ?? null,
      lng: s.lng ?? null,
      side: s.side,
      zone: s.zone ?? (s.mainCategory === "games" ? "game_zone" : "food_zone"),
      coordinates_verified: s.coordinatesVerified,
      availability: s.allocationStatus === "confirmed" ? "occupied" : "available",
      stall_id: s.id,
      stallId: s.id,
      mainCategory: s.mainCategory,
      allocationStatus: s.allocationStatus,
    }));

    if (!supabaseConfigured) {
      return res.json({ stalls: ctx.stalls, slots: allSlots, facilities: ctx.facilities, stats: ctx.stats });
    }
    const sb = getSupabasePublic();
    const [{ data: map }, { data: facilities }] = await Promise.all([
      sb.from("ground_map").select("*").eq("id", "main").maybeSingle(),
      sb.from("facilities").select("*").eq("status", "active"),
    ]);
    res.json({
      map,
      slots: allSlots,
      stalls: ctx.stalls,
      facilities: facilities ?? ctx.facilities,
      stats: ctx.stats,
    });
  } catch (err) {
    next(err);
  }
});
