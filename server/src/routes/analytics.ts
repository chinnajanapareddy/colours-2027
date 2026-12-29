import { createHash } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { ensureContestTables, getIstDate } from "./contest.js";

export const analyticsRouter = Router();

const analyticsLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

const EventSchema = z.object({
  eventType: z.enum([
    "page_view",
    "click",
    "popup_impression",
    "popup_click",
    "lets_see_click",
    "story_visit",
    "registration_click",
    "registration_success",
    "story_submission",
    "diary_feed_visit",
    "diary_popup_impression",
    "diary_popup_click",
    "diary_registration",
    "diary_submission",
  ]),
  pagePath: z.string().trim().max(180).default("/"),
  visitorId: z.string().trim().min(8).max(120),
});

let analyticsTableEnsured = false;
async function ensureAnalyticsTable() {
  if (analyticsTableEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS website_analytics_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_type text NOT NULL,
      page_path text NOT NULL DEFAULT '/',
      visitor_id_hash text NOT NULL,
      is_returning boolean NOT NULL DEFAULT false,
      event_date date NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  analyticsTableEnsured = true;
}

analyticsRouter.post("/api/analytics/event", analyticsLimiter, async (req, res, next) => {
  try {
    await ensureAnalyticsTable();
    const body = EventSchema.parse(req.body);
    const visitorHash = createHash("sha256").update(body.visitorId).digest("hex").slice(0, 32);
    const todayIst = getIstDate();

    const prev = await query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM website_analytics_events
       WHERE visitor_id_hash = $1 AND event_date < $2::date`,
      [visitorHash, todayIst],
    );
    const isReturning = Number(prev.rows[0]?.cnt ?? 0) > 0;

    await query(
      `INSERT INTO website_analytics_events (event_type, page_path, visitor_id_hash, is_returning, event_date)
       VALUES ($1, $2, $3, $4, $5::date)`,
      [body.eventType, body.pagePath, visitorHash, isReturning, todayIst],
    );

    res.status(202).json({ ok: true });
  } catch (error) {
    next(error);
  }
});

analyticsRouter.get(
  "/api/admin/analytics/overview",
  requireAuth,
  (req, res, next) => {
    if (req.user?.role !== "admin" || !req.user.otpAuthenticated) {
      res.status(403).json({ error: "Admin privileges with verified TOTP are required." });
      return;
    }
    next();
  },
  async (req, res, next) => {
    try {
      await ensureAnalyticsTable();
      await ensureContestTables();

      const range = String(req.query.range ?? "summary");
      const todayIst = getIstDate();
      const targetDate = range === "today"
        ? todayIst
        : /^\d{4}-\d{2}-\d{2}$/.test(range)
          ? range
          : null;

      const [
        reachRes,
        engagementRes,
        topPagesRes,
        dailyBreakdownRes,
        contestPerfRes,
        participantsRes,
        topLikedRes,
        topViewedRes,
      ] = await Promise.all([
        query<{
          unique_visitors: number;
          returning_visitors: number;
          total_page_views: number;
        }>(
          `SELECT
             COUNT(DISTINCT visitor_id_hash)::int AS unique_visitors,
             COUNT(DISTINCT CASE WHEN is_returning THEN visitor_id_hash END)::int AS returning_visitors,
             COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS total_page_views
           FROM website_analytics_events
           WHERE ($1::date IS NULL OR event_date = $1::date)`,
          [targetDate],
        ),
        query<{
          total_clicks: number;
          popup_impressions: number;
          popup_clicks: number;
          lets_see_clicks: number;
          story_visits: number;
          registration_clicks: number;
          successful_registrations: number;
          story_submissions: number;
        }>(
          `SELECT
             COUNT(*) FILTER (WHERE event_type = 'click')::int AS total_clicks,
             COUNT(*) FILTER (WHERE event_type = 'popup_impression')::int AS popup_impressions,
             COUNT(*) FILTER (WHERE event_type = 'popup_click')::int AS popup_clicks,
             COUNT(*) FILTER (WHERE event_type = 'lets_see_click')::int AS lets_see_clicks,
             COUNT(*) FILTER (WHERE event_type = 'story_visit')::int AS story_visits,
             COUNT(*) FILTER (WHERE event_type = 'registration_click')::int AS registration_clicks,
             COUNT(*) FILTER (WHERE event_type = 'registration_success')::int AS successful_registrations,
             COUNT(*) FILTER (WHERE event_type = 'story_submission')::int AS story_submissions
           FROM website_analytics_events
           WHERE ($1::date IS NULL OR event_date = $1::date)`,
          [targetDate],
        ),
        query<{ page_path: string; views: number }>(
          `SELECT page_path, COUNT(*)::int AS views
           FROM website_analytics_events
           WHERE event_type = 'page_view' AND ($1::date IS NULL OR event_date = $1::date)
           GROUP BY page_path
           ORDER BY views DESC
           LIMIT 10`,
          [targetDate],
        ),
        query<{
          event_date: string;
          unique_visitors: number;
          page_views: number;
          popup_impressions: number;
          registrations: number;
          submissions: number;
        }>(
          `SELECT to_char(event_date, 'YYYY-MM-DD') AS event_date,
                  COUNT(DISTINCT visitor_id_hash)::int AS unique_visitors,
                  COUNT(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
                  COUNT(*) FILTER (WHERE event_type = 'popup_impression')::int AS popup_impressions,
                  COUNT(*) FILTER (WHERE event_type = 'registration_success')::int AS registrations,
                  COUNT(*) FILTER (WHERE event_type = 'story_submission')::int AS submissions
           FROM website_analytics_events
           GROUP BY event_date
           ORDER BY event_date DESC
           LIMIT 14`,
        ),
        query<{
          total_stories: number;
          total_valid_likes: number;
          total_valid_views: number;
          total_raw_views: number;
          daily_active_participants: number;
        }>(
          `SELECT
             COUNT(*)::int AS total_stories,
             COALESCE(SUM(loves), 0)::int AS total_valid_likes,
             COALESCE(SUM(views), 0)::int AS total_valid_views,
             COALESCE(SUM(raw_views), 0)::int AS total_raw_views,
             COUNT(DISTINCT participant_id)::int AS daily_active_participants
           FROM stories
           WHERE contest_entry = true AND moderation_status = 'approved'
             AND ($1::date IS NULL OR contest_day = $1::date)`,
          [targetDate],
        ),
        query<{ total_participants: number }>(
          `SELECT COUNT(*)::int AS total_participants FROM contest_participants`,
        ),
        query(
          `SELECT id, participant_code, food_item, stall_name, loves, views, raw_views
           FROM stories
           WHERE contest_entry = true AND moderation_status = 'approved'
             AND ($1::date IS NULL OR contest_day = $1::date)
           ORDER BY loves DESC, views DESC
           LIMIT 5`,
          [targetDate],
        ),
        query(
          `SELECT id, participant_code, food_item, stall_name, loves, views, raw_views
           FROM stories
           WHERE contest_entry = true AND moderation_status = 'approved'
             AND ($1::date IS NULL OR contest_day = $1::date)
           ORDER BY views DESC, loves DESC
           LIMIT 5`,
          [targetDate],
        ),
      ]);

      const reach = reachRes.rows[0] ?? { unique_visitors: 0, returning_visitors: 0, total_page_views: 0 };
      const eng = engagementRes.rows[0] ?? {
        total_clicks: 0,
        popup_impressions: 0,
        popup_clicks: 0,
        lets_see_clicks: 0,
        story_visits: 0,
        registration_clicks: 0,
        successful_registrations: 0,
        story_submissions: 0,
      };
      const perf = contestPerfRes.rows[0] ?? {
        total_stories: 0,
        total_valid_likes: 0,
        total_valid_views: 0,
        total_raw_views: 0,
        daily_active_participants: 0,
      };

      res.json({
        range,
        reach: {
          totalVisitors: reach.unique_visitors,
          uniqueVisitors: reach.unique_visitors,
          returningVisitors: reach.returning_visitors,
          totalPageViews: reach.total_page_views,
          topPages: topPagesRes.rows,
        },
        engagement: {
          totalClicks: eng.total_clicks,
          popupImpressions: eng.popup_impressions,
          popupClicks: eng.popup_clicks,
          letsSeeClicks: eng.lets_see_clicks,
          storyVisits: eng.story_visits,
          registrationClicks: eng.registration_clicks,
          successfulRegistrations: eng.successful_registrations,
          storySubmissions: eng.story_submissions,
        },
        contestPerformance: {
          totalParticipants: participantsRes.rows[0]?.total_participants ?? 0,
          dailyActiveParticipants: perf.daily_active_participants,
          totalFoodStories: perf.total_stories,
          totalValidLikes: perf.total_valid_likes,
          totalValidViews: perf.total_valid_views,
          totalRawViews: perf.total_raw_views,
          mostLikedStories: topLikedRes.rows,
          mostViewedStories: topViewedRes.rows,
        },
        dailyBreakdown: dailyBreakdownRes.rows,
      });
    } catch (error) {
      next(error);
    }
  },
);
