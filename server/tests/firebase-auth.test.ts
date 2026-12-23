import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockVerifyFirebaseGoogleToken, mockEnsureFirebaseSchema, mockQuery, mockConnect } = vi.hoisted(() => ({
  mockVerifyFirebaseGoogleToken: vi.fn(),
  mockEnsureFirebaseSchema: vi.fn().mockResolvedValue(undefined),
  mockQuery: vi.fn(),
  mockConnect: vi.fn(),
}));

vi.mock("../src/auth/firebase.js", () => ({
  verifyFirebaseGoogleToken: mockVerifyFirebaseGoogleToken,
  ensureFirebaseSchema: mockEnsureFirebaseSchema,
}));

vi.mock("../src/db/pool.js", () => ({
  query: mockQuery,
  pool: { connect: mockConnect },
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

import { createApp } from "../src/app.js";
import { verifyAccessToken } from "../src/auth/tokens.js";
import { HttpError } from "../src/middleware/error.js";

describe("POST /api/auth/google", () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    mockEnsureFirebaseSchema.mockResolvedValue(undefined);
    mockQuery.mockResolvedValue({ rows: [], rowCount: 0 });
  });

  it("rejects invalid or expired Firebase ID tokens with 401", async () => {
    mockVerifyFirebaseGoogleToken.mockRejectedValueOnce(
      new HttpError(401, "Invalid or expired Google sign-in token. Please try again."),
    );

    const res = await request(app)
      .post("/api/auth/google")
      .send({ idToken: "invalid-token-value-1234567890", portal: "public" });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Invalid or expired/i);
  });

  it("creates a new visitor user without duplicates when Google email is unseen", async () => {
    mockVerifyFirebaseGoogleToken.mockResolvedValueOnce({
      uid: "fb-uid-visitor-1",
      email: "visitor@example.com",
      name: "Ravi Kumar",
      picture: "https://example.com/avatar.png",
    });

    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) return { rows: [] };
        if (sql.includes("INSERT INTO app_users")) {
          return { rows: [{ id: "11111111-1111-4111-8111-111111111111", email: "visitor@example.com" }] };
        }
        if (sql.includes("INSERT INTO profiles")) {
          return {
            rows: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                email: "visitor@example.com",
                full_name: "Ravi Kumar",
                role: "user",
                status: "active",
                mobile: null,
                avatar_url: "https://example.com/avatar.png",
              },
            ],
          };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post("/api/auth/google")
      .send({ idToken: "valid-google-id-token-0123456789", portal: "public" });

    expect(res.status).toBe(200);
    expect(res.body.profile.role).toBe("user");
    expect(res.body.profile.email).toBe("visitor@example.com");
    expect(res.body.session.access_token).toBeTruthy();
  });

  it("blocks non-manager Google accounts from manager portal with 403", async () => {
    mockVerifyFirebaseGoogleToken.mockResolvedValueOnce({
      uid: "fb-uid-user-2",
      email: "student@adityauniversity.in",
      name: "Student User",
      picture: null,
    });

    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) {
          return {
            rows: [
              {
                id: "22222222-2222-4222-8222-222222222222",
                email: "student@adityauniversity.in",
                firebase_uid: null,
                full_name: "Student User",
                role: "user",
                status: "active",
                mobile: null,
                avatar_url: null,
              },
            ],
          };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post("/api/auth/google")
      .send({ idToken: "valid-google-id-token-0123456789", portal: "manager" });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/exclusively for assigned Stall Managers/i);
  });

  it("allows existing assigned manager on manager portal and preserves manager role", async () => {
    mockVerifyFirebaseGoogleToken.mockResolvedValueOnce({
      uid: "fb-uid-mgr-1",
      email: "chaiadda.mgr@example.com",
      name: "Chai Adda Manager",
      picture: null,
    });

    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) {
          return {
            rows: [
              {
                id: "33333333-3333-4333-8333-333333333333",
                email: "chaiadda.mgr@example.com",
                firebase_uid: "fb-uid-mgr-1",
                full_name: "Chai Adda Manager",
                role: "manager",
                status: "active",
                mobile: null,
                avatar_url: null,
              },
            ],
          };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post("/api/auth/google")
      .send({ idToken: "valid-google-id-token-0123456789", portal: "manager" });

    expect(res.status).toBe(200);
    expect(res.body.profile.role).toBe("manager");
    expect(res.body.session.access_token).toBeTruthy();
  });

  it("does not grant admin TOTP privileges via Google sign-in alone", async () => {
    mockVerifyFirebaseGoogleToken.mockResolvedValueOnce({
      uid: "fb-uid-admin-1",
      email: "admin@colours2027.in",
      name: "Admin",
      picture: null,
    });

    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) {
          return {
            rows: [
              {
                id: "44444444-4444-4444-8444-444444444444",
                email: "admin@colours2027.in",
                firebase_uid: "fb-uid-admin-1",
                full_name: "Admin",
                role: "admin",
                status: "active",
                mobile: null,
                avatar_url: null,
              },
            ],
          };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post("/api/auth/google")
      .send({ idToken: "valid-google-id-token-0123456789", portal: "public" });

    expect(res.status).toBe(200);
    const claims = verifyAccessToken(res.body.session.access_token);
    expect(claims?.adminTotpVerified).toBe(false);
  });

  it("rotates password and revokes sessions when linking Google to an unverified visitor account", async () => {
    mockVerifyFirebaseGoogleToken.mockResolvedValueOnce({
      uid: "fb-uid-victim-1",
      email: "victim@gmail.com",
      name: "Victim User",
      picture: null,
    });

    const queries: string[] = [];
    const client = {
      query: vi.fn(async (sql: string) => {
        queries.push(sql);
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) {
          return {
            rows: [
              {
                id: "66666666-6666-4666-8666-666666666666",
                email: "victim@gmail.com",
                firebase_uid: null,
                email_confirmed_at: null,
                full_name: "Pre-registered",
                role: "user",
                status: "active",
                mobile: "+919876543210",
                avatar_url: null,
              },
            ],
          };
        }
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post("/api/auth/google")
      .send({ idToken: "valid-google-id-token-0123456789", portal: "public" });

    expect(res.status).toBe(200);
    expect(queries.some((q) => q.includes("password_hash ="))).toBe(true);
    expect(queries.some((q) => q.includes("UPDATE refresh_sessions"))).toBe(true);
  });
});
