import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { verifyPassword } from "../auth/credentials.js";
import { createTotpSecret, createTotpUri, decryptTotpSecret, encryptTotpSecret, verifyTotp } from "../auth/totp.js";
import { createSession, rotateSession } from "../auth/sessions.js";
import { query } from "../db/pool.js";
import { HttpError } from "../middleware/error.js";

export const adminAuthRouter = Router();

const limiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 25,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Unable to continue sign-in. Please try again later." },
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
  code: z.string().regex(/^\d{6}$/).optional(),
});

const SetupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
  secret: z.string().min(16).max(64),
  code: z.string().regex(/^\d{6}$/),
});

const RefreshSchema = z.object({ refreshToken: z.string().min(1).max(256) });

type AdminAccount = {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
  status: string;
  totp_secret: string | null;
  totp_enabled: boolean;
};

async function findAdmin(email: string): Promise<AdminAccount | undefined> {
  const result = await query<AdminAccount>(
    `SELECT u.id, u.email, u.password_hash, u.totp_secret, u.totp_enabled,
            p.full_name, p.role, p.status
     FROM app_users u JOIN profiles p ON p.id = u.id
     WHERE lower(u.email) = lower($1)`,
    [email],
  );
  return result.rows[0];
}

function publicProfile(account: AdminAccount) {
  return {
    id: account.id,
    email: account.email,
    full_name: account.full_name,
    role: account.role,
  };
}

adminAuthRouter.post("/api/admin/auth/login", limiter, async (req, res, next) => {
  try {
    const body = LoginSchema.parse(req.body);
    const account = await findAdmin(body.email);
    if (
      !account ||
      account.role !== "admin" ||
      account.status !== "active" ||
      !verifyPassword(body.password, account.password_hash)
    ) {
      res.status(401).json({ error: "Email or password is incorrect." });
      return;
    }

    if (!account.totp_enabled || !account.totp_secret) {
      const secret = createTotpSecret();
      res.json({
        totpSetupRequired: true,
        setup: { secret, otpauthUri: createTotpUri(secret, account.email) },
      });
      return;
    }
    if (!body.code || !verifyTotp(decryptTotpSecret(account.totp_secret), body.code)) {
      res.status(401).json({ error: "Enter a valid code from your authenticator app." });
      return;
    }

    res.json({
      session: await createSession(account.id, true),
      profile: publicProfile(account),
    });
  } catch (error) {
    next(error);
  }
});

adminAuthRouter.post("/api/admin/auth/setup-totp", limiter, async (req, res, next) => {
  try {
    const body = SetupSchema.parse(req.body);
    if (!verifyTotp(body.secret, body.code)) {
      res.status(401).json({ error: "The authenticator code is invalid or expired." });
      return;
    }

    const account = await findAdmin(body.email);
    if (
      !account ||
      account.role !== "admin" ||
      account.status !== "active" ||
      account.totp_enabled ||
      !verifyPassword(body.password, account.password_hash)
    ) {
      res.status(401).json({ error: "Unable to enable the authenticator for this account." });
      return;
    }

    const updated = await query(
      `UPDATE app_users SET totp_secret = $1, totp_enabled = true, updated_at = now()
       WHERE id = $2 AND totp_enabled = false RETURNING id`,
      [encryptTotpSecret(body.secret), account.id],
    );
    if (!updated.rowCount) throw new HttpError(409, "Authenticator setup has already been completed.");

    res.json({
      session: await createSession(account.id, true),
      profile: publicProfile(account),
    });
  } catch (error) {
    next(error);
  }
});

adminAuthRouter.post("/api/admin/auth/refresh", limiter, async (req, res, next) => {
  try {
    const body = RefreshSchema.parse(req.body);
    const refreshed = await rotateSession(body.refreshToken);
    if (!refreshed || refreshed.profile.role !== "admin") {
      res.status(401).json({ error: "Admin session expired. Please sign in again." });
      return;
    }
    res.json({ session: refreshed.session, profile: publicProfile({
      ...refreshed.profile,
      password_hash: "",
      totp_secret: null,
      totp_enabled: true,
    }) });
  } catch (error) {
    next(error);
  }
});
