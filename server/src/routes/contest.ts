import { createHash, randomInt, randomUUID } from "node:crypto";
import { appendFile, mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { createContestParticipantToken, verifyContestParticipantToken, type ParticipantClaims } from "../auth/tokens.js";
import { env } from "../config/env.js";
import { query, withTransaction } from "../db/pool.js";
import { HttpError } from "../middleware/error.js";
import { computeContestPhase, ensureStoriesTable } from "./stories.js";

export const contestRouter = Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 25,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many registration attempts. Please try again shortly." },
});

const contestEngagementLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});

const ALLOWED_TYPES: Record<string, { ext: string; mediaType: "image" | "video" }> = {
  "image/jpeg": { ext: "jpg", mediaType: "image" },
  "image/jpg": { ext: "jpg", mediaType: "image" },
  "image/png": { ext: "png", mediaType: "image" },
  "image/webp": { ext: "webp", mediaType: "image" },
  "video/mp4": { ext: "mp4", mediaType: "video" },
  "video/webm": { ext: "webm", mediaType: "video" },
};

const CHUNK_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

let contestTablesEnsured = false;
export async function ensureContestTables(): Promise<void> {
  await ensureStoriesTable();
  if (contestTablesEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS contest_participants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      participant_code text NOT NULL UNIQUE,
      mobile text NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'active',
      created_at timestamptz NOT NULL DEFAULT now(),
      last_seen_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS participant_id uuid`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS participant_code text`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS contest_day date`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS raw_views int NOT NULL DEFAULT 0`);
  await query(`
    CREATE TABLE IF NOT EXISTS contest_submission_log (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      participant_id uuid NOT NULL REFERENCES contest_participants(id) ON DELETE CASCADE,
      contest_day date NOT NULL,
      story_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS contest_likes (
      story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
      actor_key text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (story_id, actor_key)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS contest_daily_snapshots (
      contest_date date NOT NULL,
      story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
      participant_code text NOT NULL,
      valid_likes int NOT NULL DEFAULT 0,
      valid_views int NOT NULL DEFAULT 0,
      raw_views int NOT NULL DEFAULT 0,
      score int NOT NULL DEFAULT 0,
      rank int NOT NULL,
      snapshot_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (contest_date, story_id)
    )
  `);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS participant_code text`);
  contestTablesEnsured = true;
}

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith("0")
      ? digits.slice(1)
      : digits;
  if (!/^[6-9]\d{9}$/.test(ten)) {
    throw new HttpError(400, "Enter a valid 10-digit Indian mobile number.");
  }
  return `+91${ten}`;
}

export function getIstDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

export function extractParticipantClaims(req: express.Request): ParticipantClaims | null {
  const headerToken = String(req.headers["x-contest-token"] ?? "").trim();
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length).trim()
    : "";
  const candidate = headerToken || bearer;
  if (!candidate) return null;
  return verifyContestParticipantToken(candidate);
}

function requireParticipant(req: express.Request): ParticipantClaims {
  const claims = extractParticipantClaims(req);
  if (!claims) {
    throw new HttpError(401, "Contest registration required. Register with your mobile number first.");
  }
  return claims;
}

function getStoriesDir(): string {
  return path.resolve(env.MEDIA_DIR, "stories");
}

function getTmpDir(): string {
  return path.join(getStoriesDir(), ".tmp");
}

function hasValidMediaSignature(header: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg" || contentType === "image/jpg") {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (contentType === "image/png") {
    return header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/webp") {
    return header.length >= 12 && header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP";
  }
  if (contentType === "video/mp4") {
    return header.length >= 8 && header.toString("ascii", 4, 8) === "ftyp";
  }
  if (contentType === "video/webm") {
    return header.length >= 4 && header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  }
  return false;
}

contestRouter.post("/api/contest/register", registerLimiter, async (req, res, next) => {
  try {
    await ensureContestTables();
    const body = z.object({ mobile: z.string().trim().min(10).max(20) }).parse(req.body);
    const mobile = normalizeIndianMobile(body.mobile);

    const result = await withTransaction(async (client) => {
      const existing = await client.query<{
        id: string;
        participant_code: string;
        mobile: string;
        status: string;
        created_at: string;
      }>(
        `SELECT id, participant_code, mobile, status, created_at
         FROM contest_participants
         WHERE mobile = $1
         FOR UPDATE`,
        [mobile],
      );

      if (existing.rows[0]) {
        const row = existing.rows[0];
        if (row.status === "suspended") {
          throw new HttpError(403, "This contest participant account is suspended.");
        }
        await client.query(`UPDATE contest_participants SET last_seen_at = now() WHERE id = $1`, [row.id]);
        return {
          returning: true,
          participant: {
            id: row.id,
            participantCode: row.participant_code,
            mobile: row.mobile,
            status: row.status,
            createdAt: row.created_at,
          },
        };
      }

      let code = `C27-P${randomInt(10000, 100000)}`;
      for (let i = 0; i < 8; i++) {
        const dup = await client.query(`SELECT 1 FROM contest_participants WHERE participant_code = $1`, [code]);
        if (dup.rows.length === 0) break;
        code = `C27-P${randomInt(10000, 100000)}`;
      }

      const inserted = await client.query<{
        id: string;
        participant_code: string;
        mobile: string;
        status: string;
        created_at: string;
      }>(
        `INSERT INTO contest_participants (participant_code, mobile, status)
         VALUES ($1, $2, 'active')
         RETURNING id, participant_code, mobile, status, created_at`,
        [code, mobile],
      );
      const row = inserted.rows[0];
      return {
        returning: false,
        participant: {
          id: row.id,
          participantCode: row.participant_code,
          mobile: row.mobile,
          status: row.status,
          createdAt: row.created_at,
        },
      };
    });

    const participantToken = createContestParticipantToken(
      result.participant.id,
      result.participant.participantCode,
    );

    res.status(result.returning ? 200 : 201).json({
      returning: result.returning,
      unverifiedNotice: "Mobile number is unverified (no OTP). Keep your Participant ID safe.",
      participant: {
        participantCode: result.participant.participantCode,
        mobile: result.participant.mobile,
        status: result.participant.status,
        createdAt: result.participant.createdAt,
      },
      participantToken,
    });
  } catch (error) {
    next(error);
  }
});

contestRouter.get("/api/contest/me", async (req, res, next) => {
  try {
    await ensureContestTables();
    const claims = requireParticipant(req);
    const todayIst = getIstDate();

    const pRes = await query<{
      id: string;
      participant_code: string;
      mobile: string;
      status: string;
      created_at: string;
    }>(
      `SELECT id, participant_code, mobile, status, created_at
       FROM contest_participants WHERE id = $1`,
      [claims.participantId],
    );
    const participant = pRes.rows[0];
    if (!participant) throw new HttpError(401, "Participant account not found.");
    if (participant.status === "suspended") throw new HttpError(403, "Participant account is suspended.");

    const cfgRes = await query<{ like_weight: number; view_weight: number }>(
      `SELECT like_weight, view_weight FROM photo_contest_config WHERE id = 'default'`,
    );
    const likeWeight = cfgRes.rows[0]?.like_weight ?? 3;
    const viewWeight = cfgRes.rows[0]?.view_weight ?? 1;

    const [usedRes, storiesRes, overallRanksRes, dailyRanksRes] = await Promise.all([
      query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM contest_submission_log
         WHERE participant_id = $1 AND contest_day = $2::date`,
        [participant.id, todayIst],
      ),
      query<{
        id: string;
        text: string;
        image_url: string | null;
        media_type: string;
        stall_name: string | null;
        food_item: string | null;
        contest_day: string | null;
        loves: number;
        views: number;
        raw_views: number;
        created_at: string;
      }>(
        `SELECT id, text, image_url, media_type, stall_name, food_item,
                to_char(contest_day, 'YYYY-MM-DD') AS contest_day,
                loves, views, raw_views, created_at
         FROM stories
         WHERE participant_id = $1 AND moderation_status = 'approved'
         ORDER BY created_at DESC`,
        [participant.id],
      ),
      query<{ participant_id: string; total_score: number }>(
        `SELECT participant_id,
                SUM(loves * $1 + views * $2)::int AS total_score
         FROM stories
         WHERE contest_entry = true AND moderation_status = 'approved' AND participant_id IS NOT NULL
         GROUP BY participant_id
         ORDER BY total_score DESC, SUM(loves) DESC, SUM(views) DESC, MIN(created_at) ASC`,
        [likeWeight, viewWeight],
      ),
      query<{ participant_id: string; daily_score: number }>(
        `SELECT participant_id,
                SUM(loves * $1 + views * $2)::int AS daily_score
         FROM stories
         WHERE contest_entry = true AND moderation_status = 'approved'
           AND participant_id IS NOT NULL AND contest_day = $3::date
         GROUP BY participant_id
         ORDER BY daily_score DESC, SUM(loves) DESC, SUM(views) DESC, MIN(created_at) ASC`,
        [likeWeight, viewWeight, todayIst],
      ),
    ]);

    const usedToday = Number(usedRes.rows[0]?.cnt ?? 0);
    const overallIdx = overallRanksRes.rows.findIndex((r) => r.participant_id === participant.id);
    const dailyIdx = dailyRanksRes.rows.findIndex((r) => r.participant_id === participant.id);
    const totalLikes = storiesRes.rows.reduce((sum, s) => sum + s.loves, 0);
    const totalValidViews = storiesRes.rows.reduce((sum, s) => sum + s.views, 0);
    const overallScore = totalLikes * likeWeight + totalValidViews * viewWeight;

    res.json({
      participant: {
        participantCode: participant.participant_code,
        mobile: participant.mobile,
        status: participant.status,
        createdAt: participant.created_at,
      },
      todayIst,
      dailyLimit: 3,
      usedToday,
      remainingToday: Math.max(0, 3 - usedToday),
      performance: {
        totalLikes,
        totalValidViews,
        overallScore,
        dailyRank: dailyIdx >= 0 ? dailyIdx + 1 : null,
        overallRank: overallIdx >= 0 ? overallIdx + 1 : null,
      },
      stories: storiesRes.rows.map((s) => ({
        ...s,
        score: s.loves * likeWeight + s.views * viewWeight,
      })),
    });
  } catch (error) {
    next(error);
  }
});

contestRouter.get("/api/contest/feed", async (req, res, next) => {
  try {
    await ensureContestTables();
    const filter = String(req.query.filter ?? "all");
    const dateFilter = String(req.query.date ?? "").trim();
    const claims = extractParticipantClaims(req);
    const actorKey = claims
      ? `participant:${claims.participantId}`
      : req.user
        ? `user:${req.user.id}`
        : "";

    const cfgRes = await query<{ like_weight: number; view_weight: number }>(
      `SELECT like_weight, view_weight FROM photo_contest_config WHERE id = 'default'`,
    );
    const likeWeight = cfgRes.rows[0]?.like_weight ?? 3;
    const viewWeight = cfgRes.rows[0]?.view_weight ?? 1;

    const orderBy =
      filter === "most_liked"
        ? "s.loves DESC, s.views DESC, s.created_at ASC"
        : filter === "most_viewed"
          ? "s.views DESC, s.loves DESC, s.created_at ASC"
          : filter === "popular" || filter === "daily_top"
            ? "(s.loves * $1 + s.views * $2) DESC, s.loves DESC, s.views DESC, s.created_at ASC"
            : "s.created_at DESC";

    const useDate = /^\d{4}-\d{2}-\d{2}$/.test(dateFilter)
      ? dateFilter
      : filter === "daily_top"
        ? getIstDate()
        : null;

    const { rows } = await query<{
      id: string;
      participant_code: string | null;
      name: string;
      text: string;
      strand: string;
      image_url: string | null;
      media_type: string;
      stall_id: string | null;
      stall_name: string | null;
      food_item: string | null;
      contest_tag: string | null;
      contest_day: string | null;
      views: number;
      raw_views: number;
      loves: number;
      score: number;
      loved: boolean;
      created_at: string;
    }>(
      `SELECT s.id, COALESCE(s.participant_code, 'C27-GUEST') AS participant_code,
              s.name, s.text, s.strand, s.image_url, s.media_type,
              s.stall_id, s.stall_name, s.food_item, s.contest_tag,
              to_char(s.contest_day, 'YYYY-MM-DD') AS contest_day,
              s.views, s.raw_views, s.loves, (s.loves * $1 + s.views * $2)::int AS score,
              CASE WHEN $3 = '' THEN false
                   ELSE EXISTS (SELECT 1 FROM contest_likes cl WHERE cl.story_id = s.id AND cl.actor_key = $3)
              END AS loved,
              s.created_at
       FROM stories s
       WHERE s.contest_entry = true
         AND s.moderation_status = 'approved'
         AND ($4::date IS NULL OR s.contest_day = $4::date)
       ORDER BY ${orderBy}
       LIMIT 150`,
      [likeWeight, viewWeight, actorKey, useDate],
    );

    res.json({
      stories: rows.map((r) => ({
        id: r.id,
        participantCode: r.participant_code,
        text: r.text,
        strand: r.strand,
        src: r.image_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        stallId: r.stall_id ?? undefined,
        stallName: r.stall_name ?? undefined,
        foodItem: r.food_item ?? undefined,
        contestTag: r.contest_tag ?? "#COLOURS27FoodStory",
        contestDay: r.contest_day ?? undefined,
        views: r.views,
        rawViews: r.raw_views,
        loves: r.loves,
        score: r.score,
        loved: Boolean(r.loved),
        at: new Date(r.created_at).getTime(),
      })),
    });
  } catch (error) {
    next(error);
  }
});

contestRouter.get("/api/contest/leaderboard", async (req, res, next) => {
  try {
    await ensureContestTables();
    const dateParam = String(req.query.date ?? getIstDate()).trim();
    const contestDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : getIstDate();

    const cfgRes = await query<{ like_weight: number; view_weight: number; daily_windows: unknown }>(
      `SELECT like_weight, view_weight, daily_windows FROM photo_contest_config WHERE id = 'default'`,
    );
    const likeWeight = cfgRes.rows[0]?.like_weight ?? 3;
    const viewWeight = cfgRes.rows[0]?.view_weight ?? 1;

    const [dailyRes, overallRes] = await Promise.all([
      query<{
        id: string;
        participant_code: string;
        image_url: string | null;
        media_type: string;
        food_item: string | null;
        stall_name: string | null;
        loves: number;
        views: number;
        raw_views: number;
        score: number;
        created_at: string;
      }>(
        `SELECT s.id, COALESCE(s.participant_code, 'C27-GUEST') AS participant_code,
                s.image_url, s.media_type, s.food_item, s.stall_name,
                s.loves, s.views, s.raw_views, (s.loves * $1 + s.views * $2)::int AS score, s.created_at
         FROM stories s
         WHERE s.contest_entry = true
           AND s.moderation_status = 'approved'
           AND s.contest_day = $3::date
         ORDER BY score DESC, s.loves DESC, s.views DESC, s.created_at ASC
         LIMIT 50`,
        [likeWeight, viewWeight, contestDate],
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
         WHERE s.contest_entry = true
           AND s.moderation_status = 'approved'
           AND s.participant_code IS NOT NULL
         GROUP BY s.participant_code
         ORDER BY final_score DESC, total_likes DESC, total_valid_views DESC, MIN(s.created_at) ASC
         LIMIT 50`,
        [likeWeight, viewWeight],
      ),
    ]);

    res.json({
      contestDate,
      scoring: { likeWeight, viewWeight },
      dailyWindows: Array.isArray(cfgRes.rows[0]?.daily_windows) ? cfgRes.rows[0].daily_windows : [],
      dailyLeaderboard: dailyRes.rows.map((r, i) => ({
        rank: i + 1,
        storyId: r.id,
        participantCode: r.participant_code,
        src: r.image_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        foodItem: r.food_item,
        stallName: r.stall_name,
        validLikes: r.loves,
        validViews: r.views,
        rawViews: r.raw_views,
        score: r.score,
      })),
      overallLeaderboard: overallRes.rows.map((r, i) => ({
        rank: i + 1,
        participantCode: r.participant_code,
        storiesCount: r.stories_count,
        totalValidLikes: r.total_likes,
        totalValidViews: r.total_valid_views,
        totalRawViews: r.total_raw_views,
        finalScore: r.final_score,
      })),
    });
  } catch (error) {
    next(error);
  }
});

contestRouter.post("/api/contest/stories/upload/init", async (req, res, next) => {
  try {
    await ensureContestTables();
    requireParticipant(req);
    const cfgRes = await query<{ active: boolean; starts_at: string; ends_at: string }>(
      `SELECT active, starts_at, ends_at FROM photo_contest_config WHERE id = 'default'`,
    );
    const cfg = cfgRes.rows[0];
    if (cfg) {
      const phase = computeContestPhase(cfg.active, cfg.starts_at, cfg.ends_at);
      if (phase !== "live") {
        throw new HttpError(
          403,
          phase === "upcoming"
            ? "Contest uploads unlock when the countdown ends on January 7, 2027."
            : "Contest submissions are closed.",
        );
      }
    }
    const body = z.object({
      fileName: z.string().min(1).max(200),
      contentType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp", "video/mp4", "video/webm"]),
    }).parse(req.body);
    const uploadId = randomUUID();
    const tmpDir = getTmpDir();
    await mkdir(tmpDir, { recursive: true });
    await writeFile(
      path.join(tmpDir, `${uploadId}.json`),
      JSON.stringify({ fileName: body.fileName, contentType: body.contentType, createdAt: Date.now() }),
      "utf8",
    );
    await writeFile(path.join(tmpDir, `${uploadId}.part`), Buffer.alloc(0));
    res.status(201).json({ uploadId, chunkSizeBytes: CHUNK_SIZE_BYTES });
  } catch (error) {
    next(error);
  }
});

const chunkRaw = express.raw({ type: "application/octet-stream", limit: "4mb" });
const handleContestChunk: express.RequestHandler = async (req, res, next) => {
  try {
    requireParticipant(req);
    const uploadId = String(req.params.uploadId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(uploadId)) throw new HttpError(400, "Invalid upload ID.");
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new HttpError(400, "Empty upload chunk.");
    const partPath = path.join(getTmpDir(), `${uploadId}.part`);
    const metaPath = path.join(getTmpDir(), `${uploadId}.json`);
    const metaRaw = await readFile(metaPath, "utf8").catch(() => {
      throw new HttpError(404, "Upload session not found.");
    });
    const meta = JSON.parse(metaRaw) as { contentType: string };
    const isVideo = meta.contentType.startsWith("video/");
    const received = (await stat(partPath)).size + req.body.length;
    if (isVideo && received > MAX_VIDEO_BYTES) {
      await rm(partPath, { force: true });
      await rm(metaPath, { force: true });
      throw new HttpError(413, "Short videos must be 25 MB or smaller.");
    }
    if (!isVideo && env.STORY_MAX_UPLOAD_MB && received > env.STORY_MAX_UPLOAD_MB * 1024 * 1024) {
      await rm(partPath, { force: true });
      await rm(metaPath, { force: true });
      throw new HttpError(413, `Photo must be ${env.STORY_MAX_UPLOAD_MB} MB or smaller.`);
    }
    await appendFile(partPath, req.body);
    const info = await stat(partPath);
    res.json({ ok: true, receivedBytes: info.size });
  } catch (error) {
    next(error);
  }
};

contestRouter.put("/api/contest/stories/upload/chunk/:uploadId", chunkRaw, handleContestChunk);
contestRouter.post("/api/contest/stories/upload/chunk/:uploadId", chunkRaw, handleContestChunk);

contestRouter.post("/api/contest/stories/upload/complete/:uploadId", async (req, res, next) => {
  try {
    requireParticipant(req);
    const uploadId = req.params.uploadId;
    if (!/^[0-9a-f-]{36}$/i.test(uploadId)) throw new HttpError(400, "Invalid upload ID.");
    const tmpDir = getTmpDir();
    const metaPath = path.join(tmpDir, `${uploadId}.json`);
    const partPath = path.join(tmpDir, `${uploadId}.part`);
    const metaRaw = await readFile(metaPath, "utf8").catch(() => {
      throw new HttpError(404, "Upload session not found.");
    });
    const meta = JSON.parse(metaRaw) as { fileName: string; contentType: string };
    const typeInfo = ALLOWED_TYPES[meta.contentType];
    if (!typeInfo) throw new HttpError(400, "Unsupported media type.");

    const handle = await open(partPath, "r");
    const header = Buffer.alloc(12);
    try {
      await handle.read(header, 0, 12, 0);
    } finally {
      await handle.close();
    }
    if (!hasValidMediaSignature(header, meta.contentType)) {
      await rm(partPath, { force: true });
      await rm(metaPath, { force: true });
      throw new HttpError(400, "Uploaded file signature does not match its declared media type.");
    }

    const safeName = meta.fileName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "contest";
    const finalFileName = `${randomUUID()}-${safeName}.${typeInfo.ext}`;
    const storiesDir = getStoriesDir();
    await mkdir(storiesDir, { recursive: true });
    await rename(partPath, path.join(storiesDir, finalFileName));
    await rm(metaPath, { force: true });
    res.status(201).json({ url: `/uploads/stories/${encodeURIComponent(finalFileName)}`, mediaType: typeInfo.mediaType });
  } catch (error) {
    next(error);
  }
});

contestRouter.post("/api/contest/stories", async (req, res, next) => {
  try {
    await ensureContestTables();
    const claims = requireParticipant(req);
    const body = z.object({
      text: z.string().trim().min(1).max(240),
      imageUrl: z.string().trim().min(1).max(500),
      mediaType: z.enum(["image", "video"]).default("image"),
      stallId: z.string().trim().max(80).optional(),
      stallName: z.string().trim().max(120).optional(),
      foodItem: z.string().trim().min(1).max(120),
      contestTag: z.string().trim().max(60).default("#COLOURS27FoodStory"),
    }).parse(req.body);

    if (!body.imageUrl.startsWith("/uploads/stories/")) {
      throw new HttpError(400, "Invalid story media URL.");
    }

    const todayIst = getIstDate();

    const created = await withTransaction(async (client) => {
      const cfgRes = await client.query<{ active: boolean; starts_at: string; ends_at: string; hashtag: string }>(
        `SELECT active, starts_at, ends_at, hashtag FROM photo_contest_config WHERE id = 'default'`,
      );
      const cfg = cfgRes.rows[0];
      const phase = computeContestPhase(
        cfg?.active ?? true,
        cfg?.starts_at ?? "2027-01-07T00:00:00+05:30",
        cfg?.ends_at ?? "2027-01-09T23:59:59+05:30",
      );
      if (phase !== "live") {
        throw new HttpError(
          403,
          phase === "upcoming"
            ? "Contest submissions open on January 7, 2027."
            : "Contest submissions are closed.",
        );
      }

      const pRes = await client.query<{ id: string; participant_code: string; status: string }>(
        `SELECT id, participant_code, status FROM contest_participants WHERE id = $1 FOR UPDATE`,
        [claims.participantId],
      );
      const participant = pRes.rows[0];
      if (!participant || participant.status === "suspended") {
        throw new HttpError(403, "Participant account is not active.");
      }

      const countRes = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM contest_submission_log
         WHERE participant_id = $1 AND contest_day = $2::date`,
        [participant.id, todayIst],
      );
      const usedToday = Number(countRes.rows[0]?.cnt ?? 0);
      if (usedToday >= 3) {
        throw new HttpError(429, "You have reached today's submission limit. Come back tomorrow!");
      }

      const id = `story-${randomUUID()}`;
      const inserted = await client.query(
        `INSERT INTO stories (
           id, user_id, participant_id, participant_code, name, text, strand,
           image_url, media_type, stall_id, stall_name, food_item,
           contest_entry, contest_tag, contest_day
         )
         VALUES ($1, NULL, $2, $3, $3, $4, 'food', $5, $6, $7, $8, $9, true, $10, $11::date)
         RETURNING id, participant_code, text, image_url, media_type, stall_id, stall_name, food_item,
                   contest_tag, to_char(contest_day, 'YYYY-MM-DD') AS contest_day, views, raw_views, loves, created_at`,
        [
          id,
          participant.id,
          participant.participant_code,
          body.text,
          body.imageUrl,
          body.mediaType,
          body.stallId ?? null,
          body.stallName ?? null,
          body.foodItem,
          body.contestTag || cfg?.hashtag || "#COLOURS27FoodStory",
          todayIst,
        ],
      );

      await client.query(
        `INSERT INTO contest_submission_log (participant_id, contest_day, story_id) VALUES ($1, $2::date, $3)`,
        [participant.id, todayIst, id],
      );

      return { story: inserted.rows[0], usedToday: usedToday + 1 };
    });

    res.status(201).json({
      story: {
        id: created.story.id,
        participantCode: created.story.participant_code,
        text: created.story.text,
        src: created.story.image_url,
        mediaType: created.story.media_type,
        stallId: created.story.stall_id,
        stallName: created.story.stall_name,
        foodItem: created.story.food_item,
        contestTag: created.story.contest_tag,
        contestDay: created.story.contest_day,
        views: created.story.views,
        loves: created.story.loves,
        at: new Date(created.story.created_at).getTime(),
      },
      usedToday: created.usedToday,
      remainingToday: Math.max(0, 3 - created.usedToday),
    });
  } catch (error) {
    next(error);
  }
});

contestRouter.post("/api/contest/stories/:id/love", contestEngagementLimiter, async (req, res, next) => {
  try {
    await ensureContestTables();
    const storyId = req.params.id;
    if (!/^[a-zA-Z0-9_-]{3,90}$/.test(storyId)) throw new HttpError(400, "Invalid story ID format.");

    const claims = extractParticipantClaims(req);
    const actorKey = claims
      ? `participant:${claims.participantId}`
      : req.user
        ? `user:${req.user.id}`
        : null;
    if (!actorKey) {
      throw new HttpError(401, "Register for the contest or sign in to like food stories.");
    }

    const storyCheck = await query<{ id: string }>(
      `SELECT id FROM stories WHERE id = $1 AND moderation_status = 'approved'`,
      [storyId],
    );
    if (!storyCheck.rows[0]) throw new HttpError(404, "Story not found.");

    const ipHash = createHash("sha256")
      .update(req.ip || req.socket.remoteAddress || "unknown")
      .digest("hex")
      .slice(0, 24);

    const existing = await query(
      `SELECT 1 FROM contest_likes WHERE story_id = $1 AND actor_key = $2`,
      [storyId, actorKey],
    );
    let loved: boolean;
    if (existing.rows[0]) {
      await query(`DELETE FROM contest_likes WHERE story_id = $1 AND actor_key = $2`, [storyId, actorKey]);
      loved = false;
    } else {
      await query(
        `INSERT INTO contest_likes (story_id, actor_key) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [storyId, actorKey],
      );
      loved = true;
    }

    const recent = await query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM story_engagement_events
       WHERE (actor_key = $1 OR ip_hash = $2)
         AND event_type IN ('like', 'unlike')
         AND created_at > now() - interval '2 minutes'`,
      [actorKey, ipHash],
    );
    const suspicious = Number(recent.rows[0]?.cnt ?? 0) >= 12;

    await query(
      `INSERT INTO story_engagement_events (story_id, event_type, actor_key, ip_hash, flagged_suspicious)
       VALUES ($1, $2, $3, $4, $5)`,
      [storyId, loved ? "like" : "unlike", actorKey, ipHash, suspicious],
    );

    const updated = await query<{ loves: number }>(
      `UPDATE stories
       SET loves = (
         (SELECT count(*)::int FROM contest_likes WHERE story_id = $1)
         + (SELECT count(*)::int FROM story_likes WHERE story_id = $1)
       )
       WHERE id = $1
       RETURNING loves`,
      [storyId],
    );
    res.json({ ok: true, loved, loves: updated.rows[0]?.loves ?? 0 });
  } catch (error) {
    next(error);
  }
});
