import type { NextFunction, Request, Response } from "express";
import { supabaseAdminConfigured, supabaseConfigured } from "../config/env.js";
import { getSupabaseAdmin, getSupabaseForUser, getSupabasePublic } from "../db/supabase.js";

export type UserRole = "user" | "manager" | "admin";
export type AccountStatus = "active" | "suspended";

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  fullName: string;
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
  if (!header?.startsWith("Bearer ") || !supabaseConfigured) {
    return next();
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) return next();

  try {
    const sb = getSupabasePublic();
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data.user) return next();

    const profileClient = supabaseAdminConfigured ? getSupabaseAdmin() : getSupabaseForUser(token);
    const { data: profile } = await profileClient
      .from("profiles")
      .select("role, status, full_name, email")
      .eq("id", data.user.id)
      .maybeSingle();

    const rawRole = profile?.role;
    const role: UserRole = rawRole === "admin" || rawRole === "manager" ? rawRole : "user";
    const status: AccountStatus = profile?.status === "suspended" ? "suspended" : "active";

    req.user = {
      id: data.user.id,
      email: profile?.email ?? data.user.email ?? "",
      role,
      status,
      fullName: profile?.full_name ?? "",
      accessToken: token,
    };
  } catch {
    // Invalid or expired token: treat as unauthenticated for optionalAuth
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
    next();
  };
}
