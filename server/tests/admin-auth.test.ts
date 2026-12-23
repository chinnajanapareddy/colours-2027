import express from "express";
import request from "supertest";
import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/auth/credentials.js";
import { createTotpSecret, decryptTotpSecret, encryptTotpSecret, verifyTotp } from "../src/auth/totp.js";
import { createAccessToken, verifyAccessToken } from "../src/auth/tokens.js";
import { requireAdmin, requireRole, type AuthenticatedUser } from "../src/middleware/auth.js";

const adminUser: AuthenticatedUser = {
  id: "admin-user",
  email: "admin@example.com",
  role: "admin",
  status: "active",
  fullName: "Test Admin",
  phone: null,
  phoneConfirmed: false,
  otpAuthenticated: true,
  accessToken: "test-access-token",
};

function createProtectedApp(user?: AuthenticatedUser) {
  const app = express();
  app.use((req, _res, next) => {
    if (user) req.user = user;
    next();
  });
  app.get("/api/admin/protected", requireAdmin(), (_req, res) => res.json({ ok: true }));
  return app;
}

describe("managed authentication primitives", () => {
  it("verifies new scrypt passwords and migrated bcrypt password hashes", () => {
    const newHash = hashPassword("test-password-123");
    const importedHash = bcrypt.hashSync("legacy-password", 4);

    expect(verifyPassword("test-password-123", newHash)).toBe(true);
    expect(verifyPassword("wrong-password", newHash)).toBe(false);
    expect(verifyPassword("legacy-password", importedHash)).toBe(true);
  });

  it("validates RFC 6238 TOTP codes within the clock-skew window", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    expect(verifyTotp(secret, "287082", 59_000)).toBe(true);
    expect(verifyTotp(secret, "287082", 89_000)).toBe(true);
    expect(verifyTotp(secret, "000000", 59_000)).toBe(false);
    expect(verifyTotp(secret, "12345", 59_000)).toBe(false);
    expect(createTotpSecret()).toMatch(/^[A-Z2-7]+$/);
    expect(decryptTotpSecret(encryptTotpSecret(secret))).toBe(secret);
  });

  it("signs expiring access tokens and rejects tampered claims", () => {
    const token = createAccessToken("admin-user", true);
    expect(verifyAccessToken(token)).toEqual({ userId: "admin-user", adminTotpVerified: true });
    expect(verifyAccessToken(`${token.slice(0, -1)}x`)).toBeNull();
    expect(verifyAccessToken(createAccessToken("admin-user", true, 0), 1_000_000)).toBeNull();
  });
});

describe("admin API authorization", () => {
  it("denies requests without a session", async () => {
    const response = await request(createProtectedApp()).get("/api/admin/protected");
    expect(response.status).toBe(401);
  });

  it.each([
    { role: "manager" as const },
    { status: "suspended" as const },
    { otpAuthenticated: false },
  ])("denies non-admin, suspended, or non-TOTP-authenticated accounts", async (changes) => {
    const response = await request(createProtectedApp({ ...adminUser, ...changes })).get("/api/admin/protected");
    expect(response.status).toBe(403);
  });

  it("allows only an active administrator with verified TOTP", async () => {
    const response = await request(createProtectedApp(adminUser)).get("/api/admin/protected");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
  });
});

describe("admin accounts on manager routes", () => {
  function managerApp(user: AuthenticatedUser) {
    const app = express();
    app.use((req, _res, next) => {
      req.user = user;
      next();
    });
    app.get("/api/manager/protected", requireRole("manager", "admin"), (_req, res) => res.json({ ok: true }));
    return app;
  }

  it("rejects an admin session that skipped the authenticator code", async () => {
    const response = await request(managerApp({ ...adminUser, otpAuthenticated: false })).get("/api/manager/protected");
    expect(response.status).toBe(403);
  });

  it("still allows verified admins and managers", async () => {
    expect((await request(managerApp(adminUser)).get("/api/manager/protected")).status).toBe(200);
    const manager: AuthenticatedUser = { ...adminUser, role: "manager", otpAuthenticated: false };
    expect((await request(managerApp(manager)).get("/api/manager/protected")).status).toBe(200);
  });
});
