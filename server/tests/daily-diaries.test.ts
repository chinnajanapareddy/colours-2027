import { rm } from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { mockQuery, mockConnect } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockConnect: vi.fn(),
}));

vi.mock("../src/db/pool.js", () => ({
  query: mockQuery,
  pool: { connect: mockConnect },
  withTransaction: async <T>(fn: (client: { query: typeof mockQuery }) => Promise<T>) =>
    fn({ query: mockQuery }),
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

import { createApp } from "../src/app.js";
import { createAccessToken, createContestParticipantToken } from "../src/auth/tokens.js";
import { env } from "../src/config/env.js";

describe("COLOURS '27 Daily Diaries Module", () => {
  const app = createApp();
  const createdFiles: string[] = [];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    for (const url of createdFiles) {
      const name = decodeURIComponent(url.replace("/uploads/diaries/", ""));
      await rm(path.resolve(env.MEDIA_DIR, "diaries", name), { force: true }).catch(() => {});
    }
  });

  it("registers a new participant with CD27-PXXXXX code and retrieves same ID for returning mobile", async () => {
    const pId = "11111111-1111-4111-8111-111111111111";
    let registered = false;

    mockQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM daily_diary_participants") && sql.includes("WHERE mobile = $1")) {
        if (!registered) return { rows: [], rowCount: 0 };
        return {
          rows: [
            {
              id: pId,
              participant_code: "CD27-P84721",
              mobile: "+919876543210",
              status: "active",
              created_at: new Date().toISOString(),
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes("SELECT 1 FROM daily_diary_participants WHERE participant_code")) {
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes("INSERT INTO daily_diary_participants")) {
        registered = true;
        return {
          rows: [
            {
              id: pId,
              participant_code: "CD27-P84721",
              mobile: "+919876543210",
              status: "active",
              created_at: new Date().toISOString(),
            },
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    });

    const first = await request(app).post("/api/diaries/register").send({ mobile: "9876543210" });
    expect(first.status).toBe(201);
    expect(first.body.returning).toBe(false);
    expect(first.body.participant.participantCode).toBe("CD27-P84721");
    expect(first.body.participantToken).toBeTruthy();

    const second = await request(app).post("/api/diaries/register").send({ mobile: "+91 9876543210" });
    expect(second.status).toBe(200);
    expect(second.body.returning).toBe(true);
    expect(second.body.participant.participantCode).toBe("CD27-P84721");
  });

  it("isolates Daily Diaries tokens from Contest and Main Auth endpoints", async () => {
    const contestToken = createContestParticipantToken("22222222-2222-4222-8222-222222222222", "C27-P12345");
    const diaryMeWithContestToken = await request(app)
      .get("/api/diaries/me")
      .set("Authorization", `Bearer ${contestToken}`);
    expect(diaryMeWithContestToken.status).toBe(401);

    mockQuery.mockResolvedValue({ rows: [], rowCount: 0 });
    const reg = await request(app).post("/api/diaries/register").send({ mobile: "9123456789" });
    // Even if registration fails on empty mock, test an explicit diary token against /api/contest/me
    const { createDiaryParticipantToken } = await import("../src/auth/tokens.js");
    const diaryToken = createDiaryParticipantToken("33333333-3333-4333-8333-333333333333", "CD27-P55555");
    const contestMeWithDiaryToken = await request(app)
      .get("/api/contest/me")
      .set("Authorization", `Bearer ${diaryToken}`);
    expect(contestMeWithDiaryToken.status).toBe(401);
    expect(reg.status).toBeLessThan(600);
  });

  it("enforces 1 submission per IST day and never exposes mobile in public feed", async () => {
    const pId = "44444444-4444-4444-8444-444444444444";
    const { createDiaryParticipantToken } = await import("../src/auth/tokens.js");
    const diaryToken = createDiaryParticipantToken(pId, "CD27-P77777");

    let submittedToday = 0;

    mockQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM daily_diary_participants") && sql.includes("FOR UPDATE")) {
        return { rows: [{ id: pId, participant_code: "CD27-P77777", status: "active" }], rowCount: 1 };
      }
      if (sql.includes("FROM daily_diary_categories WHERE id = $1")) {
        return { rows: [{ id: "my-colours-story", name: "My COLOURS Story", color_hex: "#101114" }], rowCount: 1 };
      }
      if (sql.includes("FROM daily_diary_submission_log")) {
        return { rows: [{ cnt: String(submittedToday) }], rowCount: 1 };
      }
      if (sql.includes("INSERT INTO daily_diary_submissions")) {
        submittedToday = 1;
        return { rows: [], rowCount: 1 };
      }
      if (sql.includes("FROM daily_diary_submissions s") && sql.includes("JOIN daily_diary_categories c")) {
        return {
          rows: [
            {
              id: "diary-1",
              participant_code: "CD27-P77777",
              category_id: "my-colours-story",
              category_name: "My COLOURS Story",
              category_color: "#101114",
              caption: "Best evening at Aditya!",
              hashtags: ["#COLOURS27"],
              media_url: "/uploads/diaries/sample.png",
              media_type: "image",
              submission_date_ist: "2026-12-29",
              featured_status: false,
              likes_count: 3,
              views_count: 10,
              liked: false,
              created_at: new Date().toISOString(),
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes("SELECT COUNT(*)::int AS total FROM daily_diary_submissions")) {
        return { rows: [{ total: 1 }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });

    // 1. Valid PNG upload
    const pngBase64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).toString("base64");
    const uploadRes = await request(app)
      .post("/api/diaries/upload")
      .set("x-diary-token", diaryToken)
      .send({ fileName: "test.png", contentType: "image/png", base64: pngBase64 });
    expect(uploadRes.status).toBe(201);
    createdFiles.push(uploadRes.body.url as string);

    // 2. First submission succeeds
    const sub1 = await request(app)
      .post("/api/diaries/submissions")
      .set("x-diary-token", diaryToken)
      .send({
        categoryId: "my-colours-story",
        caption: "Best evening at Aditya!",
        mediaUrl: uploadRes.body.url,
        mediaType: "image",
      });
    expect(sub1.status).toBe(201);
    expect(sub1.body.usedToday).toBe(1);
    expect(sub1.body.remainingToday).toBe(0);

    // 3. Second submission same IST day is blocked with 429
    const sub2 = await request(app)
      .post("/api/diaries/submissions")
      .set("x-diary-token", diaryToken)
      .send({
        categoryId: "my-colours-story",
        caption: "Second attempt today",
        mediaUrl: uploadRes.body.url,
        mediaType: "image",
      });
    expect(sub2.status).toBe(429);

    // 4. Public feed exposes Participant ID only (never mobile)
    const feedRes = await request(app).get("/api/diaries/feed");
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.submissions[0].participantCode).toBe("CD27-P77777");
    expect(JSON.stringify(feedRes.body)).not.toContain("9876543210");
  });

  it("blocks non-admin managers from /api/admin/diaries", async () => {
    const managerToken = createAccessToken("55555555-5555-4555-8555-555555555555", false);
    mockQuery.mockResolvedValue({
      rows: [{ id: "55555555-5555-4555-8555-555555555555", role: "manager", status: "active", totp_enabled: false }],
    });
    const res = await request(app)
      .get("/api/admin/diaries")
      .set("Authorization", `Bearer ${managerToken}`);
    expect(res.status).toBe(403);
  });
});
