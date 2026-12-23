import pg from "pg";
import { env } from "../config/env.js";

const { Pool, types } = pg;

// Keep DATE columns as "YYYY-MM-DD" strings. The default Date object breaks offer
// updates and can shift the day when the server is not on UTC.
types.setTypeParser(types.builtins.DATE, (value) => value);

export const pool = new Pool({
  connectionString: env.DATABASE_URL || undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

export async function query<T extends import("pg").QueryResultRow = import("pg").QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<import("pg").QueryResult<T>> {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return pool.query<T>(text, values);
}
