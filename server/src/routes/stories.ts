import { createHash, randomUUID } from "node:crypto";
import { appendFile, mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const storiesRouter = Router();

const ALLOWED_TYPES: Record<string, { ext: string; mediaType: "image" | "video" }> = {
  "image/jpeg": { ext: "jpg", mediaType: "image" },
  "image/jpg": { ext: "jpg", mediaType: "image" },
  "image/png": { ext: "png", mediaType: "image" },
  "image/webp": { ext: "webp", mediaType: "image" },
  "video/mp4": { ext: "mp4", mediaType: "video" },
  "video/webm": { ext: "webm", mediaType: "video" },
};

const CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB chunks stay well under Nginx limit
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB max for short contest videos

const engagementLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many engagement requests. Please slow down." },
});

let storiesTableEnsured = false;
export async function ensureStoriesTable(): Promise<void> {
  if (storiesTableEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS stories (
      id text PRIMARY KEY,
      user_id uuid,
      name text NOT NULL DEFAULT 'Guest',
      text text NOT NULL DEFAULT '',
      strand text NOT NULL DEFAULT 'food',
      place text,
      image_url text,
      alt text,
      media_type text NOT NULL DEFAULT 'image',
      stall_id text,
      stall_name text,
      food_item text,
      contest_entry boolean NOT NULL DEFAULT false,
      contest_tag text,
      moderation_status text NOT NULL DEFAULT 'approved',
      views int NOT NULL DEFAULT 0,
      loves int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS user_id uuid`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image'`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS stall_id text`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS stall_name text`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS food_item text`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS contest_entry boolean NOT NULL DEFAULT false`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS contest_tag text`);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'approved'`);
  await query(`CREATE INDEX IF NOT EXISTS stories_created_at_idx ON stories (created_at DESC)`);
  await query(`
    CREATE TABLE IF NOT EXISTS story_likes (
      story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
      user_id uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (story_id, user_id)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS story_views (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
      viewer_key text NOT NULL,
      view_date date NOT NULL,
      is_valid boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (story_id, viewer_key, view_date)
    )
  `);
  await query(`ALTER TABLE story_views ADD COLUMN IF NOT EXISTS is_valid boolean NOT NULL DEFAULT true`);
  await query(`
    CREATE TABLE IF NOT EXISTS story_engagement_events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      story_id text NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
      event_type text NOT NULL,
      actor_key text NOT NULL,
      ip_hash text NOT NULL,
      flagged_suspicious boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS photo_contest_config (
      id text PRIMARY KEY DEFAULT 'default',
      title text NOT NULL DEFAULT 'COLOURS ’27 Food Story Contest',
      prize_1 text NOT NULL DEFAULT 'Admin configured',
      prize_2 text NOT NULL DEFAULT 'Admin configured',
      prize_3 text NOT NULL DEFAULT 'Admin configured',
      rules text NOT NULL DEFAULT 'Upload a photo or short video of your favourite COLOURS ’27 food stall with #COLOURS27FoodStory. One like per verified user per story; unique daily views only. All entries undergo anti-fraud review before daily winners are published.',
      active boolean NOT NULL DEFAULT true,
      starts_at timestamptz NOT NULL DEFAULT '2027-01-07T00:00:00+05:30',
      ends_at timestamptz NOT NULL DEFAULT '2027-01-09T23:59:59+05:30',
      hashtag text NOT NULL DEFAULT '#COLOURS27FoodStory',
      like_weight int NOT NULL DEFAULT 3,
      view_weight int NOT NULL DEFAULT 1,
      daily_windows jsonb NOT NULL DEFAULT '[{"day":1,"date":"2027-01-07","label":"Day 1 · Jan 7"},{"day":2,"date":"2027-01-08","label":"Day 2 · Jan 8"},{"day":3,"date":"2027-01-09","label":"Day 3 · Jan 9"}]'::jsonb,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`ALTER TABLE photo_contest_config ADD COLUMN IF NOT EXISTS starts_at timestamptz NOT NULL DEFAULT '2027-01-07T00:00:00+05:30'`);
  await query(`ALTER TABLE photo_contest_config ADD COLUMN IF NOT EXISTS ends_at timestamptz NOT NULL DEFAULT '2027-01-09T23:59:59+05:30'`);
  await query(`ALTER TABLE photo_contest_config ADD COLUMN IF NOT EXISTS hashtag text NOT NULL DEFAULT '#COLOURS27FoodStory'`);
  await query(`ALTER TABLE photo_contest_config ADD COLUMN IF NOT EXISTS like_weight int NOT NULL DEFAULT 3`);
  await query(`ALTER TABLE photo_contest_config ADD COLUMN IF NOT EXISTS view_weight int NOT NULL DEFAULT 1`);
  await query(`ALTER TABLE photo_contest_config ADD COLUMN IF NOT EXISTS daily_windows jsonb NOT NULL DEFAULT '[{"day":1,"date":"2027-01-07","label":"Day 1 · Jan 7"},{"day":2,"date":"2027-01-08","label":"Day 2 · Jan 8"},{"day":3,"date":"2027-01-09","label":"Day 3 · Jan 9"}]'::jsonb`);
  await query(`INSERT INTO photo_contest_config (id) VALUES ('default') ON CONFLICT (id) DO NOTHING`);
  await query(`
    CREATE TABLE IF NOT EXISTS photo_contest_winners (
      contest_date date NOT NULL,
      rank int NOT NULL CHECK (rank IN (1, 2, 3)),
      story_id text,
      user_id uuid,
      author_name text NOT NULL,
      image_url text,
      caption text NOT NULL DEFAULT '',
      loves int NOT NULL DEFAULT 0,
      views int NOT NULL DEFAULT 0,
      score int NOT NULL DEFAULT 0,
      media_type text NOT NULL DEFAULT 'image',
      stall_name text,
      food_item text,
      prize text NOT NULL DEFAULT 'Admin configured',
      published boolean NOT NULL DEFAULT true,
      verified_by uuid,
      verified_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (contest_date, rank)
    )
  `);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS views int NOT NULL DEFAULT 0`);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS score int NOT NULL DEFAULT 0`);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'image'`);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS stall_name text`);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS food_item text`);
  await query(`ALTER TABLE photo_contest_winners ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true`);
  storiesTableEnsured = true;
}

function getStoriesDir(): string {
  return path.resolve(env.MEDIA_DIR, "stories");
}

function getTmpDir(): string {
  return path.join(getStoriesDir(), ".tmp");
}

function assertValidUploadId(uploadId: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uploadId)) {
    throw new HttpError(400, "Invalid upload session ID.");
  }
}

function assertValidStoryId(storyId: string): void {
  if (!/^[a-zA-Z0-9_-]{3,90}$/.test(storyId)) {
    throw new HttpError(400, "Invalid story ID format.");
  }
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

function hashValue(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 24);
}

function getClientIpHash(req: express.Request): string {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  return hashValue(ip);
}

export type ContestPhase = "upcoming" | "live" | "ended" | "disabled";

export function computeContestPhase(active: boolean, startsAt: string | Date, endsAt: string | Date, now = new Date()): ContestPhase {
  if (!active) return "disabled";
  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();
  const nowMs = now.getTime();
  if (Number.isFinite(startMs) && nowMs < startMs) return "upcoming";
  if (Number.isFinite(endMs) && nowMs > endMs) return "ended";
  return "live";
}

async function buildContestPayload() {
  await ensureStoriesTable();
  const contestDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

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
  const startsAt = cfg?.starts_at ?? "2027-01-07T00:00:00+05:30";
  const endsAt = cfg?.ends_at ?? "2027-01-09T23:59:59+05:30";
  const active = cfg?.active ?? true;
  const phase = computeContestPhase(active, startsAt, endsAt);

  const [leadingRes, winnersRes, storyStatsRes, participantsTblRes] = await Promise.all([
    query<{
      id: string;
      name: string;
      text: string;
      strand: string;
      image_url: string | null;
      media_type: string;
      stall_id: string | null;
      stall_name: string | null;
      food_item: string | null;
      contest_tag: string | null;
      views: number;
      loves: number;
      score: number;
      created_at: string;
    }>(
      `SELECT id, name, text, strand, image_url, media_type, stall_id, stall_name, food_item, contest_tag,
              views, loves, (loves * $2 + views * $3)::int AS score, created_at
       FROM stories
       WHERE image_url IS NOT NULL
         AND moderation_status = 'approved'
         AND (contest_entry = true OR (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date)
       ORDER BY (loves * $2 + views * $3) DESC, loves DESC, views DESC, created_at ASC
       LIMIT 20`,
      [contestDate, likeWeight, viewWeight],
    ),
    query<{
      contest_date: string;
      rank: number;
      story_id: string | null;
      author_name: string;
      image_url: string | null;
      media_type: string;
      stall_name: string | null;
      food_item: string | null;
      caption: string;
      loves: number;
      views: number;
      score: number;
      prize: string;
      verified_at: string;
    }>(
      `SELECT to_char(contest_date, 'YYYY-MM-DD') AS contest_date,
              rank, story_id, author_name, image_url, media_type, stall_name, food_item,
              caption, loves, views, score, prize, verified_at
       FROM photo_contest_winners
       WHERE published = true AND verified_by IS NOT NULL
       ORDER BY contest_date DESC, rank ASC
       LIMIT 60`,
    ),
    query<{
      total_contest_stories: number;
      total_likes: number;
      total_views: number;
      active_stories: number;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE contest_entry = true)::int AS total_contest_stories,
         COALESCE(SUM(loves) FILTER (WHERE contest_entry = true), 0)::int AS total_likes,
         COALESCE(SUM(views) FILTER (WHERE contest_entry = true), 0)::int AS total_views,
         COUNT(*) FILTER (WHERE created_at > now() - interval '24 hours')::int AS active_stories
       FROM stories
       WHERE moderation_status = 'approved'`,
    ),
    query<{ tbl: string | null }>(`SELECT to_regclass('public.contest_participants')::text AS tbl`),
  ]);

  let totalParticipants = 0;
  if (participantsTblRes.rows[0]?.tbl) {
    const partRes = await query<{ total_participants: number }>(
      `SELECT COUNT(*)::int AS total_participants FROM contest_participants WHERE status = 'active'`,
    );
    totalParticipants = partRes.rows[0]?.total_participants ?? 0;
  }
  const storyStats = storyStatsRes.rows[0];

  const todaysWinners = winnersRes.rows.filter((w) => w.contest_date === contestDate);
  const pastWinners = winnersRes.rows.filter((w) => w.contest_date !== contestDate);

  return {
    contestDate,
    phase,
    windowLabel: "12:00 AM – 11:59 PM IST",
    config: {
      title: cfg?.title ?? "COLOURS ’27 Food Story Contest",
      prize1: cfg?.prize_1 ?? "Admin configured",
      prize2: cfg?.prize_2 ?? "Admin configured",
      prize3: cfg?.prize_3 ?? "Admin configured",
      rules:
        cfg?.rules ??
        "Upload a photo or short video of your favourite COLOURS ’27 food stall with #COLOURS27FoodStory.",
      active,
      startsAt,
      endsAt,
      hashtag: cfg?.hashtag ?? "#COLOURS27FoodStory",
      likeWeight,
      viewWeight,
      dailyWindows: Array.isArray(cfg?.daily_windows) ? cfg.daily_windows : [],
    },
    leadingNow: leadingRes.rows.map((r, idx) => ({
      rank: idx + 1,
      id: r.id,
      name: r.name,
      text: r.text,
      strand: r.strand,
      src: r.image_url,
      mediaType: r.media_type === "video" ? "video" : "image",
      stallId: r.stall_id ?? undefined,
      stallName: r.stall_name ?? undefined,
      foodItem: r.food_item ?? undefined,
      contestTag: r.contest_tag ?? undefined,
      views: r.views,
      loves: r.loves,
      score: r.score,
      at: new Date(r.created_at).getTime(),
    })),
    todaysWinners,
    pastWinners,
    stats: {
      totalParticipants,
      totalContestStories: storyStats?.total_contest_stories ?? 0,
      totalLikes: storyStats?.total_likes ?? 0,
      totalViews: storyStats?.total_views ?? 0,
      activeStories: storyStats?.active_stories ?? 0,
    },
  };
}

const InitUploadSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp", "video/mp4", "video/webm"]),
});

async function assertUploadsUnlocked(): Promise<void> {
  const cfgRes = await query<{ active: boolean; starts_at: string; ends_at: string }>(
    `SELECT active, starts_at, ends_at FROM photo_contest_config WHERE id = 'default'`,
  );
  const cfg = cfgRes.rows[0];
  if (!cfg) return;
  const startsMs = Date.parse(cfg.starts_at);
  if (Number.isFinite(startsMs) && Date.now() < startsMs) {
    throw new HttpError(403, "Story and photo uploads unlock when the contest countdown ends.");
  }
}

storiesRouter.post("/api/stories/upload/init", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    await assertUploadsUnlocked();
    const body = InitUploadSchema.parse(req.body);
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

const chunkRawMiddleware = express.raw({ type: "application/octet-stream", limit: "4mb" });

const handleUploadChunk: express.RequestHandler = async (req, res, next) => {
  try {
    const uploadId = String(req.params.uploadId ?? "");
    assertValidUploadId(uploadId);
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new HttpError(400, "Empty upload chunk.");
    }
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

storiesRouter.put("/api/stories/upload/chunk/:uploadId", requireAuth, chunkRawMiddleware, handleUploadChunk);
storiesRouter.post("/api/stories/upload/chunk/:uploadId", requireAuth, chunkRawMiddleware, handleUploadChunk);

storiesRouter.post("/api/stories/upload/complete/:uploadId", requireAuth, async (req, res, next) => {
  try {
    const uploadId = req.params.uploadId;
    assertValidUploadId(uploadId);
    const tmpDir = getTmpDir();
    const metaPath = path.join(tmpDir, `${uploadId}.json`);
    const partPath = path.join(tmpDir, `${uploadId}.part`);

    const metaRaw = await readFile(metaPath, "utf8").catch(() => {
      throw new HttpError(404, "Upload session not found.");
    });
    const meta = JSON.parse(metaRaw) as { fileName: string; contentType: string };
    const typeInfo = ALLOWED_TYPES[meta.contentType];
    if (!typeInfo) {
      throw new HttpError(400, "Unsupported media type. Use JPG, PNG, WEBP, MP4, or WEBM.");
    }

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

    const safeName = meta.fileName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "story";
    const finalFileName = `${randomUUID()}-${safeName}.${typeInfo.ext}`;
    const storiesDir = getStoriesDir();
    await mkdir(storiesDir, { recursive: true });
    await rename(partPath, path.join(storiesDir, finalFileName));
    await rm(metaPath, { force: true });

    res.status(201).json({
      url: `/uploads/stories/${encodeURIComponent(finalFileName)}`,
      mediaType: typeInfo.mediaType,
    });
  } catch (error) {
    next(error);
  }
});

const CreateStorySchema = z.object({
  name: z.string().trim().max(40).default("Guest"),
  text: z.string().trim().max(240).default(""),
  strand: z.string().trim().max(24).default("food"),
  place: z.string().trim().max(40).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  mediaType: z.enum(["image", "video"]).default("image"),
  stallId: z.string().trim().max(80).optional(),
  stallName: z.string().trim().max(120).optional(),
  foodItem: z.string().trim().max(120).optional(),
  contestEntry: z.boolean().default(false),
  contestTag: z.string().trim().max(60).optional(),
  alt: z.string().trim().max(200).optional(),
});

storiesRouter.get("/api/stories", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const userId = req.user?.id ?? "00000000-0000-0000-0000-000000000000";
    const result = await query<{
      id: string;
      user_id: string | null;
      name: string;
      text: string;
      strand: string;
      place: string | null;
      image_url: string | null;
      media_type: string;
      stall_id: string | null;
      stall_name: string | null;
      food_item: string | null;
      contest_entry: boolean;
      contest_tag: string | null;
      alt: string | null;
      views: number;
      loves: number;
      loved: boolean;
      created_at: string;
    }>(
      `SELECT s.id, s.user_id, s.name, s.text, s.strand, s.place, s.image_url, s.media_type,
              s.stall_id, s.stall_name, s.food_item, s.contest_entry, s.contest_tag, s.alt,
              s.views, s.loves, s.created_at,
              EXISTS (
                SELECT 1 FROM story_likes sl
                WHERE sl.story_id = s.id AND sl.user_id = $1::uuid
              ) AS loved
       FROM stories s
       WHERE s.moderation_status = 'approved'
         AND (s.contest_entry = true OR s.created_at > now() - interval '24 hours')
       ORDER BY s.created_at DESC
       LIMIT 100`,
      [userId],
    );
    res.json({
      stories: result.rows.map((row) => ({
        id: row.id,
        userId: row.user_id ?? undefined,
        mine: Boolean(req.user && (row.user_id === req.user.id || req.user.otpAuthenticated)),
        name: row.name,
        text: row.text,
        strand: row.strand,
        place: row.place ?? undefined,
        src: row.image_url ?? undefined,
        mediaType: row.media_type === "video" ? "video" : "image",
        stallId: row.stall_id ?? undefined,
        stallName: row.stall_name ?? undefined,
        foodItem: row.food_item ?? undefined,
        contestEntry: Boolean(row.contest_entry),
        contestTag: row.contest_tag ?? undefined,
        alt: row.alt ?? undefined,
        at: new Date(row.created_at).getTime(),
        views: row.views,
        loves: row.loves,
        loved: Boolean(row.loved),
      })),
    });
  } catch (error) {
    next(error);
  }
});

storiesRouter.post("/api/stories", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    await assertUploadsUnlocked();
    const body = CreateStorySchema.parse(req.body);
    if (!body.text && !body.imageUrl) {
      throw new HttpError(400, "Write a caption or upload a food photo/video before posting.");
    }
    if (body.imageUrl && !body.imageUrl.startsWith("/uploads/stories/")) {
      throw new HttpError(400, "Invalid story media URL.");
    }

    if (body.contestEntry) {
      const cfgRes = await query<{ active: boolean; starts_at: string; ends_at: string; hashtag: string }>(
        "SELECT active, starts_at, ends_at, hashtag FROM photo_contest_config WHERE id = 'default'",
      );
      const cfg = cfgRes.rows[0];
      const phase = computeContestPhase(cfg?.active ?? true, cfg?.starts_at ?? "2027-01-07T00:00:00+05:30", cfg?.ends_at ?? "2027-01-09T23:59:59+05:30");
      if (phase !== "live") {
        throw new HttpError(403, phase === "upcoming" ? "The Food Story Contest has not started yet." : "Food Story Contest submissions are currently closed.");
      }
      if (!body.imageUrl) {
        throw new HttpError(400, "Food Story Contest entries require a photo or short video.");
      }
    }

    const id = `story-${randomUUID()}`;
    const result = await query<{
      id: string;
      user_id: string | null;
      name: string;
      text: string;
      strand: string;
      place: string | null;
      image_url: string | null;
      media_type: string;
      stall_id: string | null;
      stall_name: string | null;
      food_item: string | null;
      contest_entry: boolean;
      contest_tag: string | null;
      alt: string | null;
      views: number;
      loves: number;
      created_at: string;
    }>(
      `INSERT INTO stories (
         id, user_id, name, text, strand, place, image_url, media_type,
         stall_id, stall_name, food_item, contest_entry, contest_tag, alt
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING id, user_id, name, text, strand, place, image_url, media_type,
                 stall_id, stall_name, food_item, contest_entry, contest_tag, alt, views, loves, created_at`,
      [
        id,
        req.user!.id,
        body.name || req.user!.fullName || "Guest",
        body.text,
        body.strand,
        body.place ?? null,
        body.imageUrl ?? null,
        body.mediaType,
        body.stallId ?? null,
        body.stallName ?? null,
        body.foodItem ?? null,
        body.contestEntry,
        body.contestEntry ? (body.contestTag || "#COLOURS27FoodStory") : null,
        body.alt ?? null,
      ],
    );
    const row = result.rows[0];
    res.status(201).json({
      story: {
        id: row.id,
        userId: row.user_id ?? undefined,
        mine: true,
        name: row.name,
        text: row.text,
        strand: row.strand,
        place: row.place ?? undefined,
        src: row.image_url ?? undefined,
        mediaType: row.media_type === "video" ? "video" : "image",
        stallId: row.stall_id ?? undefined,
        stallName: row.stall_name ?? undefined,
        foodItem: row.food_item ?? undefined,
        contestEntry: Boolean(row.contest_entry),
        contestTag: row.contest_tag ?? undefined,
        alt: row.alt ?? undefined,
        at: new Date(row.created_at).getTime(),
        views: row.views,
        loves: row.loves,
      },
    });
  } catch (error) {
    next(error);
  }
});

storiesRouter.post("/api/stories/:id/view", engagementLimiter, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const storyId = req.params.id;
    assertValidStoryId(storyId);

    const storyCheck = await query<{ id: string }>(
      `SELECT id FROM stories WHERE id = $1 AND moderation_status = 'approved'`,
      [storyId],
    );
    if (!storyCheck.rows[0]) {
      throw new HttpError(404, "Story not found.");
    }

    const ipHash = getClientIpHash(req);
    const uaHash = hashValue(String(req.headers["user-agent"] ?? ""));
    const rawViewerToken = String(req.headers["x-viewer-id"] ?? "").trim();
    const hasViewerToken = /^[a-zA-Z0-9_-]{12,64}$/.test(rawViewerToken);
    const viewerKey = req.user
      ? `user:${req.user.id}`
      : hasViewerToken
        ? `browser:${hashValue(rawViewerToken)}`
        : `anon:${ipHash}:${uaHash}`;
    const viewDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const burstRes = await query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM story_engagement_events
       WHERE ip_hash = $1 AND story_id = $2 AND event_type = 'view' AND created_at > now() - interval '1 minute'`,
      [ipHash, storyId],
    );
    const isAnonBurst = !req.user && Number(burstRes.rows[0]?.cnt ?? 0) >= 15;
    const isValidView = !isAnonBurst;

    const inserted = await query<{ id: string }>(
      `INSERT INTO story_views (story_id, viewer_key, view_date, is_valid)
       VALUES ($1, $2, $3::date, $4)
       ON CONFLICT (story_id, viewer_key, view_date) DO NOTHING
       RETURNING id`,
      [storyId, viewerKey, viewDate, isValidView],
    );

    await query(
      `INSERT INTO story_engagement_events (story_id, event_type, actor_key, ip_hash, flagged_suspicious)
       VALUES ($1, 'view', $2, $3, $4)`,
      [storyId, viewerKey, ipHash, isAnonBurst],
    );

    const updated = await query<{ views: number; raw_views: number }>(
      `UPDATE stories
       SET raw_views = raw_views + 1,
           views = (SELECT count(*)::int FROM story_views WHERE story_id = $1 AND is_valid = true)
       WHERE id = $1
       RETURNING views, raw_views`,
      [storyId],
    );
    res.json({
      ok: true,
      counted: inserted.rows.length > 0 && isValidView,
      views: updated.rows[0]?.views ?? 0,
      rawViews: updated.rows[0]?.raw_views ?? 0,
    });
  } catch (error) {
    next(error);
  }
});

storiesRouter.get("/api/stories/contest/public", async (_req, res, next) => {
  try {
    res.json(await buildContestPayload());
  } catch (error) {
    next(error);
  }
});

storiesRouter.get("/api/stories/contest", requireAuth, async (_req, res, next) => {
  try {
    res.json(await buildContestPayload());
  } catch (error) {
    next(error);
  }
});

storiesRouter.post("/api/stories/:id/love", engagementLimiter, requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const storyId = req.params.id;
    assertValidStoryId(storyId);

    const storyCheck = await query<{ id: string }>(
      `SELECT id FROM stories WHERE id = $1 AND moderation_status = 'approved'`,
      [storyId],
    );
    if (!storyCheck.rows[0]) {
      throw new HttpError(404, "Story not found.");
    }

    const userId = req.user!.id;
    const ipHash = getClientIpHash(req);
    const actorKey = `user:${userId}`;

    const existing = await query<{ story_id: string }>(
      "SELECT story_id FROM story_likes WHERE story_id = $1 AND user_id = $2",
      [storyId, userId],
    );

    let loved: boolean;
    if (existing.rows[0]) {
      await query("DELETE FROM story_likes WHERE story_id = $1 AND user_id = $2", [storyId, userId]);
      loved = false;
    } else {
      await query(
        "INSERT INTO story_likes (story_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [storyId, userId],
      );
      loved = true;
    }

    const recentLikes = await query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM story_engagement_events
       WHERE (actor_key = $1 OR ip_hash = $2)
         AND event_type IN ('like', 'unlike')
         AND created_at > now() - interval '2 minutes'`,
      [actorKey, ipHash],
    );
    const suspicious = Number(recentLikes.rows[0]?.cnt ?? 0) >= 12;

    await query(
      `INSERT INTO story_engagement_events (story_id, event_type, actor_key, ip_hash, flagged_suspicious)
       VALUES ($1, $2, $3, $4, $5)`,
      [storyId, loved ? "like" : "unlike", actorKey, ipHash, suspicious],
    );

    const updated = await query<{ loves: number }>(
      `UPDATE stories
       SET loves = (
         (SELECT count(*)::int FROM story_likes WHERE story_id = $1)
         + (SELECT count(*)::int FROM contest_likes WHERE story_id = $1)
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

storiesRouter.delete("/api/stories/:id", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const existing = await query<{ user_id: string | null; image_url: string | null }>(
      "SELECT user_id, image_url FROM stories WHERE id = $1",
      [req.params.id],
    );
    const row = existing.rows[0];
    if (!row) {
      res.json({ ok: true });
      return;
    }
    if (row.user_id && row.user_id !== req.user!.id && !req.user!.otpAuthenticated) {
      throw new HttpError(403, "You can only delete your own story.");
    }
    await query("DELETE FROM stories WHERE id = $1", [req.params.id]);
    const imageUrl = row.image_url;
    if (imageUrl?.startsWith("/uploads/stories/")) {
      const fileName = decodeURIComponent(imageUrl.slice("/uploads/stories/".length));
      const filePath = path.resolve(getStoriesDir(), fileName);
      if (filePath.startsWith(`${getStoriesDir()}${path.sep}`)) {
        await rm(filePath, { force: true }).catch(() => {});
      }
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
