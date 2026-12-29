import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 30;

export interface AccessClaims {
  userId: string;
  adminTotpVerified: boolean;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function signature(input: string): string {
  return createHmac("sha256", env.JWT_SECRET).update(input).digest("base64url");
}

export function createAccessToken(userId: string, adminTotpVerified: boolean, now = Date.now()): string {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64Url(JSON.stringify({
    sub: userId,
    adminTotpVerified,
    exp: Math.floor(now / 1000) + ACCESS_TTL_SECONDS,
  }));
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${signature(unsigned)}`;
}

export function verifyAccessToken(token: string, now = Date.now()): AccessClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const unsigned = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(signature(unsigned));
  const actual = Buffer.from(parts[2]);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      sub?: unknown;
      exp?: unknown;
      adminTotpVerified?: unknown;
      kind?: unknown;
    };
    if (payload.kind === "contest_participant" || payload.kind === "diary_participant") return null;
    if (typeof payload.sub !== "string" || typeof payload.exp !== "number" || payload.exp <= now / 1000) return null;
    return { userId: payload.sub, adminTotpVerified: payload.adminTotpVerified === true };
  } catch {
    return null;
  }
}

export interface ParticipantClaims {
  participantId: string;
  participantCode: string;
}

export function createContestParticipantToken(participantId: string, participantCode: string, now = Date.now()): string {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64Url(JSON.stringify({
    sub: participantId,
    code: participantCode,
    kind: "contest_participant",
    exp: Math.floor(now / 1000) + 14 * 24 * 60 * 60,
  }));
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${signature(unsigned)}`;
}

export function verifyContestParticipantToken(token: string, now = Date.now()): ParticipantClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const unsigned = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(signature(unsigned));
  const actual = Buffer.from(parts[2]);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      sub?: unknown;
      code?: unknown;
      kind?: unknown;
      exp?: unknown;
    };
    if (
      payload.kind !== "contest_participant" ||
      typeof payload.sub !== "string" ||
      typeof payload.code !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= now / 1000
    ) {
      return null;
    }
    return { participantId: payload.sub, participantCode: payload.code };
  } catch {
    return null;
  }
}

export function createDiaryParticipantToken(participantId: string, participantCode: string, now = Date.now()): string {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64Url(JSON.stringify({
    sub: participantId,
    code: participantCode,
    kind: "diary_participant",
    exp: Math.floor(now / 1000) + 14 * 24 * 60 * 60,
  }));
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${signature(unsigned)}`;
}

export function verifyDiaryParticipantToken(token: string, now = Date.now()): ParticipantClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const unsigned = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(signature(unsigned));
  const actual = Buffer.from(parts[2]);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      sub?: unknown;
      code?: unknown;
      kind?: unknown;
      exp?: unknown;
    };
    if (
      payload.kind !== "diary_participant" ||
      typeof payload.sub !== "string" ||
      typeof payload.code !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= now / 1000
    ) {
      return null;
    }
    return { participantId: payload.sub, participantCode: payload.code };
  } catch {
    return null;
  }
}

export function createRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function hashRefreshToken(token: string): string {
  return createHmac("sha256", env.JWT_SECRET).update(token).digest("hex");
}

export function refreshExpiry(): Date {
  return new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export const accessTokenExpiresIn = ACCESS_TTL_SECONDS;
