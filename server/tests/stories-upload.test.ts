import { rm } from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { mockQuery } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
}));

vi.mock("../src/db/pool.js", () => ({
  query: mockQuery,
  pool: { connect: vi.fn() },
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

import { createApp } from "../src/app.js";
import { createAccessToken } from "../src/auth/tokens.js";
import { env } from "../src/config/env.js";

describe("Stories chunked photo upload & feed API (auth required)", () => {
  const app = createApp();
  const createdFiles: string[] = [];
  const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const token = createAccessToken(userId, false);

  beforeEach(() => {
    vi.clearAllMocks();
    mockQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM profiles p JOIN app_users u")) {
        return {
          rows: [
            {
              id: userId,
              email: "visitor@example.com",
              full_name: "Logged Visitor",
              role: "user",
              status: "active",
              mobile: "+919876543210",
              phone_confirmed_at: null,
              totp_enabled: false,
            },
          ],
        };
      }
      return { rows: [], rowCount: 0 };
    });
  });

  afterAll(async () => {
    for (const url of createdFiles) {
      const name = decodeURIComponent(url.replace("/uploads/stories/", ""));
      await rm(path.resolve(env.MEDIA_DIR, "stories", name), { force: true }).catch(() => {});
    }
  });

  it("blocks unauthenticated users from viewing or uploading stories with 401", async () => {
    const getRes = await request(app).get("/api/stories");
    expect(getRes.status).toBe(401);

    const initRes = await request(app)
      .post("/api/stories/upload/init")
      .send({ fileName: "test.png", contentType: "image/png" });
    expect(initRes.status).toBe(401);

    const postRes = await request(app).post("/api/stories").send({ text: "Hi" });
    expect(postRes.status).toBe(401);
  });

  it("streams binary PNG chunks for authenticated users and returns /uploads/stories URL", async () => {
    const initRes = await request(app)
      .post("/api/stories/upload/init")
      .set("Authorization", `Bearer ${token}`)
      .send({ fileName: "festival-original.png", contentType: "image/png" });

    expect(initRes.status).toBe(201);
    const { uploadId, chunkSizeBytes } = initRes.body as { uploadId: string; chunkSizeBytes: number };
    expect(uploadId).toBeTruthy();
    expect(chunkSizeBytes).toBe(2 * 1024 * 1024);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const chunkRes = await request(app)
      .put(`/api/stories/upload/chunk/${uploadId}`)
      .set("Authorization", `Bearer ${token}`)
      .set("Content-Type", "application/octet-stream")
      .send(pngHeader);

    expect(chunkRes.status).toBe(200);
    expect(chunkRes.body.receivedBytes).toBe(pngHeader.length);

    const completeRes = await request(app)
      .post(`/api/stories/upload/complete/${uploadId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(completeRes.status).toBe(201);
    expect(completeRes.body.url).toMatch(/^\/uploads\/stories\/.+-festival-original\.png$/);
    createdFiles.push(completeRes.body.url as string);
  });

  it("blocks story upload init and story creation with 403 before contest countdown ends", async () => {
    mockQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM profiles p JOIN app_users u")) {
        return {
          rows: [
            {
              id: userId,
              email: "visitor@example.com",
              full_name: "Logged Visitor",
              role: "user",
              status: "active",
              mobile: "+919876543210",
              phone_confirmed_at: null,
              totp_enabled: false,
            },
          ],
        };
      }
      if (sql.includes("FROM photo_contest_config")) {
        return {
          rows: [
            {
              active: true,
              starts_at: new Date(Date.now() + 86_400_000).toISOString(),
              ends_at: new Date(Date.now() + 3 * 86_400_000).toISOString(),
            },
          ],
        };
      }
      return { rows: [], rowCount: 0 };
    });

    const initRes = await request(app)
      .post("/api/stories/upload/init")
      .set("Authorization", `Bearer ${token}`)
      .send({ fileName: "early.png", contentType: "image/png" });
    expect(initRes.status).toBe(403);

    const postRes = await request(app)
      .post("/api/stories")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Early post", imageUrl: "/uploads/stories/early.png" });
    expect(postRes.status).toBe(403);
  });
});
