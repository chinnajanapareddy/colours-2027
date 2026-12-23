import type { NextFunction, Request, Response } from "express";
import { query } from "../db/pool.js";
import { verifyAccessToken } from "../auth/tokens.js";

export type UserRole = "user" | "manager" | "admin";
export type AccountStatus = "active" | "suspended";

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  fullName: string;
  phone: string | null;
  phoneConfirmed: boolean;
  otpAuthenticated: boolean;
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next();
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) return next();

  try {
    const claims = verifyAccessToken(token);
    if (!claims) return next();
    const result = await query<{
      id: string;
      email: string;
      full_name: string;
      role: string;
      status: string;
      mobile: string | null;
      phone_confirmed_at: string | null;
      totp_enabled: boolean;
    }>(
      `SELECT p.id, p.email, p.full_name, p.role, p.status, p.mobile,
              u.phone_confirmed_at, u.totp_enabled
       FROM profiles p JOIN app_users u ON u.id = p.id WHERE p.id = $1`,
      [claims.userId],
    );
    const profile = result.rows[0];
    if (!profile) return next();
    const rawRole = profile.role;
    const role: UserRole = rawRole === "admin" || rawRole === "manager" ? rawRole : "user";
    const status: AccountStatus = profile?.status === "suspended" ? "suspended" : "active";

    req.user = {
      id: profile.id,
      email: profile.email,
      role,
      status,
      fullName: profile.full_name,
      phone: profile.mobile,
      phoneConfirmed: Boolean(profile.phone_confirmed_at),
      otpAuthenticated: role === "admin" && profile.totp_enabled && claims.adminTotpVerified,
      accessToken: token,
    };
  } catch (error) {
    next(error);
    return;
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (req.user.status === "suspended") {
    res.status(403).json({ error: "Account is suspended. Contact an administrator." });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (req.user.status === "suspended") {
      res.status(403).json({ error: "Account is suspended. Contact an administrator." });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Forbidden: requires role ${roles.join(" or ")}.` });
      return;
    }
    // Password-only and Google sign-ins also reach admin accounts; admin powers need the authenticator code.
    if (req.user.role === "admin" && !req.user.otpAuthenticated) {
      res.status(403).json({ error: "Administrator access is not available for this account." });
      return;
    }
    next();
  };
}

export function requireAdmin() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (
      req.user.status !== "active" ||
      req.user.role !== "admin" ||
      !req.user.otpAuthenticated
    ) {
      res.status(403).json({ error: "Administrator access is not available for this account." });
      return;
    }
    next();
  };
}
