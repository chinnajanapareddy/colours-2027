import { createHash, randomInt, randomUUID } from "node:crypto";
import { appendFile, mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  createDiaryParticipantToken,
  verifyDiaryParticipantToken,
  type ParticipantClaims,
} from "../auth/tokens.js";
import { env } from "../config/env.js";
import { query, withTransaction } from "../db/pool.js";
import { HttpError } from "../middleware/error.js";
import { getIstDate, normalizeIndianMobile } from "./contest.js";

export const diariesRouter = Router();

const registerLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 25,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many registration attempts. Please try again shortly." },
});

const diaryEngagementLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});

const diaryUploadLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many upload attempts. Please wait a few minutes." },
});

const ALLOWED_DIARY_TYPES: Record<string, { ext: string; mediaType: "image" | "video" }> = {
  "image/jpeg": { ext: "jpg", mediaType: "image" },
  "image/jpg": { ext: "jpg", mediaType: "image" },
  "image/png": { ext: "png", mediaType: "image" },
  "image/webp": { ext: "webp", mediaType: "image" },
  "video/mp4": { ext: "mp4", mediaType: "video" },
};

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const CHUNK_SIZE_BYTES = 2 * 1024 * 1024;

export const OFFICIAL_DIARY_CATEGORIES = [
  { id: "behind-the-scenes", slug: "behind-the-scenes", name: "Behind the Scenes", description: "Backstage prep, volunteers, setup and crew moments.", colorHex: "#c22770", sortOrder: 1 },
  { id: "food-stall-moments", slug: "food-stall-moments", name: "Food & Stall Moments", description: "Tasting bites, chai breaks and stall hangouts.", colorHex: "#f9b503", sortOrder: 2 },
  { id: "cultural-dance", slug: "cultural-dance", name: "Cultural & Dance Performances", description: "Classical, hip-hop, folk and stage performances.", colorHex: "#7030a0", sortOrder: 3 },
  { id: "music-entertainment", slug: "music-entertainment", name: "Music & Entertainment", description: "Live bands, DJ nights, singing and crowd energy.", colorHex: "#d7281e", sortOrder: 4 },
  { id: "art-creativity", slug: "art-creativity", name: "Art & Creativity", description: "Installations, painting, crafts and creative corners.", colorHex: "#1848c6", sortOrder: 5 },
  { id: "sports-competitions", slug: "sports-competitions", name: "Sports & Competitions", description: "Matches, cheering squads and victory moments.", colorHex: "#0e8d3b", sortOrder: 6 },
  { id: "festival-preparations", slug: "festival-preparations", name: "Festival Preparations", description: "Decorations, rehearsals and campus countdown.", colorHex: "#f26419", sortOrder: 7 },
  { id: "my-colours-story", slug: "my-colours-story", name: "My COLOURS Story", description: "Friends, memories and your personal festival highlight.", colorHex: "#101114", sortOrder: 8 },
] as const;

let diariesTablesEnsured = false;
export async function ensureDiariesTables(): Promise<void> {
  if (diariesTablesEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_participants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      participant_code text NOT NULL UNIQUE,
      mobile text NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'active',
      created_at timestamptz NOT NULL DEFAULT now(),
      last_seen_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_categories (
      id text PRIMARY KEY,
      slug text NOT NULL UNIQUE,
      name text NOT NULL,
      description text NOT NULL DEFAULT '',
      color_hex text NOT NULL DEFAULT '#101114',
      sort_order int NOT NULL DEFAULT 0,
      active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_submissions (
      id text PRIMARY KEY,
      participant_id uuid NOT NULL REFERENCES daily_diary_participants(id) ON DELETE CASCADE,
      participant_code text NOT NULL,
      category_id text NOT NULL REFERENCES daily_diary_categories(id),
      caption text NOT NULL,
      hashtags text[] NOT NULL DEFAULT '{}',
      media_url text NOT NULL,
      media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
      submission_date_ist date NOT NULL,
      moderation_status text NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'hidden', 'removed')),
      featured_status boolean NOT NULL DEFAULT false,
      featured_at timestamptz,
      likes_count int NOT NULL DEFAULT 0,
      views_count int NOT NULL DEFAULT 0,
      raw_views_count int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (participant_id, submission_date_ist)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_submission_log (
      participant_id uuid NOT NULL REFERENCES daily_diary_participants(id) ON DELETE CASCADE,
      submission_date_ist date NOT NULL,
      submission_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (participant_id, submission_date_ist)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_likes (
      submission_id text NOT NULL REFERENCES daily_diary_submissions(id) ON DELETE CASCADE,
      actor_key text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (submission_id, actor_key)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_views (
      submission_id text NOT NULL REFERENCES daily_diary_submissions(id) ON DELETE CASCADE,
      viewer_key text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (submission_id, viewer_key)
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS daily_diary_featured (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      submission_id text NOT NULL UNIQUE REFERENCES daily_diary_submissions(id) ON DELETE CASCADE,
      featured_date_ist date NOT NULL,
      featured_by uuid,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_diary_submissions_date ON daily_diary_submissions (submission_date_ist DESC, created_at DESC)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_diary_submissions_cat ON daily_diary_submissions (category_id, moderation_status)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_diary_submissions_code ON daily_diary_submissions (participant_code)`);

  for (const cat of OFFICIAL_DIARY_CATEGORIES) {
    await query(
      `INSERT INTO daily_diary_categories (id, slug, name, description, color_hex, sort_order, active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (id) DO NOTHING`,
      [cat.id, cat.slug, cat.name, cat.description, cat.colorHex, cat.sortOrder],
    );
  }
  diariesTablesEnsured = true;
}

export function extractDiaryClaims(req: express.Request): ParticipantClaims | null {
  const headerToken = String(req.headers["x-diary-token"] ?? "").trim();
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length).trim()
    : "";
  const candidate = headerToken || bearer;
  if (!candidate) return null;
  return verifyDiaryParticipantToken(candidate);
}

function requireDiaryParticipant(req: express.Request): ParticipantClaims {
  const claims = extractDiaryClaims(req);
  if (!claims) {
    throw new HttpError(401, "Daily Diaries registration required. Register with your mobile number first.");
  }
  return claims;
}

function getDiariesDir(): string {
  return path.resolve(env.MEDIA_DIR, "diaries");
}

function getTmpDir(): string {
  return path.join(getDiariesDir(), ".tmp");
}

function hasValidMediaSignature(header: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg" || contentType === "image/jpg") {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (contentType === "image/png") {
    return header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/webp") {
    return (
      header.length >= 12 &&
      header.subarray(0, 4).toString("ascii") === "RIFF" &&
      header.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (contentType === "video/mp4") {
    return header.length >= 8 && header.subarray(4, 8).toString("ascii") === "ftyp";
  }
  return false;
}

function actorKeyFor(req: express.Request): string {
  const diary = extractDiaryClaims(req);
  if (diary) return `diary:${diary.participantId}`;
  if (req.user?.id) return `user:${req.user.id}`;
  const ua = String(req.headers["user-agent"] ?? "").slice(0, 120);
  const hash = createHash("sha256").update(`${req.ip}|${ua}`).digest("hex").slice(0, 24);
  return `anon:${hash}`;
}

function assertValidDiaryId(id: string): void {
  if (!/^[a-z0-9-]{4,100}$/i.test(id)) {
    throw new HttpError(400, "Invalid diary submission ID.");
  }
}

function normalizeHashtags(raw: string[] | string | undefined): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : raw.split(/[\s,]+/);
  const cleaned = items
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .filter((t) => /^#[a-zA-Z0-9_]{2,40}$/.test(t));
  return Array.from(new Set(cleaned)).slice(0, 6);
}

diariesRouter.post("/api/diaries/register", registerLimiter, async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const body = z.object({
      mobile: z.string().trim().min(10).max(20),
    }).parse(req.body);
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
         FROM daily_diary_participants
         WHERE mobile = $1
         LIMIT 1`,
        [mobile],
      );
      if (existing.rows[0]) {
        const row = existing.rows[0];
        if (row.status !== "active") {
          throw new HttpError(403, "This Daily Diaries participant account is suspended.");
        }
        await client.query(`UPDATE daily_diary_participants SET last_seen_at = now() WHERE id = $1`, [row.id]);
        return { participant: row, returning: true };
      }

      let code = "";
      for (let attempt = 0; attempt < 25; attempt++) {
        const num = randomInt(10000, 99999);
        const candidate = `CD27-P${num}`;
        const dup = await client.query(`SELECT 1 FROM daily_diary_participants WHERE participant_code = $1`, [candidate]);
        if (dup.rowCount === 0) {
          code = candidate;
          break;
        }
      }
      if (!code) {
        throw new HttpError(500, "Could not allocate a unique Participant ID. Please retry.");
      }

      const inserted = await client.query<{
        id: string;
        participant_code: string;
        mobile: string;
        status: string;
        created_at: string;
      }>(
        `INSERT INTO daily_diary_participants (participant_code, mobile, status)
         VALUES ($1, $2, 'active')
         RETURNING id, participant_code, mobile, status, created_at`,
        [code, mobile],
      );
      return { participant: inserted.rows[0], returning: false };
    });

    const participantToken = createDiaryParticipantToken(result.participant.id, result.participant.participant_code);
    res.status(result.returning ? 200 : 201).json({
      returning: result.returning,
      unverifiedNotice:
        "Mobile numbers are not OTP-verified. Keep your Participant ID safe; anyone using this device or number can retrieve this ID.",
      participant: {
        participantCode: result.participant.participant_code,
        mobile: result.participant.mobile,
        status: result.participant.status,
        createdAt: result.participant.created_at,
      },
      participantToken,
    });
  } catch (error) {
    next(error);
  }
});

diariesRouter.get("/api/diaries/me", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const claims = requireDiaryParticipant(req);
    const todayIst = getIstDate();

    const pRes = await query<{
      id: string;
      participant_code: string;
      mobile: string;
      status: string;
      created_at: string;
    }>(
      `SELECT id, participant_code, mobile, status, created_at
       FROM daily_diary_participants
       WHERE id = $1`,
      [claims.participantId],
    );
    const participant = pRes.rows[0];
    if (!participant || participant.status !== "active") {
      throw new HttpError(401, "Daily Diaries session is invalid or inactive.");
    }

    const [logRes, subsRes] = await Promise.all([
      query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM daily_diary_submission_log
         WHERE participant_id = $1 AND submission_date_ist = $2::date`,
        [participant.id, todayIst],
      ),
      query<{
        id: string;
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
        created_at: string;
      }>(
        `SELECT s.id, s.category_id, c.name AS category_name, s.caption, s.hashtags,
                s.media_url, s.media_type, to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
                s.moderation_status, s.featured_status, s.likes_count, s.views_count, s.created_at
         FROM daily_diary_submissions s
         JOIN daily_diary_categories c ON c.id = s.category_id
         WHERE s.participant_id = $1
         ORDER BY s.created_at DESC
         LIMIT 60`,
        [participant.id],
      ),
    ]);

    const usedToday = Math.min(1, Number(logRes.rows[0]?.cnt ?? 0));
    res.json({
      participant: {
        participantCode: participant.participant_code,
        mobile: participant.mobile,
        status: participant.status,
        createdAt: participant.created_at,
      },
      todayIst,
      dailyLimit: 1,
      usedToday,
      remainingToday: Math.max(0, 1 - usedToday),
      resetsAt: "12:00 AM IST",
      submissions: subsRes.rows.map((r) => ({
        id: r.id,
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
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

diariesRouter.get("/api/diaries/categories", async (_req, res, next) => {
  try {
    await ensureDiariesTables();
    const { rows } = await query<{
      id: string;
      slug: string;
      name: string;
      description: string;
      color_hex: string;
      sort_order: number;
      post_count: number;
    }>(
      `SELECT c.id, c.slug, c.name, c.description, c.color_hex, c.sort_order,
              COUNT(s.id) FILTER (WHERE s.moderation_status = 'approved')::int AS post_count
       FROM daily_diary_categories c
       LEFT JOIN daily_diary_submissions s ON s.category_id = c.id
       WHERE c.active = true
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`,
    );
    res.json({
      categories: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: r.description,
        colorHex: r.color_hex,
        sortOrder: r.sort_order,
        postCount: r.post_count,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/* Direct media upload (base64 JSON) */
diariesRouter.post("/api/diaries/upload", diaryUploadLimiter, async (req, res, next) => {
  try {
    await ensureDiariesTables();
    requireDiaryParticipant(req);
    const body = z.object({
      fileName: z.string().trim().min(1).max(200),
      contentType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp", "video/mp4"]),
      base64: z.string().min(10),
    }).parse(req.body);

    const spec = ALLOWED_DIARY_TYPES[body.contentType];
    if (!spec) throw new HttpError(400, "Unsupported media format. Allowed: JPG, PNG, WebP, MP4.");

    const rawBase64 = body.base64.includes(",") ? body.base64.split(",").pop() ?? "" : body.base64;
    const buf = Buffer.from(rawBase64, "base64");
    const maxBytes = spec.mediaType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (buf.length === 0 || buf.length > maxBytes) {
      throw new HttpError(400, `File size must be under ${Math.round(maxBytes / (1024 * 1024))} MB.`);
    }
    if (!hasValidMediaSignature(buf.subarray(0, 16), body.contentType)) {
      throw new HttpError(400, "Uploaded file signature does not match declared media type.");
    }

    const dir = getDiariesDir();
    await mkdir(dir, { recursive: true });
    const safeName = `${Date.now()}-${randomUUID().slice(0, 8)}.${spec.ext}`;
    const dest = path.resolve(dir, safeName);
    if (!dest.startsWith(dir + path.sep)) {
      throw new HttpError(400, "Invalid upload path.");
    }
    await writeFile(dest, buf);
    res.status(201).json({ url: `/uploads/diaries/${encodeURIComponent(safeName)}`, mediaType: spec.mediaType });
  } catch (error) {
    next(error);
  }
});

/* Chunked media upload for large mobile photos/videos */
diariesRouter.post("/api/diaries/upload/init", diaryUploadLimiter, async (req, res, next) => {
  try {
    await ensureDiariesTables();
    requireDiaryParticipant(req);
    const body = z.object({
      fileName: z.string().trim().min(1).max(200),
      contentType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp", "video/mp4"]),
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

const diaryChunkRaw = express.raw({ type: "application/octet-stream", limit: "4mb" });
diariesRouter.post("/api/diaries/upload/chunk/:uploadId", diaryChunkRaw, async (req, res, next) => {
  try {
    requireDiaryParticipant(req);
    const uploadId = String(req.params.uploadId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(uploadId)) throw new HttpError(400, "Invalid upload ID.");
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new HttpError(400, "Empty upload chunk.");
    const partPath = path.join(getTmpDir(), `${uploadId}.part`);
    const metaPath = path.join(getTmpDir(), `${uploadId}.json`);
    const metaRaw = await readFile(metaPath, "utf8").catch(() => {
      throw new HttpError(404, "Upload session not found.");
    });
    const meta = JSON.parse(metaRaw) as { contentType: string };
    const current = await stat(partPath);
    const maxBytes = meta.contentType.startsWith("video/") ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (current.size + req.body.length > maxBytes) {
      await rm(partPath, { force: true });
      await rm(metaPath, { force: true });
      throw new HttpError(413, `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB upload limit.`);
    }
    await appendFile(partPath, req.body);
    res.json({ ok: true, receivedBytes: current.size + req.body.length });
  } catch (error) {
    next(error);
  }
});

diariesRouter.post("/api/diaries/upload/complete/:uploadId", async (req, res, next) => {
  try {
    requireDiaryParticipant(req);
    const uploadId = String(req.params.uploadId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(uploadId)) throw new HttpError(400, "Invalid upload ID.");
    const tmpDir = getTmpDir();
    const partPath = path.join(tmpDir, `${uploadId}.part`);
    const metaPath = path.join(tmpDir, `${uploadId}.json`);
    const metaRaw = await readFile(metaPath, "utf8").catch(() => {
      throw new HttpError(404, "Upload session not found.");
    });
    const meta = JSON.parse(metaRaw) as { contentType: string };
    const spec = ALLOWED_DIARY_TYPES[meta.contentType];
    if (!spec) throw new HttpError(400, "Unsupported media format.");
    const info = await stat(partPath);
    if (info.size === 0) throw new HttpError(400, "Uploaded file is empty.");
    const fh = await open(partPath, "r");
    const header = Buffer.alloc(16);
    try {
      await fh.read(header, 0, 16, 0);
    } finally {
      await fh.close();
    }
    if (!hasValidMediaSignature(header, meta.contentType)) {
      await rm(partPath, { force: true });
      await rm(metaPath, { force: true });
      throw new HttpError(400, "Invalid image or video file signature.");
    }
    const diariesDir = getDiariesDir();
    await mkdir(diariesDir, { recursive: true });
    const safeName = `${Date.now()}-${uploadId.slice(0, 8)}.${spec.ext}`;
    const destPath = path.resolve(diariesDir, safeName);
    if (!destPath.startsWith(diariesDir + path.sep)) {
      throw new HttpError(400, "Invalid destination path.");
    }
    await rename(partPath, destPath);
    await rm(metaPath, { force: true });
    res.status(201).json({ url: `/uploads/diaries/${encodeURIComponent(safeName)}`, mediaType: spec.mediaType });
  } catch (error) {
    next(error);
  }
});

/* Submit 1 Daily Diary post per IST calendar day */
diariesRouter.post("/api/diaries/submissions", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const claims = requireDiaryParticipant(req);
    const body = z.object({
      categoryId: z.string().trim().min(1).max(80),
      caption: z.string().trim().min(2).max(280),
      hashtags: z.union([z.array(z.string()), z.string()]).optional(),
      mediaUrl: z.string().trim().min(1).max(500),
      mediaType: z.enum(["image", "video"]),
    }).parse(req.body);

    if (!body.mediaUrl.startsWith("/uploads/diaries/")) {
      throw new HttpError(400, "Invalid diary media URL.");
    }
    const hashtags = normalizeHashtags(body.hashtags);
    const todayIst = getIstDate();

    const created = await withTransaction(async (client) => {
      const pRes = await client.query<{ id: string; participant_code: string; status: string }>(
        `SELECT id, participant_code, status
         FROM daily_diary_participants
         WHERE id = $1
         FOR UPDATE`,
        [claims.participantId],
      );
      const participant = pRes.rows[0];
      if (!participant || participant.status !== "active") {
        throw new HttpError(401, "Daily Diaries participant session is invalid.");
      }

      const catRes = await client.query<{ id: string; name: string; color_hex: string }>(
        `SELECT id, name, color_hex FROM daily_diary_categories WHERE id = $1 AND active = true`,
        [body.categoryId],
      );
      const cat = catRes.rows[0];
      if (!cat) {
        throw new HttpError(400, "Select a valid Daily Diaries category.");
      }

      const logRes = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM daily_diary_submission_log
         WHERE participant_id = $1 AND submission_date_ist = $2::date`,
        [participant.id, todayIst],
      );
      if (Number(logRes.rows[0]?.cnt ?? 0) >= 1) {
        throw new HttpError(429, "Daily limit reached (1 / 1). You can post again after 12:00 AM IST.");
      }

      const id = `diary-${randomUUID()}`;
      try {
        await client.query(
          `INSERT INTO daily_diary_submissions
           (id, participant_id, participant_code, category_id, caption, hashtags, media_url, media_type, submission_date_ist, moderation_status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::date, 'approved')`,
          [id, participant.id, participant.participant_code, cat.id, body.caption, hashtags, body.mediaUrl, body.mediaType, todayIst],
        );
        await client.query(
          `INSERT INTO daily_diary_submission_log (participant_id, submission_date_ist, submission_id)
           VALUES ($1, $2::date, $3)`,
          [participant.id, todayIst, id],
        );
      } catch (err: unknown) {
        const pgErr = err as { code?: string };
        if (pgErr?.code === "23505") {
          throw new HttpError(429, "Daily limit reached (1 / 1). You can post again after 12:00 AM IST.");
        }
        throw err;
      }

      return {
        id,
        participantCode: participant.participant_code,
        categoryId: cat.id,
        categoryName: cat.name,
        categoryColor: cat.color_hex,
        caption: body.caption,
        hashtags,
        mediaUrl: body.mediaUrl,
        mediaType: body.mediaType,
        submissionDateIst: todayIst,
        featuredStatus: false,
        likesCount: 0,
        viewsCount: 0,
        liked: false,
        createdAt: new Date().toISOString(),
      };
    });

    res.status(201).json({
      submission: created,
      usedToday: 1,
      remainingToday: 0,
    });
  } catch (error) {
    next(error);
  }
});

/* Public Feed (supports date, category, Participant ID search, sort, pagination; NEVER exposes mobile) */
diariesRouter.get("/api/diaries/feed", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const actor = actorKeyFor(req);
    const dateParam = String(req.query.date ?? "").trim();
    const categoryParam = String(req.query.category ?? "").trim();
    const searchParam = String(req.query.q ?? "").trim();
    const sortParam = String(req.query.sort ?? "latest").trim();
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit ?? 18) || 18));
    const offset = (page - 1) * limit;

    const where: string[] = [`s.moderation_status = 'approved'`];
    const params: unknown[] = [actor];

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      params.push(dateParam);
      where.push(`s.submission_date_ist = $${params.length}::date`);
    }
    if (categoryParam && categoryParam !== "all") {
      params.push(categoryParam);
      where.push(`s.category_id = $${params.length}`);
    }
    if (searchParam) {
      params.push(`%${searchParam}%`);
      where.push(`(s.participant_code ILIKE $${params.length} OR s.caption ILIKE $${params.length})`);
    }

    const orderBy =
      sortParam === "most_liked"
        ? `s.likes_count DESC, s.views_count DESC, s.created_at DESC`
        : sortParam === "most_viewed"
          ? `s.views_count DESC, s.likes_count DESC, s.created_at DESC`
          : `s.created_at DESC`;

    const whereSql = where.join(" AND ");
    const [countRes, rowsRes] = await Promise.all([
      query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM daily_diary_submissions s WHERE ${whereSql}`,
        params.slice(1).length ? params.slice(1) : [],
      ).catch(async () => {
        // Re-run with parameter alignment if needed
        const r = await query<{ total: number }>(
          `SELECT COUNT(*)::int AS total FROM daily_diary_submissions s WHERE ${whereSql.replace(/\$(\d+)/g, (_, n) => `$${Number(n) - 1}`)}`,
          params.slice(1),
        );
        return r;
      }),
      query<{
        id: string;
        participant_code: string;
        category_id: string;
        category_name: string;
        category_color: string;
        caption: string;
        hashtags: string[];
        media_url: string;
        media_type: string;
        submission_date_ist: string;
        featured_status: boolean;
        likes_count: number;
        views_count: number;
        liked: boolean;
        created_at: string;
      }>(
        `SELECT s.id, s.participant_code, s.category_id, c.name AS category_name, c.color_hex AS category_color,
                s.caption, s.hashtags, s.media_url, s.media_type,
                to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
                s.featured_status, s.likes_count, s.views_count,
                EXISTS (SELECT 1 FROM daily_diary_likes l WHERE l.submission_id = s.id AND l.actor_key = $1) AS liked,
                s.created_at
         FROM daily_diary_submissions s
         JOIN daily_diary_categories c ON c.id = s.category_id
         WHERE ${whereSql}
         ORDER BY ${orderBy}
         LIMIT ${limit} OFFSET ${offset}`,
        params,
      ),
    ]);

    const total = countRes.rows[0]?.total ?? 0;
    res.json({
      page,
      limit,
      total,
      hasMore: offset + rowsRes.rows.length < total,
      submissions: rowsRes.rows.map((r) => ({
        id: r.id,
        participantCode: r.participant_code,
        categoryId: r.category_id,
        categoryName: r.category_name,
        categoryColor: r.category_color,
        caption: r.caption,
        hashtags: r.hashtags ?? [],
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        submissionDateIst: r.submission_date_ist,
        featuredStatus: Boolean(r.featured_status),
        likesCount: r.likes_count,
        viewsCount: r.views_count,
        liked: Boolean(r.liked),
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

diariesRouter.get("/api/diaries/today", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const actor = actorKeyFor(req);
    const todayIst = getIstDate();

    const [todayRows, topLikedRows, statsRes] = await Promise.all([
      query<{
        id: string;
        participant_code: string;
        category_id: string;
        category_name: string;
        category_color: string;
        caption: string;
        hashtags: string[];
        media_url: string;
        media_type: string;
        submission_date_ist: string;
        featured_status: boolean;
        likes_count: number;
        views_count: number;
        liked: boolean;
        created_at: string;
      }>(
        `SELECT s.id, s.participant_code, s.category_id, c.name AS category_name, c.color_hex AS category_color,
                s.caption, s.hashtags, s.media_url, s.media_type,
                to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
                s.featured_status, s.likes_count, s.views_count,
                EXISTS (SELECT 1 FROM daily_diary_likes l WHERE l.submission_id = s.id AND l.actor_key = $1) AS liked,
                s.created_at
         FROM daily_diary_submissions s
         JOIN daily_diary_categories c ON c.id = s.category_id
         WHERE s.moderation_status = 'approved' AND s.submission_date_ist = $2::date
         ORDER BY s.created_at DESC
         LIMIT 36`,
        [actor, todayIst],
      ),
      query<{
        id: string;
        participant_code: string;
        category_id: string;
        category_name: string;
        category_color: string;
        caption: string;
        media_url: string;
        media_type: string;
        likes_count: number;
        views_count: number;
      }>(
        `SELECT s.id, s.participant_code, s.category_id, c.name AS category_name, c.color_hex AS category_color,
                s.caption, s.media_url, s.media_type, s.likes_count, s.views_count
         FROM daily_diary_submissions s
         JOIN daily_diary_categories c ON c.id = s.category_id
         WHERE s.moderation_status = 'approved' AND s.submission_date_ist = $1::date
         ORDER BY s.likes_count DESC, s.views_count DESC, s.created_at ASC
         LIMIT 6`,
        [todayIst],
      ),
      query<{
        total_participants: number;
        today_submissions: number;
        total_submissions: number;
        total_likes: number;
        total_views: number;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM daily_diary_participants WHERE status = 'active') AS total_participants,
           (SELECT COUNT(*)::int FROM daily_diary_submissions WHERE moderation_status = 'approved' AND submission_date_ist = $1::date) AS today_submissions,
           (SELECT COUNT(*)::int FROM daily_diary_submissions WHERE moderation_status = 'approved') AS total_submissions,
           (SELECT COALESCE(SUM(likes_count), 0)::int FROM daily_diary_submissions WHERE moderation_status = 'approved') AS total_likes,
           (SELECT COALESCE(SUM(views_count), 0)::int FROM daily_diary_submissions WHERE moderation_status = 'approved') AS total_views`,
        [todayIst],
      ),
    ]);

    const sRow = statsRes.rows[0];
    res.json({
      todayIst,
      stats: {
        totalParticipants: sRow?.total_participants ?? 0,
        todaySubmissions: sRow?.today_submissions ?? 0,
        totalSubmissions: sRow?.total_submissions ?? 0,
        totalLikes: sRow?.total_likes ?? 0,
        totalViews: sRow?.total_views ?? 0,
      },
      submissions: todayRows.rows.map((r) => ({
        id: r.id,
        participantCode: r.participant_code,
        categoryId: r.category_id,
        categoryName: r.category_name,
        categoryColor: r.category_color,
        caption: r.caption,
        hashtags: r.hashtags ?? [],
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        submissionDateIst: r.submission_date_ist,
        featuredStatus: Boolean(r.featured_status),
        likesCount: r.likes_count,
        viewsCount: r.views_count,
        liked: Boolean(r.liked),
        createdAt: r.created_at,
      })),
      recognitionTop: topLikedRows.rows.map((r, i) => ({
        rank: i + 1,
        id: r.id,
        participantCode: r.participant_code,
        categoryId: r.category_id,
        categoryName: r.category_name,
        categoryColor: r.category_color,
        caption: r.caption,
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        likesCount: r.likes_count,
        viewsCount: r.views_count,
      })),
    });
  } catch (error) {
    next(error);
  }
});

diariesRouter.get("/api/diaries/featured", async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const actor = actorKeyFor(req);
    const todayIst = getIstDate();

    const [featuredRes, pastHighlightsRes, daysRes] = await Promise.all([
      query<{
        id: string;
        participant_code: string;
        category_id: string;
        category_name: string;
        category_color: string;
        caption: string;
        hashtags: string[];
        media_url: string;
        media_type: string;
        submission_date_ist: string;
        likes_count: number;
        views_count: number;
        liked: boolean;
        created_at: string;
      }>(
        `SELECT s.id, s.participant_code, s.category_id, c.name AS category_name, c.color_hex AS category_color,
                s.caption, s.hashtags, s.media_url, s.media_type,
                to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
                s.likes_count, s.views_count,
                EXISTS (SELECT 1 FROM daily_diary_likes l WHERE l.submission_id = s.id AND l.actor_key = $1) AS liked,
                s.created_at
         FROM daily_diary_submissions s
         JOIN daily_diary_categories c ON c.id = s.category_id
         WHERE s.moderation_status = 'approved' AND s.featured_status = true
         ORDER BY COALESCE(s.featured_at, s.created_at) DESC
         LIMIT 12`,
        [actor],
      ),
      query<{
        id: string;
        participant_code: string;
        category_id: string;
        category_name: string;
        category_color: string;
        caption: string;
        media_url: string;
        media_type: string;
        submission_date_ist: string;
        likes_count: number;
        views_count: number;
      }>(
        `SELECT s.id, s.participant_code, s.category_id, c.name AS category_name, c.color_hex AS category_color,
                s.caption, s.media_url, s.media_type,
                to_char(s.submission_date_ist, 'YYYY-MM-DD') AS submission_date_ist,
                s.likes_count, s.views_count
         FROM daily_diary_submissions s
         JOIN daily_diary_categories c ON c.id = s.category_id
         WHERE s.moderation_status = 'approved' AND s.submission_date_ist < $1::date
         ORDER BY s.featured_status DESC, s.likes_count DESC, s.views_count DESC
         LIMIT 12`,
        [todayIst],
      ),
      query<{ date: string; count: number }>(
        `SELECT to_char(submission_date_ist, 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
         FROM daily_diary_submissions
         WHERE moderation_status = 'approved'
         GROUP BY submission_date_ist
         ORDER BY submission_date_ist DESC
         LIMIT 30`,
      ),
    ]);

    res.json({
      featured: featuredRes.rows.map((r) => ({
        id: r.id,
        participantCode: r.participant_code,
        categoryId: r.category_id,
        categoryName: r.category_name,
        categoryColor: r.category_color,
        caption: r.caption,
        hashtags: r.hashtags ?? [],
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        submissionDateIst: r.submission_date_ist,
        featuredStatus: true,
        likesCount: r.likes_count,
        viewsCount: r.views_count,
        liked: Boolean(r.liked),
        createdAt: r.created_at,
      })),
      pastHighlights: pastHighlightsRes.rows.map((r) => ({
        id: r.id,
        participantCode: r.participant_code,
        categoryId: r.category_id,
        categoryName: r.category_name,
        categoryColor: r.category_color,
        caption: r.caption,
        mediaUrl: r.media_url,
        mediaType: r.media_type === "video" ? "video" : "image",
        submissionDateIst: r.submission_date_ist,
        likesCount: r.likes_count,
        viewsCount: r.views_count,
      })),
      availableDates: daysRes.rows,
    });
  } catch (error) {
    next(error);
  }
});

diariesRouter.post("/api/diaries/:id/like", diaryEngagementLimiter, async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const submissionId = req.params.id;
    assertValidDiaryId(submissionId);
    const actor = actorKeyFor(req);

    const check = await query<{ id: string }>(
      `SELECT id FROM daily_diary_submissions WHERE id = $1 AND moderation_status = 'approved'`,
      [submissionId],
    );
    if (check.rowCount === 0) throw new HttpError(404, "Diary story not found.");

    const existing = await query(
      `SELECT 1 FROM daily_diary_likes WHERE submission_id = $1 AND actor_key = $2`,
      [submissionId, actor],
    );
    let liked: boolean;
    if ((existing.rowCount ?? 0) > 0) {
      await query(`DELETE FROM daily_diary_likes WHERE submission_id = $1 AND actor_key = $2`, [submissionId, actor]);
      liked = false;
    } else {
      await query(
        `INSERT INTO daily_diary_likes (submission_id, actor_key) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [submissionId, actor],
      );
      liked = true;
    }
    const cntRes = await query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM daily_diary_likes WHERE submission_id = $1`,
      [submissionId],
    );
    const likesCount = cntRes.rows[0]?.cnt ?? 0;
    await query(`UPDATE daily_diary_submissions SET likes_count = $1 WHERE id = $2`, [likesCount, submissionId]);
    res.json({ ok: true, liked, likesCount });
  } catch (error) {
    next(error);
  }
});

diariesRouter.post("/api/diaries/:id/view", diaryEngagementLimiter, async (req, res, next) => {
  try {
    await ensureDiariesTables();
    const submissionId = req.params.id;
    assertValidDiaryId(submissionId);
    const viewer = actorKeyFor(req);

    const check = await query<{ id: string }>(
      `SELECT id FROM daily_diary_submissions WHERE id = $1 AND moderation_status = 'approved'`,
      [submissionId],
    );
    if (check.rowCount === 0) throw new HttpError(404, "Diary story not found.");

    await query(
      `INSERT INTO daily_diary_views (submission_id, viewer_key) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [submissionId, viewer],
    );
    const cntRes = await query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM daily_diary_views WHERE submission_id = $1`,
      [submissionId],
    );
    const viewsCount = cntRes.rows[0]?.cnt ?? 0;
    await query(
      `UPDATE daily_diary_submissions SET views_count = $1, raw_views_count = raw_views_count + 1 WHERE id = $2`,
      [viewsCount, submissionId],
    );
    res.json({ ok: true, viewsCount });
  } catch (error) {
    next(error);
  }
});
