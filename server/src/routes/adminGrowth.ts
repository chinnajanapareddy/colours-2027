import { createHash, randomInt } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { query } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { getIstDate } from "./contest.js";

export const growthPublicRouter = Router();
export const adminGrowthRouter = Router();

const trackingLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

let growthTablesEnsured = false;
export async function ensureGrowthTables(): Promise<void> {
  if (growthTablesEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS growth_campaigns (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      channel text NOT NULL CHECK (channel IN ('whatsapp', 'instagram', 'qr_code', 'college_group', 'direct_referral')),
      code text NOT NULL UNIQUE,
      target_path text NOT NULL DEFAULT '/',
      clicks_count int NOT NULL DEFAULT 0,
      registrations_count int NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS growth_campaign_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id uuid NOT NULL REFERENCES growth_campaigns(id) ON DELETE CASCADE,
      visitor_hash text NOT NULL,
      event_date_ist date NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS growth_ambassadors (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      full_name text NOT NULL,
      department text NOT NULL DEFAULT '',
      year_label text NOT NULL DEFAULT '',
      mobile text NOT NULL DEFAULT '',
      referral_code text NOT NULL UNIQUE,
      clicks_count int NOT NULL DEFAULT 0,
      verified_registrations int NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS growth_stall_crm (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      stall_name text NOT NULL,
      contact_person text NOT NULL,
      mobile text NOT NULL,
      business_category text NOT NULL DEFAULT 'Food & Beverages',
      contact_status text NOT NULL DEFAULT 'Potential Lead'
        CHECK (contact_status IN ('Potential Lead', 'Not Contacted', 'Contacted', 'Interested', 'Negotiating', 'Registered', 'Rejected')),
      interest_level text NOT NULL DEFAULT 'Medium'
        CHECK (interest_level IN ('Low', 'Medium', 'High', 'Hot')),
      follow_up_date date,
      notes text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  growthTablesEnsured = true;
}

/* Public redirect / click tracker for campaign & ambassador links (never exposes admin/CRM data) */
growthPublicRouter.get("/api/growth/r/:code", trackingLimiter, async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const code = String(req.params.code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
      res.redirect(302, "/");
      return;
    }
    const todayIst = getIstDate();
    const ua = String(req.headers["user-agent"] ?? "").slice(0, 120);
    const visitorHash = createHash("sha256").update(`${req.ip}|${ua}`).digest("hex").slice(0, 24);

    const campRes = await query<{ id: string; target_path: string }>(
      `UPDATE growth_campaigns
       SET clicks_count = clicks_count + 1
       WHERE code = $1 AND status = 'active'
       RETURNING id, target_path`,
      [code],
    );
    if (campRes.rows[0]) {
      await query(
        `INSERT INTO growth_campaign_events (campaign_id, visitor_hash, event_date_ist)
         VALUES ($1, $2, $3::date)`,
        [campRes.rows[0].id, visitorHash, todayIst],
      );
      const target = campRes.rows[0].target_path.startsWith("/") ? campRes.rows[0].target_path : "/";
      res.redirect(302, target);
      return;
    }

    const ambRes = await query<{ id: string }>(
      `UPDATE growth_ambassadors
       SET clicks_count = clicks_count + 1
       WHERE referral_code = $1 AND status = 'active'
       RETURNING id`,
      [code],
    );
    if (ambRes.rows[0]) {
      res.redirect(302, `/?ref=${encodeURIComponent(code)}`);
      return;
    }
    res.redirect(302, "/");
  } catch (error) {
    next(error);
  }
});

/* Everything under /api/admin/growth requires strict Admin + TOTP verification */
adminGrowthRouter.use("/api/admin/growth", requireAdmin());

async function safeCount(table: string, sql: string, params: unknown[] = []): Promise<number> {
  const tbl = await query<{ exists: string | null }>(`SELECT to_regclass($1)::text AS exists`, [`public.${table}`]);
  if (!tbl.rows[0]?.exists) return 0;
  const r = await query<{ cnt: number }>(sql, params);
  return r.rows[0]?.cnt ?? 0;
}

adminGrowthRouter.get("/api/admin/growth/overview", async (_req, res, next) => {
  try {
    await ensureGrowthTables();
    const todayIst = getIstDate();

    const [
      totalUniqueVisitors,
      dailyActiveUsers,
      returningVisitors,
      registeredUsers,
      newRegistrationsToday,
      totalPageViews,
      mapVisits,
      diariesParticipants,
      diariesSubmissions,
      contestParticipants,
      contestSubmissions,
    ] = await Promise.all([
      safeCount("website_analytics_events", `SELECT COUNT(DISTINCT visitor_id_hash)::int AS cnt FROM website_analytics_events`),
      safeCount("website_analytics_events", `SELECT COUNT(DISTINCT visitor_id_hash)::int AS cnt FROM website_analytics_events WHERE event_date = $1::date`, [todayIst]),
      safeCount("website_analytics_events", `SELECT COUNT(DISTINCT visitor_id_hash)::int AS cnt FROM website_analytics_events WHERE is_returning = true`),
      safeCount("profiles", `SELECT COUNT(*)::int AS cnt FROM profiles WHERE role = 'user'`),
      safeCount("profiles", `SELECT COUNT(*)::int AS cnt FROM profiles WHERE role = 'user' AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date`, [todayIst]),
      safeCount("website_analytics_events", `SELECT COUNT(*)::int AS cnt FROM website_analytics_events WHERE event_type = 'page_view'`),
      safeCount("website_analytics_events", `SELECT COUNT(*)::int AS cnt FROM website_analytics_events WHERE page_path LIKE '/map%'`),
      safeCount("daily_diary_participants", `SELECT COUNT(*)::int AS cnt FROM daily_diary_participants`),
      safeCount("daily_diary_submissions", `SELECT COUNT(*)::int AS cnt FROM daily_diary_submissions WHERE moderation_status = 'approved'`),
      safeCount("contest_participants", `SELECT COUNT(*)::int AS cnt FROM contest_participants`),
      safeCount("stories", `SELECT COUNT(*)::int AS cnt FROM stories WHERE contest_entry = true AND moderation_status = 'approved'`),
    ]);

    const analyticsExists = await query<{ exists: string | null }>(`SELECT to_regclass('public.website_analytics_events')::text AS exists`);
    let growthSeries: Array<{ date: string; uniqueVisitors: number; pageViews: number; registrations: number }> = [];
    let topPages: Array<{ pagePath: string; views: number; uniqueVisitors: number }> = [];

    if (analyticsExists.rows[0]?.exists) {
      const [seriesRes, pagesRes] = await Promise.all([
        query<{ date: string; unique_visitors: number; page_views: number; registrations: number }>(
          `SELECT to_char(event_date, 'YYYY-MM-DD') AS date,
                  COUNT(DISTINCT visitor_id_hash)::int AS unique_visitors,
                  COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
                  COUNT(*) FILTER (WHERE event_type IN ('registration_success', 'diary_registration'))::int AS registrations
           FROM website_analytics_events
           GROUP BY event_date
           ORDER BY event_date ASC
           LIMIT 30`,
        ),
        query<{ page_path: string; views: number; unique_visitors: number }>(
          `SELECT page_path,
                  COUNT(*)::int AS views,
                  COUNT(DISTINCT visitor_id_hash)::int AS unique_visitors
           FROM website_analytics_events
           WHERE event_type = 'page_view'
           GROUP BY page_path
           ORDER BY views DESC
           LIMIT 12`,
        ),
      ]);
      growthSeries = seriesRes.rows.map((r) => ({
        date: r.date,
        uniqueVisitors: r.unique_visitors,
        pageViews: r.page_views,
        registrations: r.registrations,
      }));
      topPages = pagesRes.rows.map((r) => ({
        pagePath: r.page_path,
        views: r.views,
        uniqueVisitors: r.unique_visitors,
      }));
    }

    res.json({
      todayIst,
      overview: {
        totalUniqueVisitors,
        registeredUsers,
        dailyActiveUsers,
        newRegistrationsToday,
        returningVisitors,
        totalPageViews,
        mapVisits,
        diariesParticipants,
        diariesSubmissions,
        contestParticipants,
        contestSubmissions,
      },
      growthSeries,
      topPages,
    });
  } catch (error) {
    next(error);
  }
});

/* CAMPAIGNS */
adminGrowthRouter.get("/api/admin/growth/campaigns", async (_req, res, next) => {
  try {
    await ensureGrowthTables();
    const { rows } = await query<{
      id: string;
      name: string;
      channel: string;
      code: string;
      target_path: string;
      clicks_count: number;
      registrations_count: number;
      status: string;
      created_at: string;
    }>(`SELECT * FROM growth_campaigns ORDER BY created_at DESC`);
    res.json({
      campaigns: rows.map((r) => ({
        id: r.id,
        name: r.name,
        channel: r.channel,
        code: r.code,
        targetPath: r.target_path,
        clicksCount: r.clicks_count,
        registrationsCount: r.registrations_count,
        conversionRate: r.clicks_count > 0 ? Number(((r.registrations_count / r.clicks_count) * 100).toFixed(1)) : 0,
        status: r.status,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.post("/api/admin/growth/campaigns", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const body = z.object({
      name: z.string().trim().min(2).max(120),
      channel: z.enum(["whatsapp", "instagram", "qr_code", "college_group", "direct_referral"]),
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/).optional(),
      targetPath: z.string().trim().max(120).default("/"),
    }).parse(req.body);

    const code = body.code || `${body.channel.slice(0, 2).toUpperCase()}-${randomInt(1000, 9999)}`;
    const targetPath = body.targetPath.startsWith("/") ? body.targetPath : "/";
    try {
      const { rows } = await query(
        `INSERT INTO growth_campaigns (name, channel, code, target_path)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [body.name, body.channel, code, targetPath],
      );
      res.status(201).json({ campaign: rows[0] });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "23505") {
        throw new HttpError(409, "Campaign code already exists. Choose a different code.");
      }
      throw err;
    }
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.patch("/api/admin/growth/campaigns/:id", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const body = z.object({
      status: z.enum(["active", "paused", "archived"]).optional(),
      registrationsCount: z.number().int().min(0).optional(),
    }).parse(req.body);
    const updates: string[] = [];
    const vals: unknown[] = [];
    if (body.status !== undefined) {
      vals.push(body.status);
      updates.push(`status = $${vals.length}`);
    }
    if (body.registrationsCount !== undefined) {
      vals.push(body.registrationsCount);
      updates.push(`registrations_count = $${vals.length}`);
    }
    if (!updates.length) throw new HttpError(400, "No fields to update.");
    vals.push(req.params.id);
    const { rows } = await query(
      `UPDATE growth_campaigns SET ${updates.join(", ")} WHERE id = $${vals.length} RETURNING *`,
      vals,
    );
    if (!rows[0]) throw new HttpError(404, "Campaign not found.");
    res.json({ campaign: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.delete("/api/admin/growth/campaigns/:id", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    await query(`DELETE FROM growth_campaigns WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/* AMBASSADORS */
adminGrowthRouter.get("/api/admin/growth/ambassadors", async (_req, res, next) => {
  try {
    await ensureGrowthTables();
    const { rows } = await query<{
      id: string;
      full_name: string;
      department: string;
      year_label: string;
      mobile: string;
      referral_code: string;
      clicks_count: number;
      verified_registrations: number;
      status: string;
      created_at: string;
    }>(`SELECT * FROM growth_ambassadors ORDER BY verified_registrations DESC, clicks_count DESC, created_at ASC`);
    res.json({
      ambassadors: rows.map((r, i) => ({
        rank: i + 1,
        id: r.id,
        fullName: r.full_name,
        department: r.department,
        yearLabel: r.year_label,
        mobile: r.mobile,
        referralCode: r.referral_code,
        clicksCount: r.clicks_count,
        verifiedRegistrations: r.verified_registrations,
        status: r.status,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.post("/api/admin/growth/ambassadors", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const body = z.object({
      fullName: z.string().trim().min(2).max(120),
      department: z.string().trim().max(80).default(""),
      yearLabel: z.string().trim().max(40).default(""),
      mobile: z.string().trim().max(20).default(""),
      referralCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{4,24}$/).optional(),
    }).parse(req.body);
    const code = body.referralCode || `AMB-${randomInt(10000, 99999)}`;
    try {
      const { rows } = await query(
        `INSERT INTO growth_ambassadors (full_name, department, year_label, mobile, referral_code)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [body.fullName, body.department, body.yearLabel, body.mobile, code],
      );
      res.status(201).json({ ambassador: rows[0] });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "23505") {
        throw new HttpError(409, "Ambassador referral code already exists. Choose a different code.");
      }
      throw err;
    }
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.patch("/api/admin/growth/ambassadors/:id", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const body = z.object({
      verifiedRegistrations: z.number().int().min(0).optional(),
      status: z.enum(["active", "inactive"]).optional(),
    }).parse(req.body);
    const updates: string[] = [];
    const vals: unknown[] = [];
    if (body.verifiedRegistrations !== undefined) {
      vals.push(body.verifiedRegistrations);
      updates.push(`verified_registrations = $${vals.length}`);
    }
    if (body.status !== undefined) {
      vals.push(body.status);
      updates.push(`status = $${vals.length}`);
    }
    if (!updates.length) throw new HttpError(400, "No fields to update.");
    vals.push(req.params.id);
    const { rows } = await query(
      `UPDATE growth_ambassadors SET ${updates.join(", ")} WHERE id = $${vals.length} RETURNING *`,
      vals,
    );
    if (!rows[0]) throw new HttpError(404, "Ambassador not found.");
    res.json({ ambassador: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.delete("/api/admin/growth/ambassadors/:id", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    await query(`DELETE FROM growth_ambassadors WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/* PRIVATE STALL OWNER CRM */
const CRM_STATUSES = [
  "Potential Lead",
  "Not Contacted",
  "Contacted",
  "Interested",
  "Negotiating",
  "Registered",
  "Rejected",
] as const;

adminGrowthRouter.get("/api/admin/growth/crm", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const statusFilter = String(req.query.status ?? "").trim();
    const search = String(req.query.q ?? "").trim();
    const where: string[] = [];
    const vals: unknown[] = [];
    if (statusFilter && statusFilter !== "all") {
      vals.push(statusFilter);
      where.push(`contact_status = $${vals.length}`);
    }
    if (search) {
      vals.push(`%${search}%`);
      where.push(`(stall_name ILIKE $${vals.length} OR contact_person ILIKE $${vals.length} OR mobile ILIKE $${vals.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const { rows } = await query<{
      id: string;
      stall_name: string;
      contact_person: string;
      mobile: string;
      business_category: string;
      contact_status: string;
      interest_level: string;
      follow_up_date: string | null;
      notes: string;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT id, stall_name, contact_person, mobile, business_category, contact_status, interest_level,
              to_char(follow_up_date, 'YYYY-MM-DD') AS follow_up_date, notes, created_at, updated_at
       FROM growth_stall_crm
       ${whereSql}
       ORDER BY updated_at DESC, created_at DESC`,
      vals,
    );
    res.json({
      leads: rows.map((r) => ({
        id: r.id,
        stallName: r.stall_name,
        contactPerson: r.contact_person,
        mobile: r.mobile,
        businessCategory: r.business_category,
        contactStatus: r.contact_status,
        interestLevel: r.interest_level,
        followUpDate: r.follow_up_date,
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.post("/api/admin/growth/crm", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const body = z.object({
      stallName: z.string().trim().min(2).max(140),
      contactPerson: z.string().trim().min(2).max(120),
      mobile: z.string().trim().min(8).max(20),
      businessCategory: z.string().trim().max(80).default("Food & Beverages"),
      contactStatus: z.enum(CRM_STATUSES).default("Potential Lead"),
      interestLevel: z.enum(["Low", "Medium", "High", "Hot"]).default("Medium"),
      followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      notes: z.string().trim().max(1000).default(""),
    }).parse(req.body);

    const { rows } = await query(
      `INSERT INTO growth_stall_crm
       (stall_name, contact_person, mobile, business_category, contact_status, interest_level, follow_up_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8)
       RETURNING *`,
      [
        body.stallName,
        body.contactPerson,
        body.mobile,
        body.businessCategory,
        body.contactStatus,
        body.interestLevel,
        body.followUpDate ?? null,
        body.notes,
      ],
    );
    res.status(201).json({ lead: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.patch("/api/admin/growth/crm/:id", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    const body = z.object({
      stallName: z.string().trim().min(2).max(140).optional(),
      contactPerson: z.string().trim().min(2).max(120).optional(),
      mobile: z.string().trim().min(8).max(20).optional(),
      businessCategory: z.string().trim().max(80).optional(),
      contactStatus: z.enum(CRM_STATUSES).optional(),
      interestLevel: z.enum(["Low", "Medium", "High", "Hot"]).optional(),
      followUpDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      notes: z.string().trim().max(1000).optional(),
    }).parse(req.body);

    const updates: string[] = [`updated_at = now()`];
    const vals: unknown[] = [];
    const map: Array<[keyof typeof body, string]> = [
      ["stallName", "stall_name"],
      ["contactPerson", "contact_person"],
      ["mobile", "mobile"],
      ["businessCategory", "business_category"],
      ["contactStatus", "contact_status"],
      ["interestLevel", "interest_level"],
      ["followUpDate", "follow_up_date"],
      ["notes", "notes"],
    ];
    for (const [k, col] of map) {
      if (body[k] !== undefined) {
        vals.push(body[k]);
        updates.push(`${col} = $${vals.length}${col === "follow_up_date" ? "::date" : ""}`);
      }
    }
    vals.push(req.params.id);
    const { rows } = await query(
      `UPDATE growth_stall_crm SET ${updates.join(", ")} WHERE id = $${vals.length} RETURNING *`,
      vals,
    );
    if (!rows[0]) throw new HttpError(404, "CRM lead not found.");
    res.json({ lead: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminGrowthRouter.delete("/api/admin/growth/crm/:id", async (req, res, next) => {
  try {
    await ensureGrowthTables();
    await query(`DELETE FROM growth_stall_crm WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/* CSV REPORT GENERATOR */
adminGrowthRouter.get("/api/admin/growth/report.csv", async (_req, res, next) => {
  try {
    await ensureGrowthTables();
    const [campaignsRes, ambRes, crmRes] = await Promise.all([
      query<{ name: string; channel: string; code: string; clicks_count: number; registrations_count: number; status: string }>(
        `SELECT name, channel, code, clicks_count, registrations_count, status FROM growth_campaigns ORDER BY created_at DESC`,
      ),
      query<{ full_name: string; department: string; referral_code: string; clicks_count: number; verified_registrations: number; status: string }>(
        `SELECT full_name, department, referral_code, clicks_count, verified_registrations, status FROM growth_ambassadors ORDER BY verified_registrations DESC`,
      ),
      query<{ stall_name: string; contact_person: string; mobile: string; business_category: string; contact_status: string; interest_level: string; follow_up_date: string | null }>(
        `SELECT stall_name, contact_person, mobile, business_category, contact_status, interest_level, to_char(follow_up_date, 'YYYY-MM-DD') AS follow_up_date FROM growth_stall_crm ORDER BY updated_at DESC`,
      ),
    ]);

    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines: string[] = [
      "SECTION,NAME,CHANNEL/DEPT/CONTACT,CODE/MOBILE,CLICKS/CATEGORY,REGISTRATIONS/STATUS,INTEREST/EXTRA",
    ];
    for (const c of campaignsRes.rows) {
      lines.push(["CAMPAIGN", esc(c.name), esc(c.channel), esc(c.code), c.clicks_count, c.registrations_count, esc(c.status)].join(","));
    }
    for (const a of ambRes.rows) {
      lines.push(["AMBASSADOR", esc(a.full_name), esc(a.department), esc(a.referral_code), a.clicks_count, a.verified_registrations, esc(a.status)].join(","));
    }
    for (const l of crmRes.rows) {
      lines.push(["STALL_CRM", esc(l.stall_name), esc(l.contact_person), esc(l.mobile), esc(l.business_category), esc(l.contact_status), esc(`${l.interest_level} · Follow-up: ${l.follow_up_date || "None"}`)].join(","));
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="colours27-growth-report-${getIstDate()}.csv"`);
    res.send(lines.join("\n"));
  } catch (error) {
    next(error);
  }
});
