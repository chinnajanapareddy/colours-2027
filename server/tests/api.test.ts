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

  it("GET /api/stalls and /api/stalls/:id return 152 stall structure and verified details", async () => {
    const listRes = await request(app).get("/api/stalls");
    expect(listRes.status).toBe(200);
    expect(listRes.body.stalls.length).toBe(152);

    const confirmedRes = await request(app).get("/api/stalls?status=confirmed");
    expect(confirmedRes.status).toBe(200);
    expect(confirmedRes.body.stalls.length).toBe(18);

    const detailRes = await request(app).get("/api/stalls/chai-adda");
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.stall.name).toBe("Chai Adda");
    expect(detailRes.body.menu.length).toBeGreaterThan(0);
  });

  it("GET /api/categories excludes prohibited games and returns 45 food + 25 game categories", async () => {
    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(200);
    expect(res.body.counts.food).toBe(45);
    expect(res.body.counts.games).toBe(25);
    expect(res.body.counts.prohibited).toBe(4);
    const names = res.body.categories.map((c: { name: string }) => c.name);
    expect(names).not.toContain("Dice");
    expect(names).not.toContain("Cards");
    expect(names).not.toContain("Lucky 7");
    expect(names).not.toContain("Colour Ball");
  });

  it("GET /api/events and /api/auction return Sports (23), Culturals (5), Creo (9), and auction info", async () => {
    const sports = await request(app).get("/api/events?section=sports");
    expect(sports.status).toBe(200);
    expect(sports.body.events.length).toBe(23);

    const culturals = await request(app).get("/api/events?section=culturals");
    expect(culturals.status).toBe(200);
    expect(culturals.body.events.length).toBe(5);

    const creo = await request(app).get("/api/events?section=creo");
    expect(creo.status).toBe(200);
    expect(creo.body.events.length).toBe(9);

    const auction = await request(app).get("/api/auction");
    expect(auction.status).toBe(200);
    expect(auction.body.auction.depositInr).toBe(10000);
  });

  it("enforces authentication & RBAC on protected routes", async () => {
    const userRes = await request(app).get("/api/user/favourites");
    expect(userRes.status).toBe(401);

    const adminRes = await request(app).get("/api/admin/managers");
    expect(adminRes.status).toBe(401);

    const managerRes = await request(app).get("/api/manager/stalls");
    expect(managerRes.status).toBe(401);

    const offerUpdateRes = await request(app).patch("/api/manager/offers/test-offer").send({ title: "Test" });
    expect(offerUpdateRes.status).toBe(401);

    const offerDeleteRes = await request(app).delete("/api/manager/offers/test-offer");
    expect(offerDeleteRes.status).toBe(401);
  });

  it("returns 404 for removed vendor routes", async () => {
    const res = await request(app).post("/api/vendors/apply").send({ ownerName: "Test" });
    expect(res.status).toBe(404);
  });

  it("serves grounded food results without a provider and returns 503 for freeform AI when no keys are active", async () => {
    const badRes = await request(app).post("/agents/chat").send({ message: "" });
    expect(badRes.status).toBe(400);

    const groundedRes = await request(app).post("/agents/chat").send({
      message: "Where are momos?",
      history: [],
    });
    expect(groundedRes.status).toBe(200);
    expect(groundedRes.body.type).toBe("food");
    expect(groundedRes.body.cards).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "food", dishName: expect.any(String) }),
    ]));

    const noKeyRes = await request(app).post("/agents/chat").send({
      agent: "chat",
      message: "Tell me a weather joke.",
      history: [],
    });
    expect(noKeyRes.status).toBe(503);
    expect(noKeyRes.body.code).toBe("AI_PROVIDER_UNAVAILABLE");
  });

  it("validates SSE agent requests and returns an SSE error event when AI is unavailable", async () => {
    const badRes = await request(app).post("/agents/chat/stream").send({ message: "" });
    expect(badRes.status).toBe(400);

    const streamRes = await request(app).post("/agents/chat/stream").send({
      message: "Tell me a weather joke.",
      history: [],
    });
    expect(streamRes.headers["content-type"]).toContain("text/event-stream");
    expect(streamRes.text).toContain("event: error");
  });

  it("validates and streams Day Plan requests with sanitized SSE errors", async () => {
    const badRes = await request(app).post("/agents/dayplan/plan/stream").send({
      date: "2027-01-07",
      arrive: "21:00",
      depart: "17:00",
      budgetPerPerson: 300,
      groupSize: 1,
    });
    expect(badRes.status).toBe(400);

    const streamRes = await request(app).post("/agents/dayplan/plan/stream").send({
      date: "2027-01-07",
      arrive: "17:00",
      depart: "21:00",
      budgetPerPerson: 300,
      groupSize: 1,
      diet: "veg",
      foodPreferences: ["momos"],
      activityPreferences: ["popular"],
    });
    expect(streamRes.headers["content-type"]).toContain("text/event-stream");
    expect(streamRes.text).toContain("event: error");
    expect(streamRes.text).not.toContain("GEMINI_API_KEY");
  });

  it("enforces strict CORS allowlist and no-store cache control", async () => {
    const blocked = await request(app).get("/health").set("Origin", "https://evil.example.com");
    expect(blocked.status).toBe(200);
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
    expect(blocked.headers["cache-control"]).toBe("no-store");
  });
});
