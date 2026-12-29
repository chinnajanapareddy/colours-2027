import { Router } from "express";
import { z } from "zod";
import { query, withTransaction } from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { getIstDate } from "./contest.js";
import { ensureDiariesTables } from "./diaries.js";

export const adminDiariesRouter = Router();

adminDiariesRouter.use("/api/admin/diaries", requireAdmin());

adminDiariesRouter.get("/api/admin/diaries", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const todayIst = getIstDate();
    const dateParam = String(req.query.date ?? "").trim();
    const categoryParam = String(req.query.category ?? "").trim();
    const statusParam = String(req.query.status ?? "").trim();
    const searchParam = String(req.query.q ?? "").trim();

    const where: string[] = [];
    const params: unknown[] = [];

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      params.push(dateParam);
      where.push(`s.submission_date_ist = $${params.length}::date`);
    }
    if (categoryParam && categoryParam !== "all") {
      params.push(categoryParam);
      where.push(`s.category_id = $${params.length}`);
    }
    if (statusParam && ["approved", "hidden", "removed"].includes(statusParam)) {
      params.push(statusParam);
      where.push(`s.moderation_status = $${params.length}`);
    }
    if (searchParam) {
      params.push(`%${searchParam}%`);
      where.push(`(s.participant_code ILIKE $${params.length} OR s.caption ILIKE $${params.length} OR p.mobile ILIKE $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [subsRes, catsRes, analyticsRes, catDistRes, dailyStatsRes] = await Promise.all([
      query<{
        id: string;
        participant_id: string;
        participant_code: string;
        participant_mobile: string;
        category_id: string;
        category_name: string;
        caption: string;
        hashtags: string[];
        media_url: string;
        media_type: string;
        submission_date_ist: string;
        moderation_status: string;
        featured_status: boolean;
        likes_count: number;
        views_count: number;
        raw_views_count: number;
        created_at: string;
      }>(
        `SELECT s.id, s.participant_id, s.participant_code, p.mobile AS participant_mobile,
                s.category_id, c.name AS category_name, s.caption, s.hashtags,
                s.media_url, s.media_type, to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
                s.moderation_status, s.featured_status, s.likes_count, s.views_count, s.raw_views_count, s.created_at
         FROM daily_diary_submissions s
         JOIN daily_diary_participants p ON p.id = s.participant_id
         JOIN daily_diary_categories c ON c.id = s.category_id
         ${whereSql}
         ORDER BY s.created_at DESC
         LIMIT 250`,
        params,
      ),
      query<{
        id: string;
        slug: string;
        name: string;
        description: string;
        color_hex: string;
        sort_order: number;
        active: boolean;
      }>(
        `SELECT id, slug, name, description, color_hex, sort_order, active
         FROM daily_diary_categories
         ORDER BY sort_order ASC, name ASC`,
      ),
      query<{
        total_participants: number;
        daily_registrations: number;
        daily_submissions: number;
        total_submissions: number;
        total_photos: number;
        total_videos: number;
        total_likes: number;
        total_views: number;
        featured_count: number;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM daily_diary_participants) AS total_participants,
           (SELECT COUNT(*)::int FROM daily_diary_participants WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date) AS daily_registrations,
           (SELECT COUNT(*)::int FROM daily_diary_submissions WHERE submission_date_ist = $1::date) AS daily_submissions,
           (SELECT COUNT(*)::int FROM daily_diary_submissions) AS total_submissions,
           (SELECT COUNT(*)::int FROM daily_diary_submissions WHERE media_type = 'image') AS total_photos,
           (SELECT COUNT(*)::int FROM daily_diary_submissions WHERE media_type = 'video') AS total_videos,
           (SELECT COALESCE(SUM(likes_count), 0)::int FROM daily_diary_submissions) AS total_likes,
           (SELECT COALESCE(SUM(views_count), 0)::int FROM daily_diary_submissions) AS total_views,
           (SELECT COUNT(*)::int FROM daily_diary_submissions WHERE featured_status = true) AS featured_count`,
        [todayIst],
      ),
      query<{ category_id: string; category_name: string; count: number }>(
        `SELECT c.id AS category_id, c.name AS category_name, COUNT(s.id)::int AS count
         FROM daily_diary_categories c
         LEFT JOIN daily_diary_submissions s ON s.category_id = c.id
         GROUP BY c.id, c.name, c.sort_order
         ORDER BY count DESC, c.sort_order ASC`,
      ),
      query<{ date: string; submissions: number; photos: number; videos: number }>(
        `SELECT to_char(submission_date_ist, 'YYYY-MM-DD') AS date,
                COUNT(*)::int AS submissions,
                COUNT(*) FILTER (WHERE media_type = 'image')::int AS photos,
                COUNT(*) FILTER (WHERE media_type = 'video')::int AS videos
         FROM daily_diary_submissions
         GROUP BY submission_date_ist
         ORDER BY submission_date_ist DESC
         LIMIT 30`,
      ),
    ]);

    const a = analyticsRes.rows[0];
    res.json({
      todayIst,
      submissions: subsRes.rows.map((r) => ({
        id: r.id,
        participantId: r.participant_id,
        participantCode: r.participant_code,
        participantMobile: r.participant_mobile,
        categoryId: r.category_id,
        categoryName: r.category_name,
        caption: r.caption,
        hashtags: r.hashtags ?? [],
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        submissionDateIst: r.submission_date_ist,
        moderationStatus: r.moderation_status,
        featuredStatus: Boolean(r.featured_status),
        likesCount: r.likes_count,
        viewsCount: r.views_count,
        rawViewsCount: r.raw_views_count,
        createdAt: r.created_at,
      })),
      categories: catsRes.rows,
      analytics: {
        totalParticipants: a?.total_participants ?? 0,
        dailyRegistrations: a?.daily_registrations ?? 0,
        dailySubmissions: a?.daily_submissions ?? 0,
        totalSubmissions: a?.total_submissions ?? 0,
        totalPhotos: a?.total_photos ?? 0,
        totalVideos: a?.total_videos ?? 0,
        totalLikes: a?.total_likes ?? 0,
        totalViews: a?.total_views ?? 0,
        featuredCount: a?.featured_count ?? 0,
        categoryDistribution: catDistRes.rows,
        dailyStats: dailyStatsRes.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});

adminDiariesRouter.get("/api/admin/diaries/export.csv", async (_req, res, next) => {
  try {
    await ensureDiariesTables();
    const { rows } = await query<{
      id: string;
      participant_code: string;
      participant_mobile: string;
      category_name: string;
      caption: string;
      media_type: string;
      submission_date_ist: string;
      moderation_status: string;
      featured_status: boolean;
      likes_count: number;
      views_count: number;
      created_at: string;
    }>(
      `SELECT s.id, s.participant_code, p.mobile AS participant_mobile, c.name AS category_name,
              s.caption, s.media_type, to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
              s.moderation_status, s.featured_status, s.likes_count, s.views_count, s.created_at
       FROM daily_diary_submissions s
       JOIN daily_diary_participants p ON p.id = s.participant_id
       JOIN daily_diary_categories c ON c.id = s.category_id
       ORDER BY s.created_at DESC`,
    );

    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = [
      "Submission ID",
      "Participant ID",
      "Mobile (Unverified)",
      "Category",
      "Caption",
      "Media Type",
      "Date (IST)",
      "Moderation Status",
      "Featured",
      "Likes",
      "Unique Views",
      "Created At",
    ].join(",");

    const lines = rows.map((r) =>
      [
        esc(r.id),
        esc(r.participant_code),
        esc(r.participant_mobile),
        esc(r.category_name),
        esc(r.caption),
        esc(r.media_type),
        esc(r.submission_date_ist),
        esc(r.moderation_status),
        esc(r.featured_status ? "Yes" : "No"),
        r.likes_count,
        r.views_count,
        esc(r.created_at),
      ].join(","),
    );

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="colours27-daily-diaries-${getIstDate()}.csv"`);
    res.send([header, ...lines].join("\n"));
  } catch (error) {
    next(error);
  }
});

adminDiariesRouter.patch("/api/admin/diaries/:id/moderation", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const body = z.object({
      moderationStatus: z.enum(["approved", "hidden", "removed"]),
    }).parse(req.body);
    const { rows } = await query<{ id: string; moderation_status: string }>(
      `UPDATE daily_diary_submissions
       SET moderation_status = $1
       WHERE id = $2
       RETURNING id, moderation_status`,
      [body.moderationStatus, req.params.id],
    );
    if (!rows[0]) throw new HttpError(404, "Diary submission not found.");
    res.json({ ok: true, id: rows[0].id, moderationStatus: rows[0].moderation_status });
  } catch (error) {
    next(error);
  }
});

adminDiariesRouter.patch("/api/admin/diaries/:id/featured", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const body = z.object({
      featuredStatus: z.boolean(),
    }).parse(req.body);
    const todayIst = getIstDate();

    const updated = await withTransaction(async (client) => {
      const { rows } = await client.query<{ id: string; featured_status: boolean }>(
        `UPDATE daily_diary_submissions
         SET featured_status = $1,
             featured_at = CASE WHEN $1 THEN now() ELSE NULL END
         WHERE id = $2
         RETURNING id, featured_status`,
        [body.featuredStatus, req.params.id],
      );
      if (!rows[0]) throw new HttpError(404, "Diary submission not found.");
      if (body.featuredStatus) {
        await client.query(
          `INSERT INTO daily_diary_featured (submission_id, featured_date_ist, featured_by)
           VALUES ($1, $2::date, $3)
           ON CONFLICT (submission_id) DO UPDATE SET featured_date_ist = EXCLUDED.featured_date_ist, featured_by = EXCLUDED.featured_by`,
          [req.params.id, todayIst, req.user?.id ?? null],
        );
      } else {
        await client.query(`DELETE FROM daily_diary_featured WHERE submission_id = $1`, [req.params.id]);
      }
      return rows[0];
    });

    res.json({ ok: true, id: updated.id, featuredStatus: updated.featured_status });
  } catch (error) {
    next(error);
  }
});

adminDiariesRouter.post("/api/admin/diaries/categories", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const body = z.object({
      name: z.string().trim().min(2).max(60),
      description: z.string().trim().max(200).default(""),
      colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#101114"),
    }).parse(req.body);
    const slug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const { rows } = await query(
      `INSERT INTO daily_diary_categories (id, slug, name, description, color_hex, sort_order, active)
       VALUES ($1, $1, $2, $3, $4, 99, true)
       RETURNING *`,
      [slug || `cat-${Date.now()}`, body.name, body.description, body.colorHex],
    );
    res.status(201).json({ category: rows[0] });
  } catch (error) {
    next(error);
  }
});

adminDiariesRouter.patch("/api/admin/diaries/categories/:id", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const body = z.object({
      name: z.string().trim().min(2).max(60).optional(),
      description: z.string().trim().max(200).optional(),
      colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      active: z.boolean().optional(),
    }).parse(req.body);

    const updates: string[] = [];
    const values: unknown[] = [];
    if (body.name !== undefined) {
      values.push(body.name);
      updates.push(`name = $${values.length}`);
    }
    if (body.description !== undefined) {
      values.push(body.description);
      updates.push(`description = $${values.length}`);
    }
    if (body.colorHex !== undefined) {
      values.push(body.colorHex);
      updates.push(`color_hex = $${values.length}`);
    }
    if (body.active !== undefined) {
      values.push(body.active);
      updates.push(`active = $${values.length}`);
    }
    if (!updates.length) throw new HttpError(400, "No category fields provided.");
    values.push(req.params.id);

    const { rows } = await query(
      `UPDATE daily_diary_categories SET ${updates.join(", ")} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    if (!rows[0]) throw new HttpError(404, "Category not found.");
    res.json({ category: rows[0] });
  } catch (error) {
    next(error);
  }
});
