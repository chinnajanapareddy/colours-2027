import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../src/config/env.js";
import { pool } from "../src/db/pool.js";

const imageColumns = [
  ["profiles", "avatar_url"],
  ["categories", "image"],
  ["stalls", "image"],
  ["stalls", "logo_url"],
  ["stalls", "banner_url"],
  ["menu_items", "image"],
  ["offers", "image"],
] as const;

const extensions: Record<string, { extension: string; signature: (contents: Buffer) => boolean }> = {
  "image/jpeg": {
    extension: "jpg",
    signature: (contents) => contents.length >= 3 && contents[0] === 0xff && contents[1] === 0xd8 && contents[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    signature: (contents) => contents.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  "image/webp": {
    extension: "webp",
    signature: (contents) => contents.toString("ascii", 0, 4) === "RIFF" && contents.toString("ascii", 8, 12) === "WEBP",
  },
};

function isSupabasePublicObject(value: string, sourceOrigin: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.origin === sourceOrigin &&
      url.pathname.includes("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

async function migrate(): Promise<void> {
  if (!env.DATABASE_URL) throw new Error("Set DATABASE_URL to the local PostgreSQL connection string.");
  let sourceOrigin: string;
  try {
    sourceOrigin = new URL(env.SOURCE_SUPABASE_URL).origin;
  } catch {
    throw new Error("Set SOURCE_SUPABASE_URL to the old Supabase project URL.");
  }
  const mediaRoot = path.resolve(env.MEDIA_DIR, "legacy");
  await mkdir(mediaRoot, { recursive: true });
  let migrated = 0;

  try {
    for (const [table, column] of imageColumns) {
      const { rows } = await pool.query<{ id: string; value: string }>(
        `SELECT id, "${column}" AS value FROM "${table}" WHERE "${column}" LIKE '%/storage/v1/object/public/%'`,
      );
      for (const row of rows) {
        if (!isSupabasePublicObject(row.value, sourceOrigin)) {
          throw new Error(`Refusing unexpected storage URL in ${table}.${column} for record ${row.id}.`);
        }
        const response = await fetch(row.value, { redirect: "error" });
        if (!response.ok) {
          throw new Error(`Could not download ${table}.${column} for record ${row.id}: HTTP ${response.status}.`);
        }
        const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
        const imageType = extensions[contentType];
        if (!imageType) throw new Error(`Unsupported image type ${contentType || "(missing)"} in ${table}.${column}.`);
        const reader = response.body?.getReader();
        if (!reader) throw new Error(`Image response body was empty in ${table}.${column} for record ${row.id}.`);
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.length;
          if (totalBytes > 20 * 1024 * 1024) {
            await reader.cancel();
            throw new Error(`Image exceeds the 20 MB import limit in ${table}.${column} for record ${row.id}.`);
          }
          chunks.push(value);
        }
        const contents = Buffer.concat(chunks, totalBytes);
        if (contents.length === 0 || !imageType.signature(contents)) {
          throw new Error(`Invalid or oversized image in ${table}.${column} for record ${row.id}.`);
        }

        const fileName = `${randomUUID()}.${imageType.extension}`;
        await writeFile(path.join(mediaRoot, fileName), contents, { flag: "wx" });
        const apiBase = (env.PUBLIC_API_URL || "http://localhost:4000").replace(/\/+$/, "");
        const localUrl = `${apiBase}/uploads/legacy/${fileName}`;
        await pool.query(`UPDATE "${table}" SET "${column}" = $1 WHERE id = $2`, [localUrl, row.id]);
        migrated += 1;
        console.log(`Migrated ${table}.${column} record ${row.id}.`);
      }
    }
    console.log(`Migrated ${migrated} Supabase Storage image(s) to ${mediaRoot}.`);
  } finally {
    await pool.end();
  }
}

migrate().catch((error: unknown) => {
  console.error("Supabase media migration failed:", error);
  process.exitCode = 1;
});
