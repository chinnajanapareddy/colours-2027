/** Every admin and manager route is checked against every kind of caller, through the real middleware. */
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createAccessToken } from "../src/auth/tokens.js";
import { hashPassword } from "../src/auth/credentials.js";
import { loadEnv } from "../src/config/env.js";

const profiles: Record<string, { role: string; status: string; totp_enabled: boolean }> = {
  visitor: { role: "user", status: "active", totp_enabled: false },
  manager: { role: "manager", status: "active", totp_enabled: false },
  suspendedManager: { role: "manager", status: "suspended", totp_enabled: false },
  admin: { role: "admin", status: "active", totp_enabled: true },
  suspendedAdmin: { role: "admin", status: "suspended", totp_enabled: true },
};

vi.mock("../src/db/pool.js", () => ({
  pool: { connect: vi.fn() },
  query: vi.fn(async (text: string, values: unknown[] = []) => {
    if (text.includes("FROM profiles p JOIN app_users u")) {
      const id = String(values[0]);
      return { rows: profiles[id] ? [{ id, email: `${id}@example.com`, full_name: id, ...profiles[id] }] : [] };
    }
    if (text.includes("u.password_hash, p.full_name")) {
      return { rows: [{ id: "manager", email: "manager@example.com", full_name: "M", role: "manager", status: "active", mobile: null, password_hash: hashPassword("correct-password") }] };
    }
    return { rows: [] };
  }),
}));

const { createApp } = await import("../src/app.js");
const { adminRouter } = await import("../src/routes/admin.js");
const { managersRouter } = await import("../src/routes/managers.js");
const app = createApp();

type Method = "get" | "post" | "put" | "patch" | "delete";
const routes = (router: unknown): Array<[Method, string]> =>
  (router as { stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack.flatMap((layer) =>
    layer.route ? Object.keys(layer.route.methods).map((m): [Method, string] => [m as Method, layer.route!.path.replace(/:\w+/g, "x")]) : [],
  );

let client = 0;
function call(method: Method, path: string, user?: string, totp = false) {
  // A fresh client address per call keeps the rate limiter out of the way.
  client += 1;
  const req = request(app)[method](path).set("X-Forwarded-For", `10.0.${Math.floor(client / 250)}.${client % 250}`);
  return user ? req.set("Authorization", `Bearer ${createAccessToken(user, totp)}`) : req;
}

const adminRoutes = routes(adminRouter);
const managerRoutes = routes(managersRouter);

describe("route permissions", () => {
  it("finds the protected routes", () => {
    expect(adminRoutes.length).toBeGreaterThan(20);
    expect(managerRoutes.length).toBeGreaterThan(8);
  });

  it.each(adminRoutes)("admin only: %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "visitor")).status).toBe(403);
    expect((await call(method, path, "manager")).status).toBe(403);
    expect((await call(method, path, "admin", false)).status).toBe(403);
    expect((await call(method, path, "suspendedAdmin", true)).status).toBe(403);
  });

  it.each(managerRoutes)("manager or verified admin: %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "visitor")).status).toBe(403);
    expect((await call(method, path, "suspendedManager")).status).toBe(403);
    expect((await call(method, path, "admin", false)).status).toBe(403);
  });

  it("never returns the password hash at sign-in", async () => {
    const res = await call("post", "/api/auth/login").send({ email: "manager@example.com", password: "correct-password" });
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/password_hash|scrypt\$/);
  });
});

describe("production configuration", () => {
  const base = { NODE_ENV: "production", DATABASE_URL: "postgresql://u:p@127.0.0.1/db", JWT_SECRET: "a".repeat(48) };
  it("accepts real values and rejects template placeholders", () => {
    expect(() => loadEnv(base)).not.toThrow();
    expect(() => loadEnv({ ...base, JWT_SECRET: "REPLACE_WITH_A_RANDOM_SECRET_OF_AT_LEAST_32_CHARACTERS" })).toThrow();
    expect(() => loadEnv({ ...base, DATABASE_URL: "postgresql://colours:REPLACE_WITH_PASSWORD@127.0.0.1/db" })).toThrow();
  });
});
