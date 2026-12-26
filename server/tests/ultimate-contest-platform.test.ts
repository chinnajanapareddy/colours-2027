import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createAccessToken, createContestParticipantToken } from "../src/auth/tokens.js";

const profiles: Record<string, { role: string; status: string; totp_enabled: boolean }> = {
  visitor: { role: "user", status: "active", totp_enabled: false },
  manager: { role: "manager", status: "active", totp_enabled: false },
  admin: { role: "admin", status: "active", totp_enabled: true },
};

const participantsByMobile = new Map<string, { id: string; participant_code: string; mobile: string; status: string; created_at: string }>();
let submissionCount = 0;

const mockClientQuery = vi.fn(async (text: string, values: unknown[] = []) => {
  if (text.includes("FROM contest_participants") && text.includes("WHERE mobile = $1")) {
    const row = participantsByMobile.get(String(values[0]));
    return { rows: row ? [row] : [] };
  }
  if (text.includes("SELECT 1 FROM contest_participants WHERE participant_code")) {
    return { rows: [] };
  }
  if (text.includes("INSERT INTO contest_participants")) {
    const row = {
      id: "11111111-1111-4111-8111-111111111199",
      participant_code: String(values[0]),
      mobile: String(values[1]),
      status: "active",
      created_at: new Date().toISOString(),
    };
    participantsByMobile.set(row.mobile, row);
    return { rows: [row] };
  }
  if (text.includes("SELECT active, starts_at, ends_at, hashtag FROM photo_contest_config")) {
    return {
      rows: [{
        active: true,
        starts_at: new Date(Date.now() - 60_000).toISOString(),
        ends_at: new Date(Date.now() + 86_400_000).toISOString(),
        hashtag: "#COLOURS27FoodStory",
      }],
    };
  }
  if (text.includes("SELECT id, participant_code, status FROM contest_participants WHERE id = $1 FOR UPDATE")) {
    return { rows: [{ id: String(values[0]), participant_code: "C27-P84721", status: "active" }] };
  }
  if (text.includes("FROM contest_submission_log")) {
    return { rows: [{ cnt: String(submissionCount) }] };
  }
  if (text.includes("INSERT INTO stories")) {
    submissionCount += 1;
    return {
      rows: [{
        id: `story-${submissionCount}`,
        participant_code: "C27-P84721",
        text: values[3],
        image_url: values[4],
        media_type: values[5],
        stall_id: values[6],
        stall_name: values[7],
        food_item: values[8],
        contest_tag: values[9],
        contest_day: values[10],
        views: 0,
        raw_views: 0,
        loves: 0,
        created_at: new Date().toISOString(),
      }],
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
    if (text.includes("FROM photo_contest_config WHERE id = 'default'")) {
      return { rows: [{ like_weight: 3, view_weight: 1, daily_windows: [] }] };
    }
    if (text.includes("FROM stories s") && text.includes("WHERE s.contest_entry = true")) {
      return {
        rows: [{
          id: "story-day1",
          participant_code: "C27-P84721",
          name: "C27-P84721",
          text: "Day 1 Dosa!",
          strand: "food",
          image_url: "/uploads/stories/dosa.jpg",
          media_type: "image",
          stall_id: "stall-001",
          stall_name: "Dosa Corner",
          food_item: "Masala Dosa",
          contest_tag: "#COLOURS27FoodStory",
          contest_day: "2027-01-07",
          views: 12,
          raw_views: 18,
          loves: 5,
          score: 27,
          loved: false,
          created_at: "2027-01-07T08:00:00.000Z",
        }],
      };
    }
    if (text.includes("SELECT COUNT(*)::text AS cnt FROM website_analytics_events")) {
      return { rows: [{ cnt: "0" }] };
    }
    return { rows: [] };
  }),
}));

const { createApp } = await import("../src/app.js");
const app = createApp();

let client = 0;
function call(method: "get" | "post", path: string) {
  client += 1;
  return request(app)[method](path).set("X-Forwarded-For", `10.5.${Math.floor(client / 250)}.${client % 250}`);
}

describe("ultimate food story contest platform", () => {
  it("registers Indian mobile without OTP, issues C27-P code, and returns same code on re-register", async () => {
    const bad = await call("post", "/api/contest/register").send({ mobile: "12345" });
    expect(bad.status).toBe(400);

    const first = await call("post", "/api/contest/register").send({ mobile: "9876543210" });
    expect(first.status).toBe(201);
    expect(first.body.returning).toBe(false);
    expect(first.body.participant.participantCode).toMatch(/^C27-P\d{5}$/);
    expect(first.body.participant.mobile).toBe("+919876543210");
    expect(first.body.participantToken).toBeTruthy();

    const second = await call("post", "/api/contest/register").send({ mobile: "+91 98765 43210" });
    expect(second.status).toBe(200);
    expect(second.body.returning).toBe(true);
    expect(second.body.participant.participantCode).toBe(first.body.participant.participantCode);
  });

  it("keeps participantToken isolated from website & admin auth", async () => {
    const pToken = createContestParticipantToken("11111111-1111-4111-8111-111111111199", "C27-P84721");
    const adminRes = await call("get", "/api/admin/analytics/overview").set("Authorization", `Bearer ${pToken}`);
    expect(adminRes.status).toBe(401);
  });

  it("never exposes mobile numbers on public contest feed", async () => {
    const res = await call("get", "/api/contest/feed?filter=all");
    expect(res.status).toBe(200);
    expect(res.body.stories[0].participantCode).toBe("C27-P84721");
    expect(JSON.stringify(res.body)).not.toContain("9876543210");
  });

  it("enforces max 3 contest stories per IST day", async () => {
    submissionCount = 2;
    const pToken = createContestParticipantToken("11111111-1111-4111-8111-111111111199", "C27-P84721");
    const third = await call("post", "/api/contest/stories")
      .set("x-contest-token", pToken)
      .send({
        text: "Third story",
        imageUrl: "/uploads/stories/3.jpg",
        mediaType: "image",
        foodItem: "Pav Bhaji",
      });
    expect(third.status).toBe(201);
    expect(third.body.usedToday).toBe(3);

    const fourth = await call("post", "/api/contest/stories")
      .set("x-contest-token", pToken)
      .send({
        text: "Fourth story",
        imageUrl: "/uploads/stories/4.jpg",
        mediaType: "image",
        foodItem: "Samosa",
      });
    expect(fourth.status).toBe(429);
    expect(fourth.body.error).toContain("today's submission limit");
  });

  it("records analytics events publicly and restricts overview to verified Admin", async () => {
    const ev = await call("post", "/api/analytics/event").send({
      eventType: "popup_impression",
      pagePath: "/",
      visitorId: "visitor-uuid-12345",
    });
    expect(ev.status).toBe(202);

    const unauth = await call("get", "/api/admin/analytics/overview");
    expect(unauth.status).toBe(401);

    const visitorToken = createAccessToken("visitor", false);
    const forbid = await call("get", "/api/admin/analytics/overview").set("Authorization", `Bearer ${visitorToken}`);
    expect(forbid.status).toBe(403);

    const adminToken = createAccessToken("admin", true);
    const ok = await call("get", "/api/admin/analytics/overview").set("Authorization", `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.reach).toBeDefined();
    expect(ok.body.engagement).toBeDefined();
    expect(ok.body.contestPerformance).toBeDefined();
  });
});
