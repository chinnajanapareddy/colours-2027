import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockQuery } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
}));

vi.mock("../src/db/pool.js", () => ({
  query: mockQuery,
  pool: { connect: vi.fn() },
  withTransaction: async <T>(fn: (client: { query: typeof mockQuery }) => Promise<T>) =>
    fn({ query: mockQuery }),
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/auth/tokens.js";

describe("COLOURS '27 Growth Command Center (/api/admin/growth)", () => {
  const app = createApp();
  const adminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const managerId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated, manager, and non-TOTP-verified access to all growth endpoints", async () => {
    const unauth = await request(app).get("/api/admin/growth/overview");
    expect(unauth.status).toBe(401);

    const managerToken = createAccessToken(managerId, false);
    mockQuery.mockResolvedValue({
      rows: [{ id: managerId, role: "manager", status: "active", totp_enabled: false }],
    });
    const mgrRes = await request(app)
      .get("/api/admin/growth/crm")
      .set("Authorization", `Bearer ${managerToken}`);
    expect(mgrRes.status).toBe(403);

    const adminNoTotp = createAccessToken(adminId, false);
    mockQuery.mockResolvedValue({
      rows: [{ id: adminId, role: "admin", status: "active", totp_enabled: true }],
    });
    const noTotpRes = await request(app)
      .get("/api/admin/growth/overview")
      .set("Authorization", `Bearer ${adminNoTotp}`);
    expect(noTotpRes.status).toBe(403);
  });

  it("allows verified TOTP admin to manage campaigns, ambassadors, and CRM leads", async () => {
    const adminToken = createAccessToken(adminId, true);
    mockQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM profiles p JOIN app_users u")) {
        return {
          rows: [
            {
              id: adminId,
              email: "admin@example.com",
              full_name: "Super Admin",
              role: "admin",
              status: "active",
              mobile: null,
              phone_confirmed_at: null,
              totp_enabled: true,
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO growth_campaigns")) {
        return {
          rows: [{ id: "camp-1", name: "Hostel WA", channel: "whatsapp", code: "WA-101", target_path: "/" }],
        };
      }
      if (sql.includes("INSERT INTO growth_ambassadors")) {
        return {
          rows: [{ id: "amb-1", full_name: "Ravi Kumar", referral_code: "AMB-12345" }],
        };
      }
      if (sql.includes("INSERT INTO growth_stall_crm")) {
        return {
          rows: [{ id: "lead-1", stall_name: "Biryani House", contact_status: "Interested" }],
        };
      }
      if (sql.includes("SELECT to_regclass")) {
        return { rows: [{ exists: null }] };
      }
      return { rows: [], rowCount: 0 };
    });

    const ov = await request(app)
      .get("/api/admin/growth/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(ov.status).toBe(200);
    expect(ov.body.overview).toBeDefined();

    const camp = await request(app)
      .post("/api/admin/growth/campaigns")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Hostel WA", channel: "whatsapp", code: "WA-101" });
    expect(camp.status).toBe(201);
    expect(camp.body.campaign.code).toBe("WA-101");

    const amb = await request(app)
      .post("/api/admin/growth/ambassadors")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ fullName: "Ravi Kumar", department: "CSE" });
    expect(amb.status).toBe(201);

    const lead = await request(app)
      .post("/api/admin/growth/crm")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        stallName: "Biryani House",
        contactPerson: "Suresh",
        mobile: "9876543210",
        contactStatus: "Interested",
        interestLevel: "High",
      });
    expect(lead.status).toBe(201);
  });

  it("tracks public campaign redirects without exposing admin data", async () => {
    mockQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE growth_campaigns")) {
        return { rows: [{ id: "camp-1", target_path: "/diaries" }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });

    const res = await request(app).get("/api/growth/r/WA-101");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/diaries");
  });
});
