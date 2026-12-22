import { hashPassword } from "../src/auth/credentials.js";
import { env } from "../src/config/env.js";
import { pool } from "../src/db/pool.js";

async function createAdmin(): Promise<void> {
  const email = env.ADMIN_INITIAL_EMAIL.trim().toLowerCase();
  const password = env.ADMIN_INITIAL_PASSWORD;
  const fullName = env.ADMIN_INITIAL_NAME.trim();
  if (!email || password.length < 12) {
    throw new Error("Set ADMIN_INITIAL_EMAIL and an ADMIN_INITIAL_PASSWORD of at least 12 characters in server/.env.");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; email: string }>(
      "SELECT id, email FROM app_users WHERE lower(email) = lower($1) FOR UPDATE",
      [email],
    );
    let user = rows[0];
    if (user) {
      await client.query(
        "UPDATE app_users SET password_hash = $1, email_confirmed_at = COALESCE(email_confirmed_at, now()) WHERE id = $2",
        [hashPassword(password), user.id],
      );
      await client.query(
        "UPDATE profiles SET role = 'admin', status = 'active', email = $1, full_name = $2 WHERE id = $3",
        [email, fullName, user.id],
      );
    } else {
      const { rows: inserted } = await client.query<{ id: string; email: string }>(
        `INSERT INTO app_users (email, password_hash, email_confirmed_at)
         VALUES ($1, $2, now()) RETURNING id, email`,
        [email, hashPassword(password)],
      );
      user = inserted[0];
      await client.query(
        `INSERT INTO profiles (id, email, full_name, role, status)
         VALUES ($1, $2, $3, 'admin', 'active')`,
        [user.id, user.email, fullName],
      );
    }
    await client.query("COMMIT");
    console.log(`Administrator ${email} is ready. Sign in once to configure TOTP.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

createAdmin()
  .catch((error: unknown) => {
    console.error("Unable to create administrator:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
