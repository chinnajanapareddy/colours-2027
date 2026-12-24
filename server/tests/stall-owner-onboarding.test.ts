import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createAccessToken } from "../src/auth/tokens.js";

const profiles: Record<string, { role: string; status: string; totp_enabled: boolean }> = {
  visitor: { role: "user", status: "active", totp_enabled: false },
  ownerStarter: { role: "user", status: "active", totp_enabled: false },
  ownerSuspended: { role: "user", status: "active", totp_enabled: false },
  manager: { role: "manager", status: "active", totp_enabled: false },
  suspendedManager: { role: "manager", status: "suspended", totp_enabled: false },
  admin: { role: "admin", status: "active", totp_enabled: true },
  suspendedAdmin: { role: "admin", status: "suspended", totp_enabled: true },
};

const mockClientQuery = vi.fn(async (text: string, values: unknown[] = []) => {
  if (text.includes("FROM subscription_plans")) {
    const planId = String(values[0]);
    if (planId === "starter") return { rows: [{ id: "starter", name: "Feature Starter", price_inr: 1499, max_food_items: 3 }] };
    if (planId === "growth") return { rows: [{ id: "growth", name: "Growth", price_inr: 2999, max_food_items: 10 }] };
    if (planId === "premium") return { rows: [{ id: "premium", name: "Premium", price_inr: 4999, max_food_items: 20 }] };
    return { rows: [] };
  }
  if (text.includes("FROM stalls WHERE id = $1 FOR UPDATE")) {
    return { rows: [{ id: String(values[0]), stall_number: "001", owner_id: null }] };
  }
  if (text.includes("FROM stall_owner_applications WHERE stall_id")) {
    return { rows: [] };
  }
  if (text.includes("FROM categories WHERE id")) {
    return { rows: [{ id: String(values[0]) }] };
  }
  if (text.includes("SELECT COUNT(*)::text AS count FROM menu_items")) {
    return { rows: [{ count: "3" }] };
  }
  if (text.includes("FROM stall_owner_applications WHERE id = $1 FOR UPDATE")) {
    return { rows: [{ id: String(values[0]), stall_id: "stall-001", status: "payment_approved" }] };
  }
  if (text.includes("SELECT id, full_name, role, status FROM profiles WHERE id = $1 FOR UPDATE")) {
    return { rows: [{ id: String(values[0]), full_name: "Manager Ten", role: "manager", status: "active" }] };
  }
  if (text.includes("SELECT stall_id FROM stall_managers WHERE manager_id = $1 FOR UPDATE")) {
    return {
      rows: Array.from({ length: 10 }, (_, i) => ({ stall_id: `stall-other-${i}` })),
    };
  }
  return { rows: [] };
});

vi.mock("../src/db/pool.js", () => ({
  pool: { connect: vi.fn() },
  withTransaction: vi.fn(async (fn: (client: { query: typeof mockClientQuery }) => Promise<unknown>) =>
    fn({ query: mockClientQuery }),
  ),
  query: vi.fn(async (text: string, values: unknown[] = []) => {
    if (text.includes("FROM profiles p JOIN app_users u")) {
      const id = String(values[0]);
      return { rows: profiles[id] ? [{ id, email: `${id}@example.com`, full_name: id, ...profiles[id] }] : [] };
    }
    if (text.includes("FROM stall_owner_accounts oa")) {
      const userId = String(values[0]);
      if (userId === "ownerStarter") {
        return {
          rows: [{
            account_id: "acc-1",
            user_id: "ownerStarter",
            stall_id: "stall-001",
            plan_id: "starter",
            plan_name: "Feature Starter",
            plan_tagline: "GET LISTED",
            max_food_items: 3,
            entitlements: { homepage_offers: false, map_3d: false },
            account_status: "active",
            expires_at: "2027-01-10T23:59:59.000Z",
            activated_at: "2026-12-23T00:00:00.000Z",
            assigned_manager_id: "manager",
          }],
        };
      }
      if (userId === "ownerSuspended") {
        return {
          rows: [{
            account_id: "acc-2",
            user_id: "ownerSuspended",
            stall_id: "stall-002",
            plan_id: "growth",
            plan_name: "Growth",
            plan_tagline: "GET NOTICED",
            max_food_items: 10,
            entitlements: { homepage_offers: true },
            account_status: "suspended",
            expires_at: "2027-01-10T23:59:59.000Z",
            activated_at: "2026-12-23T00:00:00.000Z",
            assigned_manager_id: "manager",
          }],
        };
      }
      return { rows: [] };
    }
    if (text.includes("FROM stall_owner_applications a") && text.includes("WHERE a.application_code = $1")) {
      return {
        rows: [{
          id: "app-1",
          application_code: "COL27-OWN-AAAAAA",
          user_id: "ownerStarter",
          owner_name: "Ramesh",
          owner_mobile: "+919876543210",
          business_name: "Spice Hub",
          stall_id: "stall-001",
          stall_number: "001",
          stall_name: "Spice Hub",
          plan_id: "starter",
          plan_name: "Feature Starter",
          plan_tagline: "GET LISTED",
          quoted_amount_inr: 1499,
          status: "under_review",
          rejection_reason: null,
          resubmission_notes: null,
          assigned_manager_name: null,
          created_at: "2026-12-23T00:00:00.000Z",
          updated_at: "2026-12-23T00:00:00.000Z",
        }],
      };
    }
    return { rows: [] };
  }),
}));

const { createApp } = await import("../src/app.js");
const { adminOnboardingRouter } = await import("../src/routes/adminOnboarding.js");
const { managerOnboardingRouter } = await import("../src/routes/managerOnboarding.js");
const { ownerRouter } = await import("../src/routes/owner.js");

const app = createApp();

type Method = "get" | "post" | "put" | "patch" | "delete";
const routes = (router: unknown): Array<[Method, string]> =>
  (router as { stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack.flatMap((layer) =>
    layer.route ? Object.keys(layer.route.methods).map((m): [Method, string] => [m as Method, layer.route!.path.replace(/:\w+/g, "00000000-0000-0000-0000-000000000001")]) : [],
  );

let client = 0;
function call(method: Method, path: string, user?: string, totp = false) {
  client += 1;
  const req = request(app)[method](path).set("X-Forwarded-For", `10.1.${Math.floor(client / 250)}.${client % 250}`);
  return user ? req.set("Authorization", `Bearer ${createAccessToken(user, totp)}`) : req;
}

describe("stall owner onboarding RBAC & business rules", () => {
  it.each(routes(adminOnboardingRouter))("admin onboarding only: %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "visitor")).status).toBe(403);
    expect((await call(method, path, "manager")).status).toBe(403);
    expect((await call(method, path, "admin", false)).status).toBe(403);
    expect((await call(method, path, "suspendedAdmin", true)).status).toBe(403);
  });

  it.each(routes(managerOnboardingRouter))("manager onboarding only: %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "visitor")).status).toBe(403);
    expect((await call(method, path, "suspendedManager")).status).toBe(403);
  });

  it.each(routes(ownerRouter))("activated stall owner only: %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "visitor")).status).toBe(403);
    expect((await call(method, path, "ownerSuspended")).status).toBe(403);
  });

  it("rejects Starter application exceeding 3 food items", async () => {
    const res = await call("post", "/api/onboarding/applications").send({
      ownerName: "Ramesh Kumar",
      ownerEmail: "ramesh@example.com",
      ownerMobile: "9876543210",
      businessName: "Royal Kitchen",
      stallId: "stall-001",
      stallName: "Royal Kitchen",
      categoryId: "biryani",
      expectedMenuSize: 5,
      draftMenuItems: [
        { name: "Item 1", price: 100, diet: "veg", description: "" },
        { name: "Item 2", price: 120, diet: "veg", description: "" },
        { name: "Item 3", price: 140, diet: "veg", description: "" },
        { name: "Item 4", price: 160, diet: "veg", description: "" },
      ],
      planId: "starter",
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("3 food items");
  });

  it("enforces Starter max_food_items (3) and blocks offers for Starter owner", async () => {
    const menuRes = await call("post", "/api/owner/menu", "ownerStarter").send({
      name: "Extra Dish",
      price: 150,
      diet: "veg",
      section: "Mains",
      description: "",
    });
    expect(menuRes.status).toBe(403);
    expect(menuRes.body.error).toContain("up to 3 food items");

    const offerRes = await call("post", "/api/owner/offers", "ownerStarter").send({
      title: "Combo Deal",
      type: "Combo",
      description: "Special",
      originalPrice: 200,
      offerPrice: 150,
      validFrom: "2027-01-07",
      validTo: "2027-01-09",
    });
    expect(offerRes.status).toBe(403);
    expect(offerRes.body.error).toContain("Growth or Premium");
  });

  it("blocks tracking application without matching mobile number", async () => {
    const res = await call("get", "/api/onboarding/applications/track?code=COL27-OWN-AAAAAA&mobile=9999999999");
    expect(res.status).toBe(403);
  });

  it("enforces max 10 stalls per manager on assignment", async () => {
    const res = await call(
      "post",
      "/api/admin/onboarding/applications/11111111-1111-4111-8111-111111111111/assign-manager",
      "admin",
      true,
    ).send({
      managerId: "11111111-1111-4111-8111-111111111112",
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toContain("maximum 10 assigned stalls");
  });
});
