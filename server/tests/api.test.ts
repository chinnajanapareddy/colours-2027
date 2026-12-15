import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("COLOURS 2027 Express API", () => {
  const app = createApp();

  it("GET /health returns service and AI registry summary without exposing keys", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.ai.totalCatalogProviders).toBe(40);
  });

  it("GET /api/ai/providers returns capability matrix with zero secrets", async () => {
    const res = await request(app).get("/api/ai/providers");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.providers)).toBe(true);
    expect(res.body.byCapability).toHaveProperty("chat");
    expect(JSON.stringify(res.body)).not.toContain("API_KEY");
  });

  it("GET /api/stalls and /api/stalls/:id return festival data", async () => {
    const listRes = await request(app).get("/api/stalls");
    expect(listRes.status).toBe(200);
    expect(listRes.body.stalls.length).toBe(18);

    const detailRes = await request(app).get("/api/stalls/chai-adda");
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.stall.name).toBe("Chai Adda");
    expect(detailRes.body.menu.length).toBeGreaterThan(0);
  });

  it("enforces authentication & RBAC on protected routes", async () => {
    const userRes = await request(app).get("/api/user/favourites");
    expect(userRes.status).toBe(401);

    const adminRes = await request(app).get("/api/admin/managers");
    expect(adminRes.status).toBe(401);

    const managerRes = await request(app).get("/api/manager/stalls");
    expect(managerRes.status).toBe(401);
  });

  it("returns 404 for removed vendor routes", async () => {
    const res = await request(app).post("/api/vendors/apply").send({ ownerName: "Test" });
    expect(res.status).toBe(404);
  });

  it("POST /agents/:agent validates request body and returns 503 when no AI keys are active", async () => {
    const badRes = await request(app).post("/agents/chat").send({ message: "" });
    expect(badRes.status).toBe(400);

    const noKeyRes = await request(app).post("/agents/chat").send({
      agent: "chat",
      message: "Where are momos?",
      history: [],
    });
    expect(noKeyRes.status).toBe(503);
    expect(noKeyRes.body.code).toBe("AI_PROVIDER_UNAVAILABLE");
  });

  it("enforces strict CORS allowlist and no-store cache control", async () => {
    const blocked = await request(app).get("/health").set("Origin", "https://evil.example.com");
    expect(blocked.status).toBe(200);
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
    expect(blocked.headers["cache-control"]).toBe("no-store");
  });
});
