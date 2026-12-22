import { Router } from "express";
import type { PoolClient } from "pg";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { hashPassword, verifyPassword } from "../auth/credentials.js";
import { createSession, rotateSession, revokeSession } from "../auth/sessions.js";
import { pool, query } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const authRouter = Router();

const RegisterSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(200),
  fullName: z.string().min(2).max(120),
  mobile: z.string().max(20).optional(),
});

const LoginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200),
});

const UpdateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  mobile: z.string().max(20).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
});

const RefreshSchema = z.object({ refreshToken: z.string().min(1).max(256) });
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

authRouter.post("/api/auth/register", registrationLimiter, async (req, res, next) => {
  let client: PoolClient | undefined;
  let transactionOpen = false;
  try {
    const body = RegisterSchema.parse(req.body);
    client = await pool.connect();
    await client.query("BEGIN");
    transactionOpen = true;
    const user = await client.query<{ id: string; email: string }>(
      `INSERT INTO app_users (email, password_hash, phone)
       VALUES (lower($1), $2, $3) RETURNING id, email`,
      [body.email, hashPassword(body.password), body.mobile ?? null],
    );
    const newUser = user.rows[0];
    const profile = await client.query(
      `INSERT INTO profiles (id, email, full_name, mobile, role, status)
       VALUES ($1, $2, $3, $4, 'user', 'active') RETURNING *`,
      [newUser.id, newUser.email, body.fullName, body.mobile ?? null],
    );
    await client.query("COMMIT");
    transactionOpen = false;

    res.status(201).json({
      user: { id: newUser.id, email: newUser.email },
      profile: profile.rows[0],
      session: await createSession(newUser.id, false),
      requiresEmailConfirmation: false,
    });
  } catch (error) {
    if (client && transactionOpen) await client.query("ROLLBACK");
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      next(new HttpError(409, "An account with this email already exists."));
      return;
    }
    next(error);
  } finally {
    client?.release();
  }
});

authRouter.post("/api/auth/login", loginLimiter, async (req, res, next) => {
  try {
    const body = LoginSchema.parse(req.body);
    const result = await query<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: "user" | "manager" | "admin";
      status: "active" | "suspended";
      mobile: string | null;
    }>(
      `SELECT u.id, u.email, u.password_hash, p.full_name, p.role, p.status, p.mobile
       FROM app_users u JOIN profiles p ON p.id = u.id
       WHERE lower(u.email) = lower($1)`,
      [body.email],
    );
    const account = result.rows[0];
    if (!account || !verifyPassword(body.password, account.password_hash)) {
      res.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    if (account.status !== "active") {
      res.status(403).json({ error: "Account is suspended. Contact an administrator." });
      return;
    }
    res.json({
      user: { id: account.id, email: account.email },
      profile: account,
      session: await createSession(account.id, false),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/api/auth/refresh", async (req, res, next) => {
  try {
    const body = RefreshSchema.parse(req.body);
    const refreshed = await rotateSession(body.refreshToken);
    if (!refreshed) {
      res.status(401).json({ error: "Session expired. Please sign in again." });
      return;
    }
    res.json({ session: refreshed.session, profile: refreshed.profile });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/api/auth/logout", requireAuth, async (req, res, next) => {
  try {
    const body = RefreshSchema.safeParse(req.body);
    if (body.success) await revokeSession(body.data.refreshToken, req.user!.id);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      "SELECT * FROM profiles WHERE id = $1",
      [req.user!.id],
    );
    if (!result.rows[0]) throw new HttpError(404, "Profile not found.");
    res.json({ user: req.user, profile: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

authRouter.patch("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    const body = UpdateProfileSchema.parse(req.body);
    const values: Record<string, unknown> = {};
    if (body.fullName !== undefined) values.full_name = body.fullName;
    if (body.mobile !== undefined) values.mobile = body.mobile;
    if (body.avatarUrl !== undefined) values.avatar_url = body.avatarUrl;
    if (Object.keys(values).length === 0) throw new HttpError(400, "Provide at least one profile field to update.");

    const entries = Object.entries(values);
    const assignments = entries.map(([column], index) => `"${column}" = $${index + 1}`).join(", ");
    const result = await query(
      `UPDATE profiles SET ${assignments} WHERE id = $${entries.length + 1} RETURNING *`,
      [...entries.map(([, value]) => value), req.user!.id],
    );
    if (!result.rows[0]) throw new HttpError(404, "Profile not found.");
    res.json({ profile: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

authRouter.patch("/api/auth/password", requireAuth, async (req, res, next) => {
  try {
    const body = z.object({
      currentPassword: z.string().min(1).max(200),
      newPassword: z.string().min(8).max(200),
    }).parse(req.body);
    const account = await query<{ password_hash: string }>(
      "SELECT password_hash FROM app_users WHERE id = $1",
      [req.user!.id],
    );
    if (!account.rows[0] || !verifyPassword(body.currentPassword, account.rows[0].password_hash)) {
      throw new HttpError(401, "Current password is incorrect.");
    }
    await query("UPDATE app_users SET password_hash = $1, updated_at = now() WHERE id = $2", [
      hashPassword(body.newPassword),
      req.user!.id,
    ]);
    await query("UPDATE refresh_sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [
      req.user!.id,
    ]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
