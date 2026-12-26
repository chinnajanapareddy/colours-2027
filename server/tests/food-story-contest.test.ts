import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createAccessToken } from "../src/auth/tokens.js";

const profiles: Record<string, { role: string; status: string; totp_enabled: boolean }> = {
  visitor: { role: "user", status: "active", totp_enabled: false },
  manager: { role: "manager", status: "active", totp_enabled: false },
  admin: { role: "admin", status: "active", totp_enabled: true },
  suspendedAdmin: { role: "admin", status: "suspended", totp_enabled: true },
};

let contestConfig = {
  title: "COLOURS ’27 Food Story Contest",
  prize_1: "₹2,000 Voucher",
  prize_2: "₹1,000 Voucher",
  prize_3: "₹500 Voucher",
  rules: "Post a food photo or short video with #COLOURS27FoodStory",
  active: true,
  starts_at: "2027-01-07T00:00:00+05:30",
  ends_at: "2027-01-09T23:59:59+05:30",
  hashtag: "#COLOURS27FoodStory",
  like_weight: 3,
  view_weight: 1,
  daily_windows: [{ day: 1, date: "2027-01-07", label: "Day 1 · Jan 7" }],
};

let burstCount = "1";

vi.mock("../src/db/pool.js", () => ({
  pool: { connect: vi.fn() },
  withTransaction: vi.fn(),
  query: vi.fn(async (text: string, values: unknown[] = []) => {
    if (text.includes("FROM profiles p JOIN app_users u")) {
      const id = String(values[0]);
      return { rows: profiles[id] ? [{ id, email: `${id}@example.com`, full_name: id, ...profiles[id] }] : [] };
    }
    if (text.includes("FROM photo_contest_config WHERE id = 'default'")) {
      return { rows: [contestConfig] };
    }
    if (text.includes("UPDATE photo_contest_config")) {
      return { rows: [contestConfig] };
    }
    if (text.includes("FROM photo_contest_winners") && text.includes("published = true")) {
      return {
        rows: [{
          contest_date: "2027-01-07",
          rank: 1,
          story_id: "story-video-1",
          author_name: "Ananya",
          image_url: "/uploads/stories/winner.mp4",
          media_type: "video",
          stall_name: "Biryani House",
          food_item: "Chicken Biryani",
          caption: "Sizzling hot!",
          loves: 20,
          views: 50,
          score: 110,
          prize: "₹2,000 Voucher",
          verified_at: "2027-01-07T18:30:00.000Z",
        }],
      };
    }
    if (text.includes("UPDATE photo_contest_winners SET published")) {
      return { rows: [{ contest_date: String(values[0]), rank: 1, author_name: "Ananya", published: Boolean(values[1]) }] };
    }
    if (text.includes("SELECT id FROM stories WHERE id = $1 AND moderation_status = 'approved'")) {
      const id = String(values[0]);
      if (id === "missing-story") return { rows: [] };
      return { rows: [{ id }] };
    }
    if (text.includes("SELECT COUNT(*)::text AS cnt FROM story_engagement_events")) {
      return { rows: [{ cnt: burstCount }] };
    }
    if (text.includes("INSERT INTO story_views")) {
      const isValid = Boolean(values[3]);
      return { rows: [{ id: "view-1", is_valid: isValid }] };
    }
    if (text.includes("UPDATE stories") && text.includes("SET views =")) {
      return { rows: [{ views: burstCount === "20" ? 0 : 1 }] };
    }
    if (text.includes("INSERT INTO stories")) {
      return {
        rows: [{
          id: "story-test-1",
          user_id: values[1],
          name: values[2],
          text: values[3],
          strand: values[4],
          place: values[5],
          image_url: values[6],
          media_type: values[7],
          stall_id: values[8],
          stall_name: values[9],
          food_item: values[10],
          contest_entry: values[11],
          contest_tag: values[12],
          alt: values[13],
          views: 0,
          loves: 0,
          created_at: new Date().toISOString(),
        }],
      };
    }
    return { rows: [] };
  }),
}));

const { createApp } = await import("../src/app.js");
const { adminRouter } = await import("../src/routes/admin.js");
const { adminContestRouter } = await import("../src/routes/adminContest.js");
const { computeContestPhase } = await import("../src/routes/stories.js");

const app = createApp();

type Method = "get" | "post" | "put" | "patch" | "delete";
const routes = (router: unknown): Array<[Method, string]> =>
  (router as { stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }> }).stack.flatMap((layer) =>
    layer.route ? Object.keys(layer.route.methods).map((m): [Method, string] => [m as Method, layer.route!.path.replace(/:\w+/g, "2027-01-07")]) : [],
  );

let client = 0;
function call(method: Method, path: string, user?: string, totp = false) {
  client += 1;
  const req = request(app)[method](path).set("X-Forwarded-For", `10.2.${Math.floor(client / 250)}.${client % 250}`);
  return user ? req.set("Authorization", `Bearer ${createAccessToken(user, totp)}`) : req;
}

describe("food story contest", () => {
  it("removes duplicate contest routes from admin.ts", () => {
    const legacyContestRoutes = routes(adminRouter).filter(([, p]) => p.includes("/api/admin/contest"));
    expect(legacyContestRoutes).toEqual([]);
  });

  it("computes contest phases accurately across IST boundaries", () => {
    const start = "2027-01-07T00:00:00+05:30";
    const end = "2027-01-09T23:59:59+05:30";
    expect(computeContestPhase(false, start, end, new Date("2027-01-08T12:00:00Z"))).toBe("disabled");
    // 2027-01-06T18:29:59Z === 2027-01-06T23:59:59+05:30 (1 second before IST start)
    expect(computeContestPhase(true, start, end, new Date("2027-01-06T18:29:59Z"))).toBe("upcoming");
    // 2027-01-06T18:30:00Z === 2027-01-07T00:00:00+05:30 (exact IST start)
    expect(computeContestPhase(true, start, end, new Date("2027-01-06T18:30:00Z"))).toBe("live");
    expect(computeContestPhase(true, start, end, new Date("2027-01-10T12:00:00Z"))).toBe("ended");
  });

  it("exposes public contest countdown, config, and video winners without auth", async () => {
    const res = await call("get", "/api/stories/contest/public");
    expect(res.status).toBe(200);
    expect(res.body.phase).toBe("upcoming");
    expect(res.body.config.hashtag).toBe("#COLOURS27FoodStory");
    expect(res.body.pastWinners[0].media_type).toBe("video");
    expect(res.body.pastWinners[0].stall_name).toBe("Biryani House");
  });

  it("returns 400 for malformed story IDs and 404 for nonexistent story IDs", async () => {
    const badView = await call("post", "/api/stories/bad!id$here/view");
    expect(badView.status).toBe(400);

    const missingView = await call("post", "/api/stories/missing-story/view");
    expect(missingView.status).toBe(404);

    const missingLove = await call("post", "/api/stories/missing-story/love", "visitor");
    expect(missingLove.status).toBe(404);
  });

  it("excludes anonymous burst views from contest scoring", async () => {
    burstCount = "1";
    const okView = await call("post", "/api/stories/story-1/view").set("x-viewer-id", "viewer-token-123456");
    expect(okView.status).toBe(200);
    expect(okView.body.counted).toBe(true);

    burstCount = "20";
    const fraudView = await call("post", "/api/stories/story-1/view").set("x-viewer-id", "viewer-token-abcdef");
    expect(fraudView.status).toBe(200);
    expect(fraudView.body.counted).toBe(false);
    expect(fraudView.body.views).toBe(0);
    burstCount = "1";
  });

  it("blocks contest submissions before contest starts and allows when live", async () => {
    contestConfig.starts_at = "2027-01-07T00:00:00+05:30";
    const blocked = await call("post", "/api/stories", "visitor").send({
      name: "Ananya",
      text: "Best biryani!",
      strand: "food",
      imageUrl: "/uploads/stories/test.jpg",
      mediaType: "image",
      contestEntry: true,
    });
    expect(blocked.status).toBe(403);

    contestConfig.starts_at = new Date(Date.now() - 60_000).toISOString();
    contestConfig.ends_at = new Date(Date.now() + 86_400_000).toISOString();
    const allowed = await call("post", "/api/stories", "visitor").send({
      name: "Ananya",
      text: "Best biryani!",
      strand: "food",
      imageUrl: "/uploads/stories/test.mp4",
      mediaType: "video",
      stallName: "Biryani House",
      foodItem: "Chicken Biryani",
      contestEntry: true,
    });
    expect(allowed.status).toBe(201);
    expect(allowed.body.story.contestEntry).toBe(true);
    expect(allowed.body.story.mediaType).toBe("video");
  });

  it("allows Admin daily-window configuration and winner publish/clear", async () => {
    const cfgRes = await call("put", "/api/admin/contest/config", "admin", true).send({
      prize1: "₹3,000",
      prize2: "₹1,500",
      prize3: "₹750",
      dailyWindows: [{ day: 1, date: "2027-01-07", label: "Day 1 · Jan 7" }],
    });
    expect(cfgRes.status).toBe(200);

    const pubRes = await call("patch", "/api/admin/contest/winners/2027-01-07/publish", "admin", true).send({
      published: true,
    });
    expect(pubRes.status).toBe(200);

    const delRes = await call("delete", "/api/admin/contest/winners/2027-01-07", "admin", true);
    expect(delRes.status).toBe(200);
    expect(delRes.body.cleared).toBe(true);
  });

  it.each(routes(adminContestRouter))("admin contest only: %s %s", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "visitor")).status).toBe(403);
    expect((await call(method, path, "manager")).status).toBe(403);
    expect((await call(method, path, "admin", false)).status).toBe(403);
    expect((await call(method, path, "suspendedAdmin", true)).status).toBe(403);
  });
});
