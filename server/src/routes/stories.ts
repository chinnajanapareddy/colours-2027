import { randomUUID } from "node:crypto";
import { appendFile, mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import express, { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const storiesRouter = Router();

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB chunks stay well under Nginx 6 MB limit

let storiesTableEnsured = false;
async function ensureStoriesTable(): Promise<void> {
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
      views int NOT NULL DEFAULT 0,
      loves int NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  await query(`ALTER TABLE stories ADD COLUMN IF NOT EXISTS user_id uuid`);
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
    CREATE TABLE IF NOT EXISTS photo_contest_config (
      id text PRIMARY KEY DEFAULT 'default',
      title text NOT NULL DEFAULT 'Daily Photo Contest',
      prize_1 text NOT NULL DEFAULT 'Admin configured',
      prize_2 text NOT NULL DEFAULT 'Admin configured',
      prize_3 text NOT NULL DEFAULT 'Admin configured',
      rules text NOT NULL DEFAULT 'One contest per calendar day (12:00 AM – 11:59 PM IST). One like per verified user per photo. All entries undergo suspicious-activity review before winners are finalized.',
      active boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);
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
      prize text NOT NULL DEFAULT 'Admin configured',
      verified_by uuid,
      verified_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (contest_date, rank)
    )
  `);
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

function hasValidImageSignature(header: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg" || contentType === "image/jpg") {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (contentType === "image/png") {
    return header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/webp") {
    return (
      header.length >= 12 &&
      header.toString("ascii", 0, 4) === "RIFF" &&
      header.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

const InitUploadSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp"]),
});

storiesRouter.post("/api/stories/upload/init", requireAuth, async (req, res, next) => {
  try {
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
    await stat(metaPath).catch(() => {
      throw new HttpError(404, "Upload session not found.");
    });
    if (env.STORY_MAX_UPLOAD_MB) {
      const received = (await stat(partPath)).size + req.body.length;
      if (received > env.STORY_MAX_UPLOAD_MB * 1024 * 1024) {
        await rm(partPath, { force: true });
        await rm(metaPath, { force: true });
        throw new HttpError(413, `Photo must be ${env.STORY_MAX_UPLOAD_MB} MB or smaller.`);
      }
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
    const ext = ALLOWED_TYPES[meta.contentType];
    if (!ext) {
      throw new HttpError(400, "Unsupported image type. Use JPG, JPEG, PNG, or WEBP.");
    }

    const handle = await open(partPath, "r");
    const header = Buffer.alloc(12);
    try {
      await handle.read(header, 0, 12, 0);
    } finally {
      await handle.close();
    }

    if (!hasValidImageSignature(header, meta.contentType)) {
      await rm(partPath, { force: true });
      await rm(metaPath, { force: true });
      throw new HttpError(400, "Uploaded file does not match a valid JPG, PNG, or WEBP image.");
    }

    const safeName = meta.fileName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "photo";
    const finalFileName = `${randomUUID()}-${safeName}.${ext}`;
    const storiesDir = getStoriesDir();
    await mkdir(storiesDir, { recursive: true });
    await rename(partPath, path.join(storiesDir, finalFileName));
    await rm(metaPath, { force: true });

    res.status(201).json({ url: `/uploads/stories/${encodeURIComponent(finalFileName)}` });
  } catch (error) {
    next(error);
  }
});

const CreateStorySchema = z.object({
  name: z.string().trim().max(30).default("Guest"),
  text: z.string().trim().max(180).default(""),
  strand: z.string().trim().max(24).default("food"),
  place: z.string().trim().max(40).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  alt: z.string().trim().max(200).optional(),
});

storiesRouter.get("/api/stories", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const result = await query<{
      id: string;
      user_id: string | null;
      name: string;
      text: string;
      strand: string;
      place: string | null;
      image_url: string | null;
      alt: string | null;
      views: number;
      loves: number;
      loved: boolean;
      created_at: string;
    }>(
      `SELECT s.id, s.user_id, s.name, s.text, s.strand, s.place, s.image_url, s.alt,
              s.views, s.loves, s.created_at,
              EXISTS (
                SELECT 1 FROM story_likes sl
                WHERE sl.story_id = s.id AND sl.user_id = $1
              ) AS loved
       FROM stories s
       WHERE s.created_at > now() - interval '24 hours'
       ORDER BY s.created_at DESC
       LIMIT 100`,
      [req.user!.id],
    );
    res.json({
      stories: result.rows.map((row) => ({
        id: row.id,
        userId: row.user_id ?? undefined,
        mine: row.user_id === req.user!.id || req.user!.otpAuthenticated,
        name: row.name,
        text: row.text,
        strand: row.strand,
        place: row.place ?? undefined,
        src: row.image_url ?? undefined,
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
    const body = CreateStorySchema.parse(req.body);
    if (!body.text && !body.imageUrl) {
      throw new HttpError(400, "Write a line or add a photo before posting.");
    }
    if (body.imageUrl && !body.imageUrl.startsWith("/uploads/stories/")) {
      throw new HttpError(400, "Invalid story photo URL.");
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
      alt: string | null;
      views: number;
      loves: number;
      created_at: string;
    }>(
      `INSERT INTO stories (id, user_id, name, text, strand, place, image_url, alt)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, user_id, name, text, strand, place, image_url, alt, views, loves, created_at`,
      [
        id,
        req.user!.id,
        body.name || req.user!.fullName || "Guest",
        body.text,
        body.strand,
        body.place ?? null,
        body.imageUrl ?? null,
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

storiesRouter.post("/api/stories/:id/view", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    await query("UPDATE stories SET views = views + 1 WHERE id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

storiesRouter.get("/api/stories/contest", requireAuth, async (_req, res, next) => {
  try {
    await ensureStoriesTable();
    const contestDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const [cfgRes, leadingRes, winnersRes] = await Promise.all([
      query<{
        title: string;
        prize_1: string;
        prize_2: string;
        prize_3: string;
        rules: string;
        active: boolean;
      }>("SELECT title, prize_1, prize_2, prize_3, rules, active FROM photo_contest_config WHERE id = 'default'"),
      query<{
        id: string;
        name: string;
        text: string;
        strand: string;
        image_url: string | null;
        views: number;
        loves: number;
        created_at: string;
      }>(
        `SELECT id, name, text, strand, image_url, views, loves, created_at
         FROM stories
         WHERE image_url IS NOT NULL
           AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date
         ORDER BY loves DESC, views DESC, created_at ASC
         LIMIT 10`,
        [contestDate],
      ),
      query<{
        contest_date: string;
        rank: number;
        story_id: string | null;
        author_name: string;
        image_url: string | null;
        caption: string;
        loves: number;
        prize: string;
        verified_at: string;
      }>(
        `SELECT to_char(contest_date, 'YYYY-MM-DD') AS contest_date,
                rank, story_id, author_name, image_url, caption, loves, prize, verified_at
         FROM photo_contest_winners
         ORDER BY contest_date DESC, rank ASC
         LIMIT 60`,
      ),
    ]);

    const cfg = cfgRes.rows[0];
    const todaysWinners = winnersRes.rows.filter((w) => w.contest_date === contestDate);
    const pastWinners = winnersRes.rows.filter((w) => w.contest_date !== contestDate);

    res.json({
      contestDate,
      windowLabel: "12:00 AM – 11:59 PM IST",
      config: {
        title: cfg?.title ?? "Daily Photo Contest",
        prize1: cfg?.prize_1 ?? "Admin configured",
        prize2: cfg?.prize_2 ?? "Admin configured",
        prize3: cfg?.prize_3 ?? "Admin configured",
        rules:
          cfg?.rules ??
          "One contest per calendar day (12:00 AM – 11:59 PM IST). One like per verified user per photo. All entries undergo suspicious-activity review before winners are finalized.",
        active: cfg?.active ?? true,
      },
      leadingNow: leadingRes.rows.map((r, idx) => ({
        rank: idx + 1,
        id: r.id,
        name: r.name,
        text: r.text,
        strand: r.strand,
        src: r.image_url,
        views: r.views,
        loves: r.loves,
        at: new Date(r.created_at).getTime(),
      })),
      todaysWinners,
      pastWinners,
    });
  } catch (error) {
    next(error);
  }
});

storiesRouter.post("/api/stories/:id/love", requireAuth, async (req, res, next) => {
  try {
    await ensureStoriesTable();
    const storyId = req.params.id;
    const userId = req.user!.id;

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

    const updated = await query<{ loves: number }>(
      `UPDATE stories
       SET loves = (SELECT count(*)::int FROM story_likes WHERE story_id = $1)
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
