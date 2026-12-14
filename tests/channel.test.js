import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { createFakeNeon } from "./helpers/pgliteNeon";
import {
  parseItems, formatSlides, formatCaption, paidLabel, toggleCheck, statsSummary, bestTimes, followerTrend, channelMoney, dealsSummary,
  rateCardFacts, unreviewed, gridOrder, entrants, draw, engagement,
} from "../lib/channel";
import { shapeInsights, matchPosts, refreshTokenIfDue } from "../lib/instagram";
import { cleanLifeData } from "../lib/life";

const fake = createFakeNeon();
vi.mock("@neondatabase/serverless", () => ({ neon: () => fake }));
const today = "2026-12-14"; // a Monday
const seeded = () => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

describe("formats", () => {
  it("items: title | note | score", () => {
    expect(parseItems("Kalki | big swing | 8\n- Salaar||7.5\nJust a title\n | no title")).toEqual([
      { title: "Kalki", note: "big swing", score: 8 }, { title: "Salaar", note: "", score: 7.5 }, { title: "Just a title", note: "", score: null },
    ]);
  });
  it("slides per format and size", () => {
    const p = { format: "list", items: "A\nB\nC" };
    expect(formatSlides(p, "feed").map((s) => s.kind)).toEqual(["listcover"]);
    expect(formatSlides(p, "carousel").map((s) => s.kind + (s.rank || ""))).toEqual(["listcover", "item1", "item2", "item3", "end"]);
    expect(formatSlides({ ...p, format: "week" }, "carousel")[1].rank).toBe(null);
    expect(formatSlides({ format: "year" }, "feed")).toEqual([{ kind: "yearcover", withStats: true }]);
    expect(formatSlides({ format: "review" }, "feed")).toBe(null);
  });
  it("captions and the paid label", () => {
    expect(formatCaption({ format: "list", heading: "Top 3", items: "A | x | 9\nB" })).toBe("🏆 Top 3\n\n1. A (9/10) — x\n2. B\n\nTell me in the comments 👇");
    expect(formatCaption({ format: "vs", title: "A", title2: "B", score: 8, verdict: "theatre", verdict2: "skip" })).toContain("B: — · Skip it");
    expect(formatCaption({ format: "quote", quote: "Hi", speaker: "Raj", title: "F" })).toMatch(/^💬 “Hi”\n— Raj, F/);
    expect(paidLabel({ paid: true, paidBrand: "Zomato" })).toBe("#ad · Paid partnership with Zomato");
    expect(paidLabel({ paid: false })).toBe("");
  });
  it("checklist keeps a fixed order", () => {
    expect(toggleCheck({ checks: "posted" }, "watch")).toBe("watch,posted");
    expect(toggleCheck({ checks: "watch,posted" }, "watch")).toBe("posted");
  });
});

describe("stats", () => {
  const post = (o) => ({ posted: true, format: "review", verdict: "theatre", style: "text", reach: 1000, likesN: 50, comments: 5, saves: 3, shares: 2, postedOn: "2026-12-04", postedTime: "19:00", ...o });
  it("summary groups and engagement rate", () => {
    const s = statsSummary([post(), post({ verdict: "skip", likesN: 150 }), post({ posted: false }), post({ reach: 0, likesN: 0, comments: 0, saves: 0, shares: 0 })]);
    expect(s).toMatchObject({ posts: 2, avgReach: 1000, avgEngagement: 110, engagementRate: 11, top: { engagement: 160 } });
    expect(s.groups.filter((g) => g.group === "Verdict").map((g) => g.key)).toEqual(["Skip it", "Theatre-worthy"]);
    expect(statsSummary([])).toBe(null);
    expect(engagement({ likes: "text, not a number", likesN: 2 })).toBe(2);
  });
  it("best times need two posts in a slot", () => {
    const t = bestTimes([post(), post({ postedOn: "2026-12-11", likesN: 90 }), post({ postedOn: "2026-12-06", postedTime: "09:00" })]);
    expect(t[0]).toMatchObject({ when: "Fri", posts: 2, avgEngagement: 80 });
    expect(t.map((x) => x.when)).toContain("Fri evening");
    expect(t.map((x) => x.when)).not.toContain("Sun");
  });
  it("followers: week and month change", () => {
    const f = followerTrend([{ date: "2026-11-10", count: 800 }, { date: "2026-12-06", count: 950 }, { date: today, count: 1000 }], today);
    expect(f).toMatchObject({ now: 1000, week: 50, month: 200 });
    expect(followerTrend([], today)).toBe(null);
  });
  it("rate card facts", () => {
    expect(rateCardFacts({ followers: 1200, posts: [post()] })).toEqual({ followers: 1200, avgReach: 1000, engagementRate: 6, posts: 1 });
  });
});

describe("money & deals", () => {
  it("by financial year", () => {
    const fy = { start: "2026-04-01", end: "2027-03-31" };
    const m = channelMoney([{ date: "2026-05-01", type: "income", category: "sponsorship", amount: 5000 }, { date: "2026-06-01", type: "cost", category: "gear", amount: 1200 }, { date: "2026-03-31", type: "income", amount: 999 }], fy);
    expect(m).toMatchObject({ income: 5000, costs: 1200, profit: 3800, count: 2, byKind: { "income:sponsorship": 5000, "cost:gear": 1200 } });
  });
  it("deals owed, overdue, pipeline", () => {
    const s = dealsSummary([{ brand: "A", status: "delivered", amount: 3000, dueOn: "2026-12-01" }, { brand: "B", status: "agreed", amount: 2000 }, { brand: "C", status: "paid", amount: 9 }], today);
    expect(s).toMatchObject({ owed: 3000, pipeline: 2000 });
    expect(s.overdue.map((d) => d.brand)).toEqual(["A"]);
  });
});

describe("plan & community", () => {
  it("unreviewed films, newest first, once each", () => {
    const movies = [{ id: 1, title: "A", date: "2026-12-10", rating: 4 }, { id: 2, title: "a", date: "2026-12-01", rating: 3 }, { id: 3, title: "B", date: "2026-12-12", myTake: "liked" }, { id: 4, title: "C", date: "2026-12-12" }, { id: 5, title: "D", date: "2026-10-01", rating: 5 }];
    expect(unreviewed(movies, [{ title: "b" }], today).map((m) => m.id)).toEqual([1]);
  });
  it("grid: drafts first, then posted, nine at most", () => {
    const posts = [{ id: 1, posted: true, postedOn: "2026-12-01" }, { id: 2, planOn: "2026-12-20" }, { id: 3, planOn: "2026-12-16" }, ...Array.from({ length: 10 }, (_, i) => ({ id: 10 + i, posted: true, postedOn: `2026-11-${10 + i}` }))];
    const g = gridOrder(posts);
    expect(g.length).toBe(9);
    expect(g.slice(0, 3).map((p) => p.id)).toEqual([2, 3, 1]); // the newest posted next
  });
  it("giveaway: handles from comments, once each, leaving people out", () => {
    const e = entrants("@Ravi_k nice!\n@ravi_k again\n@priya.m me\nMeena\nme: @tejareviews\n!!!", ["@tejareviews"]);
    expect(e).toEqual(["Ravi_k", "priya.m", "Meena"]);
    expect(draw(e, 2, seeded())).toHaveLength(2);
    expect(new Set(draw(e, 5, seeded())).size).toBe(3);
  });
  it("saved data is cleaned", () => {
    expect(() => cleanLifeData("deal", {})).toThrow(/name/);
    expect(cleanLifeData("review_post", { format: "quote", quote: "x", likesN: 5, paid: true, planOn: "2026-12-20", postedTime: "25:00" })).toEqual({ format: "quote", quote: "x", likesN: 5, paid: true, planOn: "2026-12-20" });
    expect(cleanLifeData("review_post", {})).toEqual({}); // a rate card has no title
  });
});

describe("Instagram", () => {
  it("insights shape and matching posts to drafts", () => {
    expect(shapeInsights({ data: [{ name: "reach", values: [{ value: 900 }] }, { name: "saved", values: [{ value: 4 }] }, { name: "views", total_value: { value: 3000 } }] }))
      .toMatchObject({ reach: 900, saves: 4, shares: 0, views: 3000 });
    const ig = [{ id: "m1", permalink: "https://instagram.com/p/1", caption: "🍿 Kalki 2898 AD: worth it", timestamp: "2026-12-05T14:00:00Z" }, { id: "m2", permalink: "https://instagram.com/p/2", caption: "Other", timestamp: "2026-12-06T14:00:00Z" }];
    const r = matchPosts([{ id: 1, title: "Kalki 2898 AD", date: "2026-12-04" }, { id: 2, link: "https://instagram.com/p/2" }, { id: 3, title: "Kalki 2898 AD", date: "2026-11-01" }], ig);
    expect(r.map((x) => [x.draft.id, x.post.id])).toEqual([[1, "m1"], [2, "m2"]]);
  });

  describe("through the API", () => {
    let handler, image, db;
    const calls = [];
    let cookie = "";
    async function call(h, method, { query = {}, body } = {}) {
      const out = { headers: {} };
      const res = { setHeader(k, v) { out.headers[k] = v; if (k === "Set-Cookie") cookie = v.split(";")[0]; }, status(c) { out.status = c; return this; }, json(b) { out.body = JSON.parse(JSON.stringify(b)); return this; }, send(b) { out.sent = b; return this; }, end() { return this; } };
      await h({ method, query, body, headers: { cookie, host: "ledger.test" } }, res);
      return out;
    }
    beforeAll(async () => {
      vi.stubEnv("IG_ACCESS_TOKEN", "tok-AAAA12345678");
      vi.stubGlobal("fetch", async (url, opts = {}) => {
        const u = new URL(String(url));
        const params = opts.body ? Object.fromEntries(new URLSearchParams(opts.body)) : Object.fromEntries(u.searchParams);
        calls.push({ path: u.pathname, method: opts.method || "GET", params });
        const ok = (b) => ({ ok: true, status: 200, json: async () => b });
        if (u.pathname.endsWith("/me")) return ok({ user_id: "17841", username: "tejareviews", followers_count: 1234, media_count: 2 });
        if (u.pathname.endsWith("/me/media")) return ok({ data: [{ id: "m1", caption: "🍿 Alpha: worth the ticket.", permalink: "https://instagram.com/p/a", timestamp: new Date().toISOString(), like_count: 40, comments_count: 4 }] });
        if (u.pathname.endsWith("/m1/insights")) return ok({ data: [{ name: "reach", values: [{ value: 800 }] }, { name: "saved", values: [{ value: 6 }] }] });
        if (u.pathname.endsWith("/17841/media") && opts.method === "POST") return ok({ id: params.media_type === "CAROUSEL" ? "car" : `c${calls.length}` });
        if (u.pathname.endsWith("/17841/media_publish")) return ok({ id: "pub1" });
        if (u.pathname.endsWith("/pub1")) return ok({ permalink: "https://instagram.com/p/new", timestamp: "2026-12-14T13:30:00Z" });
        if (params.fields === "status_code") return ok({ status_code: "FINISHED" });
        if (u.pathname.endsWith("/refresh_access_token")) return ok({ access_token: "tok-NEW" });
        return { ok: false, status: 404, json: async () => ({ error: { message: "nope" } }) };
      });
      db = await import("../lib/db");
      ({ default: handler } = await import("../pages/api/data"));
      ({ default: image } = await import("../pages/api/ig-image"));
      await call(handler, "POST", { body: { type: "set-pin", pin: "1234" } });
    });
    afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

    it("status and sync fill in the matching draft and followers", async () => {
      expect((await call(handler, "GET", { query: { type: "ig-status" } })).body).toEqual({ connected: true, username: "tejareviews", followers: 1234, posts: 2 });
      const draft = (await call(handler, "POST", { body: { type: "life", kind: "review_post", date: new Date().toISOString().slice(0, 10), data: { title: "Alpha" } } })).body.item;
      const r = (await call(handler, "POST", { body: { type: "ig-sync" } })).body;
      expect(r).toMatchObject({ updated: 1, found: 1, followers: 1234 });
      const items = (await call(handler, "GET", { query: { type: "life", kinds: "review_post,followers" } })).body.items;
      const saved = JSON.parse(items.find((x) => x.id === draft.id).data);
      expect(saved).toMatchObject({ posted: true, igMediaId: "m1", reach: 800, saves: 6, likesN: 40, comments: 4, link: "https://instagram.com/p/a" });
      expect(items.filter((x) => x.kind === "followers").length).toBe(1);
      await call(handler, "POST", { body: { type: "ig-sync" } });
      expect((await call(handler, "GET", { query: { type: "life", kinds: "followers" } })).body.items.length).toBe(1); // once a day
    });
    it("images are public only by token, and gone after publishing", async () => {
      const jpg = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
      const up = (await call(handler, "POST", { body: { type: "ig-image", data: jpg } })).body;
      expect(up.url).toBe(`https://ledger.test/api/ig-image?t=${up.token}`);
      expect((await call(image, "GET", { query: { t: up.token } })).status).toBe(200);
      expect((await call(image, "GET", { query: { t: "f".repeat(48) } })).status).toBe(404);
      expect((await call(handler, "POST", { body: { type: "ig-image", data: "data:image/jpeg;base64,<script>" } })).status).toBe(400);
      const up2 = (await call(handler, "POST", { body: { type: "ig-image", data: jpg } })).body;
      calls.length = 0;
      const p = (await call(handler, "POST", { body: { type: "ig-publish", tokens: [up.token, up2.token], kind: "carousel", caption: "Hi" } })).body;
      expect(p).toMatchObject({ id: "pub1", permalink: "https://instagram.com/p/new" });
      const posts = calls.filter((c) => c.method === "POST");
      expect(posts.map((c) => c.params.is_carousel_item || c.params.media_type || c.params.creation_id)).toEqual(["true", "true", "CAROUSEL", "car"]);
      expect(posts[0].params.image_url).toBe(`https://ledger.test/api/ig-image?t=${up.token}`);
      expect((await call(image, "GET", { query: { t: up.token } })).status).toBe(404);
    });
    it("token: first run starts the clock, refresh after 50 days, a new env token wins", async () => {
      expect(await refreshTokenIfDue(Date.now())).toBe(false);
      expect(await refreshTokenIfDue(Date.now() + 51 * 86400000)).toBe(true);
      expect(JSON.parse(await db.getSetting("ig_token")).token).toBe("tok-NEW");
      calls.length = 0;
      await call(handler, "GET", { query: { type: "ig-status" } });
      expect(calls[0].params.access_token).toBe("tok-NEW");
      vi.stubEnv("IG_ACCESS_TOKEN", "tok-BBBB87654321");
      calls.length = 0;
      await call(handler, "GET", { query: { type: "ig-status" } });
      expect(calls[0].params.access_token).toBe("tok-BBBB87654321");
    });
    it("without a token nothing is called", async () => {
      vi.stubEnv("IG_ACCESS_TOKEN", "");
      calls.length = 0;
      expect((await call(handler, "GET", { query: { type: "ig-status" } })).body.connected).toBe(false);
      expect((await call(handler, "POST", { body: { type: "ig-sync" } })).status).toBe(400);
      expect(calls).toEqual([]);
    });
  });
});
