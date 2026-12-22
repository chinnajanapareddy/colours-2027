import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { env } from "../src/config/env.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tables = [
  "profiles",
  "festival_config",
  "events",
  "categories",
  "ground_map",
  "stalls",
  "map_slots",
  "facilities",
  "menu_items",
  "offers",
  "vendor_applications",
  "stall_managers",
  "festival_announcements",
  "user_preferences",
  "user_favourites",
  "saved_itineraries",
  "ai_conversations",
  "ai_messages",
  "ai_provider_usage",
];

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

async function migrate(): Promise<void> {
  const sourceUrl = env.SOURCE_SUPABASE_DATABASE_URL;
  if (!sourceUrl) throw new Error("Set SOURCE_SUPABASE_DATABASE_URL to the old Supabase PostgreSQL connection string.");
  if (!env.DATABASE_URL) throw new Error("Set DATABASE_URL to the new local PostgreSQL connection string.");

  const source = new Pool({ connectionString: sourceUrl, max: 2, connectionTimeoutMillis: 10_000 });
  const target = new Pool({ connectionString: env.DATABASE_URL, max: 2, connectionTimeoutMillis: 10_000 });
  try {
    const schema = await fs.readFile(path.resolve(__dirname, "../database/schema.sql"), "utf8");
    await target.query(schema);

    const { rows: authUsers } = await source.query<{
      id: string;
      email: string | null;
      encrypted_password: string;
      email_confirmed_at: Date | null;
      phone: string | null;
      phone_confirmed_at: Date | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, email, encrypted_password, email_confirmed_at, phone, phone_confirmed_at, created_at, updated_at
       FROM auth.users`,
    );
    await target.query("BEGIN");
    try {
      for (const user of authUsers) {
        const safeEmail = user.email?.trim().toLowerCase() || `${user.id}@migrated.invalid`;
        await target.query(
          `INSERT INTO app_users
            (id, email, password_hash, email_confirmed_at, phone, phone_confirmed_at, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [
            user.id,
            safeEmail,
            user.encrypted_password || "",
            user.email_confirmed_at,
            user.phone,
            user.phone_confirmed_at,
            user.created_at,
            user.updated_at,
          ],
        );
      }
      await target.query("COMMIT");
    } catch (error) {
      await target.query("ROLLBACK");
      throw error;
    }

    for (const table of tables) {
      const { rows: exists } = await source.query<{ exists: boolean }>(
        "SELECT to_regclass($1) IS NOT NULL AS exists",
        [`public.${table}`],
      );
      if (!exists[0]?.exists) {
        if (table === "profiles" || table === "stalls") throw new Error(`Required source table public.${table} was not found.`);
        console.log(`Skipping absent optional source table: ${table}`);
        continue;
      }

      const [{ rows: sourceColumns }, { rows: targetColumns }, { rows }] = await Promise.all([
        source.query<{ column_name: string }>(
          "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
          [table],
        ),
        target.query<{ column_name: string }>(
          "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
          [table],
        ),
        source.query(`SELECT * FROM public.${quoteIdentifier(table)}`),
      ]);
      const targetNames = new Set(targetColumns.map((column) => column.column_name));
      const columns = sourceColumns.map((column) => column.column_name).filter((name) => targetNames.has(name));
      if (columns.length === 0) continue;

      const client = await target.connect();
      try {
        await client.query("BEGIN");
        for (const sourceRow of rows) {
          const record = { ...sourceRow } as Record<string, unknown>;
          if (table === "profiles") {
            if (!["user", "manager", "admin"].includes(String(record.role))) record.role = "user";
            if (!["active", "suspended"].includes(String(record.status))) record.status = "active";
            record.full_name ??= "";
            record.email ??= `${record.id}@migrated.invalid`;
          }
          const values = columns.map((column) => record[column]);
          const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
          await client.query(
            `INSERT INTO ${quoteIdentifier(table)} (${columns.map(quoteIdentifier).join(", ")})
             VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
            values,
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      console.log(`Copied ${rows.length} row(s) from public.${table}.`);
    }
    console.log(`Imported ${authUsers.length} Supabase account(s). Existing sessions are not portable and users must sign in again.`);
  } finally {
    await Promise.all([source.end(), target.end()]);
  }
}

migrate().catch((error: unknown) => {
  console.error("Supabase data import failed:", error);
  process.exitCode = 1;
});
