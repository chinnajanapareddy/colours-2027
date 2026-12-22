import { pool, query } from "../db/pool.js";
import { accessTokenExpiresIn, createAccessToken, createRefreshToken, hashRefreshToken, refreshExpiry } from "./tokens.js";

export interface AuthProfile {
  id: string;
  email: string;
  full_name: string;
  role: "user" | "manager" | "admin";
  status: "active" | "suspended";
  mobile: string | null;
  avatar_url?: string | null;
}

export interface IssuedSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: "bearer";
}

export async function createSession(userId: string, adminTotpVerified: boolean): Promise<IssuedSession> {
  const refreshToken = createRefreshToken();
  await query(
    `INSERT INTO refresh_sessions (user_id, token_hash, admin_totp_verified, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [userId, hashRefreshToken(refreshToken), adminTotpVerified, refreshExpiry()],
  );
  return {
    access_token: createAccessToken(userId, adminTotpVerified),
    refresh_token: refreshToken,
    expires_in: accessTokenExpiresIn,
    token_type: "bearer",
  };
}

export async function rotateSession(refreshToken: string): Promise<{ session: IssuedSession; profile: AuthProfile } | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<AuthProfile & { admin_totp_verified: boolean }>(
      `SELECT p.id, p.email, p.full_name, p.role, p.status, p.mobile, rs.admin_totp_verified
       FROM refresh_sessions rs
       JOIN app_users u ON u.id = rs.user_id
       JOIN profiles p ON p.id = u.id
       WHERE rs.token_hash = $1 AND rs.revoked_at IS NULL AND rs.expires_at > now()
         AND (p.role <> 'admin' OR (u.totp_enabled AND rs.admin_totp_verified))
       FOR UPDATE OF rs`,
      [hashRefreshToken(refreshToken)],
    );
    const profile = result.rows[0];
    if (!profile || profile.status !== "active") {
      await client.query("ROLLBACK");
      return null;
    }

    await client.query("UPDATE refresh_sessions SET revoked_at = now() WHERE token_hash = $1", [
      hashRefreshToken(refreshToken),
    ]);
    const nextRefreshToken = createRefreshToken();
    await client.query(
      `INSERT INTO refresh_sessions (user_id, token_hash, admin_totp_verified, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [profile.id, hashRefreshToken(nextRefreshToken), profile.admin_totp_verified, refreshExpiry()],
    );
    await client.query("COMMIT");

    return {
      session: {
        access_token: createAccessToken(profile.id, profile.admin_totp_verified),
        refresh_token: nextRefreshToken,
        expires_in: accessTokenExpiresIn,
        token_type: "bearer",
      },
      profile: {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        role: profile.role,
        status: profile.status,
        mobile: profile.mobile,
      },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function revokeSession(refreshToken: string, userId?: string): Promise<void> {
  await query(
    `UPDATE refresh_sessions SET revoked_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR user_id = $2)`,
    [hashRefreshToken(refreshToken), userId ?? null],
  );
}
