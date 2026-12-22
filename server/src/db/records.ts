import { query } from "./pool.js";

function quoteIdentifier(identifier: string): string {
  if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
    throw new Error(`Invalid SQL identifier: ${identifier}`);
  }
  return `"${identifier}"`;
}

export async function insertRow<T extends import("pg").QueryResultRow>(
  table: string,
  values: Record<string, unknown>,
): Promise<T> {
  const entries = Object.entries(values);
  if (entries.length === 0) throw new Error("Cannot insert an empty row.");
  const columns = entries.map(([column]) => quoteIdentifier(column)).join(", ");
  const placeholders = entries.map((_, index) => `$${index + 1}`).join(", ");
  const result = await query<T>(
    `INSERT INTO ${quoteIdentifier(table)} (${columns}) VALUES (${placeholders}) RETURNING *`,
    entries.map(([, value]) => value),
  );
  return result.rows[0];
}

export async function updateRow<T extends import("pg").QueryResultRow>(
  table: string,
  idColumn: string,
  id: string,
  values: Record<string, unknown>,
): Promise<T | null> {
  const entries = Object.entries(values);
  if (entries.length === 0) throw new Error("Cannot update a row without fields.");
  const assignments = entries.map(([column], index) => `${quoteIdentifier(column)} = $${index + 1}`).join(", ");
  const result = await query<T>(
    `UPDATE ${quoteIdentifier(table)} SET ${assignments} WHERE ${quoteIdentifier(idColumn)} = $${entries.length + 1} RETURNING *`,
    [...entries.map(([, value]) => value), id],
  );
  return result.rows[0] ?? null;
}

export function updateEntries(values: Record<string, unknown>, fields: Record<string, string>): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const [input, column] of Object.entries(fields)) {
    if (values[input] !== undefined) patch[column] = values[input];
  }
  return patch;
}
