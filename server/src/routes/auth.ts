import crypto from "node:crypto";
import { Router } from "express";
import type { PoolClient } from "pg";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  hashBcryptPassword,
  hashPassword,
  normalizeIndianMobile,
  verifyPassword,
} from "../auth/credentials.js";
import { ensureFirebaseSchema, verifyFirebaseGoogleToken } from "../auth/firebase.js";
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

const GoogleLoginSchema = z.object({
  idToken: z.string().min(20).max(8192),
  portal: z.enum(["public", "manager"]).default("public"),
});

const MobileRegisterSchema = z.object({
  mobile: z.string().min(10).max(20),
  password: z.string().min(8).max(200),
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).optional(),
});

const MobileLoginSchema = z.object({
  mobile: z.string().min(10).max(20),
  password: z.string().min(1).max(200),
});

const ForgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254),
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
  windowMs: 5 * 60 * 1000,
  limit: 25,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many failed login attempts. Please wait a few minutes and try again." },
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
    const { password_hash: _passwordHash, ...profile } = account;
    res.json({
      user: { id: account.id, email: account.email },
      profile,
      session: await createSession(account.id, false),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/api/auth/mobile/register", registrationLimiter, async (req, res, next) => {
  let client: PoolClient | undefined;
  let transactionOpen = false;
  try {
    const body = MobileRegisterSchema.parse(req.body);
    const normalized = normalizeIndianMobile(body.mobile);
    if (!normalized) {
      res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number (+91)." });
      return;
    }

    const resolvedEmail = body.email?.toLowerCase() ?? `${normalized.digits10}@mobile.colours2027.in`;
    const displayName = body.fullName?.trim() || `Visitor ${normalized.digits10.slice(-4)}`;

    client = await pool.connect();
    await client.query("BEGIN");
    transactionOpen = true;

    const dupMobile = await client.query<{ id: string }>(
      `SELECT u.id
       FROM app_users u
       LEFT JOIN profiles p ON p.id = u.id
       WHERE right(regexp_replace(coalesce(u.phone, ''), '\\D', '', 'g'), 10) = $1
          OR right(regexp_replace(coalesce(p.mobile, ''), '\\D', '', 'g'), 10) = $1
          OR lower(u.email) = lower($2)
       LIMIT 1`,
      [normalized.digits10, `${normalized.digits10}@visitor.colours2027.in`],
    );
    if (dupMobile.rows[0]) {
      await client.query("ROLLBACK");
      transactionOpen = false;
      res.status(409).json({ error: "An account with this mobile number already exists." });
      return;
    }

    const insertedUser = await client.query<{ id: string; email: string }>(
      `INSERT INTO app_users (email, password_hash, phone)
       VALUES (lower($1), $2, $3)
       RETURNING id, email`,
      [resolvedEmail, hashBcryptPassword(body.password), normalized.e164],
    );
    const newUser = insertedUser.rows[0];
    const insertedProfile = await client.query(
      `INSERT INTO profiles (id, email, full_name, mobile, role, status)
       VALUES ($1, $2, $3, $4, 'user', 'active')
       RETURNING id, email, full_name, role, status, mobile, avatar_url`,
      [newUser.id, newUser.email, displayName, normalized.e164],
    );
    await client.query("COMMIT");
    transactionOpen = false;

    res.status(201).json({
      user: { id: newUser.id, email: newUser.email },
      profile: insertedProfile.rows[0],
      session: await createSession(newUser.id, false),
    });
  } catch (error) {
    if (client && transactionOpen) await client.query("ROLLBACK");
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      next(new HttpError(409, "An account with this mobile number or email already exists."));
      return;
    }
    next(error);
  } finally {
    client?.release();
  }
});

authRouter.post("/api/auth/mobile/login", loginLimiter, async (req, res, next) => {
  try {
    const body = MobileLoginSchema.parse(req.body);
    const normalized = normalizeIndianMobile(body.mobile);
    if (!normalized) {
      res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number (+91)." });
      return;
    }

    const result = await query<{
      id: string;
      email: string;
      password_hash: string;
      phone: string | null;
      firebase_uid: string | null;
      full_name: string;
      role: "user" | "manager" | "admin";
      status: "active" | "suspended";
      mobile: string | null;
      avatar_url: string | null;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.phone, u.firebase_uid,
              p.full_name, p.role, p.status, p.mobile, p.avatar_url
       FROM app_users u
       JOIN profiles p ON p.id = u.id
       WHERE right(regexp_replace(coalesce(u.phone, ''), '\\D', '', 'g'), 10) = $1
          OR right(regexp_replace(coalesce(p.mobile, ''), '\\D', '', 'g'), 10) = $1
          OR lower(u.email) = lower($2)
          OR lower(u.email) = lower($3)
       ORDER BY u.created_at ASC
       LIMIT 1`,
      [
        normalized.digits10,
        `${normalized.digits10}@mobile.colours2027.in`,
        `${normalized.digits10}@visitor.colours2027.in`,
      ],
    );
    const account = result.rows[0];
    if (!account) {
      res.status(401).json({ error: "No account found for this mobile number. Please create an account." });
      return;
    }
    if (!verifyPassword(body.password, account.password_hash)) {
      if (account.firebase_uid && !account.phone) {
        res.status(401).json({ error: "This mobile number is linked to a Google account. Please use Continue with Google." });
        return;
      }
      res.status(401).json({ error: "Mobile number or password is incorrect." });
      return;
    }
    if (account.status !== "active") {
      res.status(403).json({ error: "Account is suspended. Contact an administrator." });
      return;
    }

    res.json({
      user: { id: account.id, email: account.email },
      profile: {
        id: account.id,
        email: account.email,
        full_name: account.full_name,
        role: account.role,
        status: account.status,
        mobile: account.mobile,
        avatar_url: account.avatar_url,
      },
      session: await createSession(account.id, false),
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/api/auth/forgot-password", loginLimiter, async (req, res, next) => {
  try {
    const body = ForgotPasswordSchema.parse(req.body);
    await query(
      `SELECT id FROM app_users
       WHERE lower(email) = lower($1)
         AND lower(email) NOT LIKE '%@mobile.colours2027.in'
         AND lower(email) NOT LIKE '%@visitor.colours2027.in'
       LIMIT 1`,
      [body.email],
    );
    res.json({
      ok: true,
      message:
        "If an account is registered with that email, sign in immediately using Continue with Google or contact the COLOURS Help Desk for manual password recovery.",
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/api/auth/google", loginLimiter, async (req, res, next) => {
  let client: PoolClient | undefined;
  let transactionOpen = false;
  try {
    const body = GoogleLoginSchema.parse(req.body);
    const verified = await verifyFirebaseGoogleToken(body.idToken);
    await ensureFirebaseSchema();

    client = await pool.connect();
    await client.query("BEGIN");
    transactionOpen = true;

    const existing = await client.query<{
      id: string;
      email: string;
      firebase_uid: string | null;
      email_confirmed_at: string | null;
      full_name: string;
      role: "user" | "manager" | "admin";
      status: "active" | "suspended";
      mobile: string | null;
      avatar_url: string | null;
    }>(
      `SELECT u.id, u.email, u.firebase_uid, u.email_confirmed_at, p.full_name, p.role, p.status, p.mobile, p.avatar_url
       FROM app_users u
       JOIN profiles p ON p.id = u.id
       WHERE u.firebase_uid = $1 OR lower(u.email) = lower($2)
       ORDER BY CASE WHEN u.firebase_uid = $1 THEN 0 ELSE 1 END
       LIMIT 1
       FOR UPDATE OF u, p`,
      [verified.uid, verified.email],
    );

    let profile = existing.rows[0];

    if (profile) {
      if (profile.status !== "active") {
        await client.query("ROLLBACK");
        transactionOpen = false;
        res.status(403).json({ error: "Account is suspended. Contact an administrator." });
        return;
      }

      if (body.portal === "manager" && profile.role !== "manager") {
        await client.query("ROLLBACK");
        transactionOpen = false;
        res.status(403).json({ error: "Access denied: this portal is exclusively for assigned Stall Managers." });
        return;
      }

      if (profile.firebase_uid && profile.firebase_uid !== verified.uid) {
        await client.query("ROLLBACK");
        transactionOpen = false;
        res.status(409).json({ error: "This account is already linked to a different Google identity." });
        return;
      }

      if (!profile.firebase_uid) {
        if (profile.role === "user" && !profile.email_confirmed_at) {
          // Clear any unverified pre-registration password and revoke its sessions before linking Google.
          const rotatedSecret = crypto.randomBytes(32).toString("hex");
          await client.query(
            `UPDATE app_users
             SET firebase_uid = $1, email_confirmed_at = now(), password_hash = $2
             WHERE id = $3`,
            [verified.uid, hashPassword(rotatedSecret), profile.id],
          );
          await client.query(
            `UPDATE refresh_sessions
             SET revoked_at = now()
             WHERE user_id = $1 AND revoked_at IS NULL`,
            [profile.id],
          );
        } else {
          await client.query(
            `UPDATE app_users
             SET firebase_uid = $1, email_confirmed_at = COALESCE(email_confirmed_at, now())
             WHERE id = $2`,
            [verified.uid, profile.id],
          );
        }
      }

      if (verified.picture && !profile.avatar_url) {
        const updatedProfile = await client.query<typeof profile>(
          `UPDATE profiles SET avatar_url = $1 WHERE id = $2 RETURNING id, email, full_name, role, status, mobile, avatar_url`,
          [verified.picture, profile.id],
        );
        if (updatedProfile.rows[0]) {
          profile = { ...profile, ...updatedProfile.rows[0] };
        }
      }
    } else {
      if (body.portal === "manager") {
        await client.query("ROLLBACK");
        transactionOpen = false;
        res.status(403).json({ error: "Access denied: this portal is exclusively for assigned Stall Managers." });
        return;
      }

      const generatedSecret = crypto.randomBytes(32).toString("hex");
      const insertedUser = await client.query<{ id: string; email: string }>(
        `INSERT INTO app_users (email, password_hash, email_confirmed_at, firebase_uid)
         VALUES (lower($1), $2, now(), $3)
         RETURNING id, email`,
        [verified.email, hashPassword(generatedSecret), verified.uid],
      );
      const newUser = insertedUser.rows[0];
      const displayName = verified.name || verified.email.split("@")[0] || "Festival Visitor";
      const insertedProfile = await client.query<{
        id: string;
        email: string;
        full_name: string;
        role: "user" | "manager" | "admin";
        status: "active" | "suspended";
        mobile: string | null;
        avatar_url: string | null;
      }>(
        `INSERT INTO profiles (id, email, full_name, role, status, avatar_url)
         VALUES ($1, $2, $3, 'user', 'active', $4)
         RETURNING id, email, full_name, role, status, mobile, avatar_url`,
        [newUser.id, newUser.email, displayName, verified.picture],
      );
      profile = { ...insertedProfile.rows[0], firebase_uid: verified.uid, email_confirmed_at: new Date().toISOString() };
    }

    await client.query("COMMIT");
    transactionOpen = false;

    const session = await createSession(profile.id, false);
    res.json({
      user: { id: profile.id, email: profile.email },
      profile: {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        role: profile.role,
        status: profile.status,
        mobile: profile.mobile,
        avatar_url: profile.avatar_url,
      },
      session,
    });
  } catch (error) {
    if (client && transactionOpen) await client.query("ROLLBACK");
    next(error);
  } finally {
    client?.release();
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
