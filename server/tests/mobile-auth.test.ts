import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockQuery, mockConnect } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockConnect: vi.fn(),
}));

vi.mock("../src/db/pool.js", () => ({
  query: mockQuery,
  pool: { connect: mockConnect },
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

import { createApp } from "../src/app.js";
import { hashBcryptPassword, normalizeIndianMobile, verifyPassword } from "../src/auth/credentials.js";

describe("Mobile + Password authentication", () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    mockQuery.mockResolvedValue({ rows: [], rowCount: 0 });
  });

  it("normalizes Indian mobile numbers and rejects invalid ones", () => {
    expect(normalizeIndianMobile("9876543210")).toEqual({ e164: "+919876543210", digits10: "9876543210" });
    expect(normalizeIndianMobile("+91 98765 43210")).toEqual({ e164: "+919876543210", digits10: "9876543210" });
    expect(normalizeIndianMobile("09876543210")).toEqual({ e164: "+919876543210", digits10: "9876543210" });
    expect(normalizeIndianMobile("1234567890")).toBeNull();
    expect(normalizeIndianMobile("98765")).toBeNull();
  });

  it("hashes mobile passwords with bcrypt and verifies them", () => {
    const hashed = hashBcryptPassword("Festival@2027");
    expect(hashed.startsWith("$2")).toBe(true);
    expect(verifyPassword("Festival@2027", hashed)).toBe(true);
    expect(verifyPassword("WrongPass", hashed)).toBe(false);
  });

  it("rejects duplicate mobile registration with 409", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) return { rows: [{ id: "existing-id" }] };
        return { rows: [] };
      }),
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(client);

    const res = await request(app)
      .post("/api/auth/mobile/register")
      .send({ mobile: "+919876543210", password: "Password@123" });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it("registers a new visitor with normalized +91 mobile and role=user", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
        if (sql.includes("FROM app_users u")) return { rows: [] };
        if (sql.includes("INSERT INTO app_users")) {
          return { rows: [{ id: "55555555-5555-4555-8555-555555555555", email: "9876543210@mobile.colours2027.in" }] };
        }
        if (sql.includes("INSERT INTO profiles")) {
          return {
            rows: [
              {
                id: "55555555-5555-4555-8555-555555555555",
                email: "9876543210@mobile.colours2027.in",
                full_name: "Visitor 3210",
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
      .post("/api/auth/mobile/register")
      .send({ mobile: "9876543210", password: "Password@123", role: "admin" });

    expect(res.status).toBe(201);
    expect(res.body.profile.role).toBe("user");
    expect(res.body.profile.mobile).toBe("+919876543210");
    expect(res.body.session.access_token).toBeTruthy();
  });

  it("logs in with +91 mobile and bcrypt password", async () => {
    const hash = hashBcryptPassword("Password@123");
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "55555555-5555-4555-8555-555555555555",
          email: "9876543210@mobile.colours2027.in",
          password_hash: hash,
          full_name: "Visitor 3210",
          role: "user",
          status: "active",
          mobile: "+919876543210",
          avatar_url: null,
        },
      ],
    });
    mockQuery.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post("/api/auth/mobile/login")
      .send({ mobile: "9876543210", password: "Password@123" });

    expect(res.status).toBe(200);
    expect(res.body.profile.mobile).toBe("+919876543210");
    expect(res.body.session.access_token).toBeTruthy();
  });
});
