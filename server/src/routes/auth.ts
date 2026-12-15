import { Router } from "express";
import { z } from "zod";
import { supabaseConfigured } from "../config/env.js";
import { getSupabaseForUser, getSupabasePublic } from "../db/supabase.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";

export const authRouter = Router();

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(2).max(120),
  mobile: z.string().optional(),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const UpdateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  mobile: z.string().max(20).optional(),
  avatarUrl: z.string().url().optional(),
});

authRouter.post("/api/auth/register", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase authentication is not configured.");
    const body = RegisterSchema.parse(req.body);
    const sb = getSupabasePublic();
    const { data, error } = await sb.auth.signUp({
      email: body.email,
      password: body.password,
      options: {
        data: {
          full_name: body.fullName,
          mobile: body.mobile,
        },
      },
    });
    if (error) throw new HttpError(400, error.message);

    res.status(201).json({
      user: data.user,
      session: data.session,
      requiresEmailConfirmation: !data.session,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/api/auth/login", async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase authentication is not configured.");
    const body = LoginSchema.parse(req.body);
    const sb = getSupabasePublic();
    const { data, error } = await sb.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });
    if (error) throw new HttpError(401, error.message);

    const userClient = getSupabaseForUser(data.session.access_token);
    const { data: profile } = await userClient.from("profiles").select("*").eq("id", data.user.id).maybeSingle();

    res.json({
      user: data.user,
      profile,
      session: data.session,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/api/auth/logout", requireAuth, async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    await sb.auth.signOut();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const sb = getSupabaseForUser(req.user!.accessToken);
    const { data: profile, error } = await sb.from("profiles").select("*").eq("id", req.user!.id).maybeSingle();
    if (error) throw new HttpError(500, error.message);
    res.json({ user: req.user, profile });
  } catch (err) {
    next(err);
  }
});

authRouter.patch("/api/auth/me", requireAuth, async (req, res, next) => {
  try {
    if (!supabaseConfigured) throw new HttpError(503, "Supabase is not configured.");
    const body = UpdateProfileSchema.parse(req.body);
    const sb = getSupabaseForUser(req.user!.accessToken);
    const patch: Record<string, unknown> = {};
    if (body.fullName !== undefined) patch.full_name = body.fullName;
    if (body.mobile !== undefined) patch.mobile = body.mobile;
    if (body.avatarUrl !== undefined) patch.avatar_url = body.avatarUrl;

    const { data, error } = await sb.from("profiles").update(patch).eq("id", req.user!.id).select("*").single();
    if (error) throw new HttpError(400, error.message);
    res.json({ profile: data });
  } catch (err) {
    next(err);
  }
});
