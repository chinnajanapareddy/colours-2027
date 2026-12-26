import { Router } from "express";
import { z } from "zod";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { computeContestPhase, ensureStoriesTable } from "./stories.js";
import { ensureContestTables } from "./contest.js";

export const adminContestRouter = Router();

function requireAdmin() {
  return [
    requireAuth,
    (req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) => {
      if (req.user?.role !== "admin" || !req.user.otpAuthenticated) {
        res.status(403).json({ error: "Admin privileges with verified TOTP are required." });
        return;
      }
      next();
    },
  ];
}

adminContestRouter.use("/api/admin/contest", ...requireAdmin());

adminContestRouter.get("/api/admin/contest/overview", async (req, res, next) => {
  try {
    await ensureContestTables();
    const contestDate = String(
      req.query.date ?? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()),
    );

    const cfgRes = await query<{
      title: string;
      prize_1: string;
      prize_2: string;
      prize_3: string;
      rules: string;
      active: boolean;
      starts_at: string;
      ends_at: string;
      hashtag: string;
      like_weight: number;
      view_weight: number;
      daily_windows: unknown;
    }>(
      `SELECT title, prize_1, prize_2, prize_3, rules, active, starts_at, ends_at,
              hashtag, like_weight, view_weight, daily_windows
       FROM photo_contest_config WHERE id = 'default'`,
    );
    const cfg = cfgRes.rows[0];
    const likeWeight = cfg?.like_weight ?? 3;
    const viewWeight = cfg?.view_weight ?? 1;
    const phase = computeContestPhase(
      cfg?.active ?? true,
      cfg?.starts_at ?? "2027-01-07T00:00:00+05:30",
      cfg?.ends_at ?? "2027-01-09T23:59:59+05:30",
    );

    const [submissionsRes, dailyLeaderboardRes, suspiciousRes, winnersRes, participantsRes, overallLeaderboardRes] = await Promise.all([
      query<{
        id: string;
        user_id: string | null;
        name: string;
        text: string;
        image_url: string | null;
        media_type: string;
        stall_name: string | null;
        food_item: string | null;
        contest_entry: boolean;
        contest_tag: string | null;
        moderation_status: string;
        views: number;
        loves: number;
        score: number;
        suspicious_count: number;
        created_at: string;
      }>(
        `SELECT s.id, s.user_id, s.name, s.text, s.image_url, s.media_type,
                s.stall_name, s.food_item, s.contest_entry, s.contest_tag, s.moderation_status,
                (SELECT COUNT(*)::int FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) AS views,
                (SELECT COUNT(*)::int FROM story_likes sl WHERE sl.story_id = s.id) AS loves,
                ((SELECT COUNT(*)::int FROM story_likes sl WHERE sl.story_id = s.id) * $1 + (SELECT COUNT(*)::int FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) * $2)::int AS score,
                (SELECT COUNT(*)::int FROM story_engagement_events e WHERE e.story_id = s.id AND e.flagged_suspicious = true) AS suspicious_count,
                s.created_at
         FROM stories s
         WHERE s.image_url IS NOT NULL
         ORDER BY score DESC, s.created_at DESC
         LIMIT 150`,
        [likeWeight, viewWeight],
      ),
      query<{
        id: string;
        name: string;
        text: string;
        image_url: string | null;
        media_type: string;
        stall_name: string | null;
        food_item: string | null;
        views: number;
        loves: number;
        score: number;
        suspicious_count: number;
        created_at: string;
      }>(
        `SELECT s.id, s.name, s.text, s.image_url, s.media_type, s.stall_name, s.food_item,
                (SELECT COUNT(*)::int FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) AS views,
                (SELECT COUNT(*)::int FROM story_likes sl WHERE sl.story_id = s.id) AS loves,
                ((SELECT COUNT(*)::int FROM story_likes sl WHERE sl.story_id = s.id) * $1 + (SELECT COUNT(*)::int FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) * $2)::int AS score,
                (SELECT COUNT(*)::int FROM story_engagement_events e WHERE e.story_id = s.id AND e.flagged_suspicious = true) AS suspicious_count,
                s.created_at
         FROM stories s
         WHERE s.image_url IS NOT NULL
           AND s.moderation_status = 'approved'
           AND (s.created_at AT TIME ZONE 'Asia/Kolkata')::date = $3::date
         ORDER BY score DESC, loves DESC, views DESC, s.created_at ASC
         LIMIT 25`,
        [likeWeight, viewWeight, contestDate],
      ),
      query<{
        story_id: string;
        event_type: string;
        actor_key: string;
        ip_hash: string;
        created_at: string;
      }>(
        `SELECT story_id, event_type, actor_key, ip_hash, created_at
         FROM story_engagement_events
         WHERE flagged_suspicious = true
         ORDER BY created_at DESC
         LIMIT 50`,
      ),
      query<{
        contest_date: string;
        rank: number;
        story_id: string | null;
        author_name: string;
        participant_code: string | null;
        image_url: string | null;
        media_type: string;
        stall_name: string | null;
        food_item: string | null;
        caption: string;
        loves: number;
        views: number;
        score: number;
        prize: string;
        published: boolean;
        verified_at: string;
      }>(
        `SELECT to_char(contest_date, 'YYYY-MM-DD') AS contest_date,
                rank, story_id, author_name, participant_code, image_url, media_type, stall_name, food_item,
                caption, loves, views, score, prize, published, verified_at
         FROM photo_contest_winners
         ORDER BY contest_date DESC, rank ASC
         LIMIT 60`,
      ),
      query<{
        id: string;
        participant_code: string;
        mobile: string;
        status: string;
        created_at: string;
        stories_count: number;
        total_score: number;
      }>(
        `SELECT cp.id, cp.participant_code, cp.mobile, cp.status, cp.created_at,
                COUNT(s.id)::int AS stories_count,
                COALESCE(SUM(s.loves * $1 + s.views * $2), 0)::int AS total_score
         FROM contest_participants cp
         LEFT JOIN stories s ON s.participant_id = cp.id AND s.moderation_status = 'approved'
         GROUP BY cp.id
         ORDER BY cp.created_at DESC
         LIMIT 500`,
        [likeWeight, viewWeight],
      ),
      query<{
        participant_code: string;
        stories_count: number;
        total_likes: number;
        total_valid_views: number;
        total_raw_views: number;
        final_score: number;
      }>(
        `SELECT COALESCE(s.participant_code, 'C27-GUEST') AS participant_code,
                COUNT(*)::int AS stories_count,
                SUM(s.loves)::int AS total_likes,
                SUM(s.views)::int AS total_valid_views,
                SUM(s.raw_views)::int AS total_raw_views,
                SUM(s.loves * $1 + s.views * $2)::int AS final_score
         FROM stories s
         WHERE s.contest_entry = true AND s.moderation_status = 'approved' AND s.participant_code IS NOT NULL
         GROUP BY s.participant_code
         ORDER BY final_score DESC, total_likes DESC, total_valid_views DESC, MIN(s.created_at) ASC
         LIMIT 100`,
        [likeWeight, viewWeight],
      ),
    ]);

    res.json({
      contestDate,
      phase,
      config: {
        title: cfg?.title ?? "COLOURS ’27 Food Story Contest",
        prize1: cfg?.prize_1 ?? "Admin configured",
        prize2: cfg?.prize_2 ?? "Admin configured",
        prize3: cfg?.prize_3 ?? "Admin configured",
        rules: cfg?.rules ?? "",
        active: cfg?.active ?? true,
        startsAt: cfg?.starts_at ?? "2027-01-07T00:00:00+05:30",
        endsAt: cfg?.ends_at ?? "2027-01-09T23:59:59+05:30",
        hashtag: cfg?.hashtag ?? "#COLOURS27FoodStory",
        likeWeight,
        viewWeight,
        dailyWindows: Array.isArray(cfg?.daily_windows) ? cfg.daily_windows : [],
      },
      submissions: submissionsRes.rows,
      dailyLeaderboard: dailyLeaderboardRes.rows,
      overallLeaderboard: overallLeaderboardRes.rows,
      participants: participantsRes.rows,
      suspiciousEvents: suspiciousRes.rows,
      winners: winnersRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

adminContestRouter.put("/api/admin/contest/config", async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const body = z.object({
      title: z.string().trim().min(2).max(120).optional(),
      prize1: z.string().trim().min(1).max(120),
      prize2: z.string().trim().min(1).max(120),
      prize3: z.string().trim().min(1).max(120),
      rules: z.string().trim().min(5).max(1200).optional(),
      active: z.boolean().optional(),
      startsAt: z.string().optional(),
      endsAt: z.string().optional(),
      hashtag: z.string().trim().min(2).max(60).optional(),
      likeWeight: z.coerce.number().int().min(0).max(100).optional(),
      viewWeight: z.coerce.number().int().min(0).max(100).optional(),
      dailyWindows: z.array(z.object({
        day: z.coerce.number().int().min(1).max(10),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        label: z.string().trim().min(1).max(60),
      })).optional(),
    }).parse(req.body);

    const { rows } = await query(
      `UPDATE photo_contest_config
       SET title = COALESCE($1, title),
           prize_1 = $2,
           prize_2 = $3,
           prize_3 = $4,
           rules = COALESCE($5, rules),
           active = COALESCE($6, active),
           starts_at = COALESCE($7::timestamptz, starts_at),
           ends_at = COALESCE($8::timestamptz, ends_at),
           hashtag = COALESCE($9, hashtag),
           like_weight = COALESCE($10, like_weight),
           view_weight = COALESCE($11, view_weight),
           daily_windows = COALESCE($12::jsonb, daily_windows),
           updated_at = now()
       WHERE id = 'default'
       RETURNING *`,
      [
        body.title ?? null,
        body.prize1,
        body.prize2,
        body.prize3,
        body.rules ?? null,
        body.active ?? null,
        body.startsAt ?? null,
        body.endsAt ?? null,
        body.hashtag ?? null,
        body.likeWeight ?? null,
        body.viewWeight ?? null,
        body.dailyWindows ? JSON.stringify(body.dailyWindows) : null,
      ],
    );
    res.json({ ok: true, config: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminContestRouter.delete("/api/admin/contest/stories/:id", async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const { rowCount } = await query(
      `UPDATE stories SET moderation_status = 'removed' WHERE id = $1`,
      [req.params.id],
    );
    if (!rowCount) throw new HttpError(404, "Story submission not found.");
    res.json({ ok: true, removed: true });
  } catch (error) {
    next(error);
  }
});

adminContestRouter.post("/api/admin/contest/finalize", async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const body = z.object({
      contestDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      storyIds: z.array(z.string().min(1)).max(3).optional(),
      publish: z.boolean().default(true),
    }).parse(req.body);

    const contestDate =
      body.contestDate ?? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const cfgRes = await query<{ prize_1: string; prize_2: string; prize_3: string; like_weight: number; view_weight: number }>(
      "SELECT prize_1, prize_2, prize_3, like_weight, view_weight FROM photo_contest_config WHERE id = 'default'",
    );
    const cfg = cfgRes.rows[0];
    const likeWeight = cfg?.like_weight ?? 3;
    const viewWeight = cfg?.view_weight ?? 1;
    const prizes = [
      cfg?.prize_1 ?? "Admin configured",
      cfg?.prize_2 ?? "Admin configured",
      cfg?.prize_3 ?? "Admin configured",
    ];

    const entriesRes = body.storyIds?.length
      ? await query<{
          id: string;
          user_id: string | null;
          name: string;
          image_url: string | null;
          media_type: string;
          stall_name: string | null;
          food_item: string | null;
          text: string;
          loves: number;
          views: number;
        }>(
          `SELECT s.id, s.user_id, s.name, s.image_url, s.media_type, s.stall_name, s.food_item, s.text,
                  (SELECT COUNT(*)::int FROM story_likes sl WHERE sl.story_id = s.id) AS loves,
                  (SELECT COUNT(*)::int FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) AS views
           FROM stories s
           WHERE s.id = ANY($1::text[]) AND s.moderation_status = 'approved'`,
          [body.storyIds],
        )
      : await query<{
          id: string;
          user_id: string | null;
          name: string;
          image_url: string | null;
          media_type: string;
          stall_name: string | null;
          food_item: string | null;
          text: string;
          loves: number;
          views: number;
        }>(
          `SELECT s.id, s.user_id, s.name, s.image_url, s.media_type, s.stall_name, s.food_item, s.text,
                  (SELECT COUNT(*)::int FROM story_likes sl WHERE sl.story_id = s.id) AS loves,
                  (SELECT COUNT(*)::int FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) AS views
           FROM stories s
           WHERE s.image_url IS NOT NULL
             AND s.moderation_status = 'approved'
             AND (s.created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date
           ORDER BY ((SELECT COUNT(*) FROM story_likes sl WHERE sl.story_id = s.id) * $2 + (SELECT COUNT(*) FROM story_views sv WHERE sv.story_id = s.id AND sv.is_valid = true) * $3) DESC,
                    s.created_at ASC
           LIMIT 3`,
          [contestDate, likeWeight, viewWeight],
        );

    const ordered = body.storyIds?.length
      ? body.storyIds.map((id) => entriesRes.rows.find((r) => r.id === id)).filter((x): x is NonNullable<typeof x> => Boolean(x))
      : entriesRes.rows;

    await query("DELETE FROM photo_contest_winners WHERE contest_date = $1::date", [contestDate]);
    for (let i = 0; i < ordered.length; i++) {
      const entry = ordered[i];
      const score = entry.loves * likeWeight + entry.views * viewWeight;
      await query(
        `INSERT INTO photo_contest_winners (
           contest_date, rank, story_id, user_id, author_name, image_url, media_type,
           stall_name, food_item, caption, loves, views, score, prize, published, verified_by, verified_at
         ) VALUES ($1::date, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, now())`,
        [
          contestDate,
          i + 1,
          entry.id,
          entry.user_id,
          entry.name,
          entry.image_url,
          entry.media_type,
          entry.stall_name,
          entry.food_item,
          entry.text,
          entry.loves,
          entry.views,
          score,
          prizes[i],
          body.publish,
          req.user!.id,
        ],
      );
    }

    const { rows } = await query(
      `SELECT to_char(contest_date, 'YYYY-MM-DD') AS contest_date, rank, story_id, author_name,
              image_url, media_type, stall_name, food_item, caption, loves, views, score, prize, published, verified_at
       FROM photo_contest_winners WHERE contest_date = $1::date ORDER BY rank ASC`,
      [contestDate],
    );
    res.json({ ok: true, contestDate, winners: rows });
  } catch (error) {
    next(error);
  }
});

adminContestRouter.patch("/api/admin/contest/winners/:date/publish", async (req, res, next) => {
  try {
    await ensureStoriesTable();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.params.date)) {
      throw new HttpError(400, "Invalid contest date format. Expected YYYY-MM-DD.");
    }
    const body = z.object({ published: z.boolean() }).parse(req.body);
    const { rows } = await query(
      `UPDATE photo_contest_winners SET published = $2 WHERE contest_date = $1::date
       RETURNING to_char(contest_date, 'YYYY-MM-DD') AS contest_date, rank, author_name, published`,
      [req.params.date, body.published],
    );
    res.json({ ok: true, winners: rows });
  } catch (error) {
    next(error);
  }
});

adminContestRouter.delete("/api/admin/contest/winners/:date", async (req, res, next) => {
  try {
    await ensureStoriesTable();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(req.params.date)) {
      throw new HttpError(400, "Invalid contest date format. Expected YYYY-MM-DD.");
    }
    await query(`DELETE FROM photo_contest_winners WHERE contest_date = $1::date`, [req.params.date]);
    res.json({ ok: true, cleared: true });
  } catch (error) {
    next(error);
  }
});
