import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { createFakeNeon } from "./helpers/pgliteNeon";
import {
  reelFrame, parseBreakdown, breakdownString, breakdownLines, parsePairs, parseExpect, expectFromPosts, personRanking, pairIdeas,
  daysLeft, countdownText, hookIdeas, hookKind, withHook, tagsOf, withTags, crossPost, parseMix, contentMix, mondayOf, postingStreak,
  scoringHabits, habitsAsStats, shapeAudience, shapeStoryInsights, postReminders, dueAt, isDue, slugOk, slugFrom, publicPosts, bioLinks,
} from "../lib/channelMore";
import { formatSlides, formatCaption, statsSummary } from "../lib/channel";
import { slidesFor, caption, effectiveStyle, credits, posterSize, isPosterStyle } from "../lib/reviewCards";
import { cleanLifeData } from "../lib/life";

const fake = createFakeNeon();
vi.mock("@neondatabase/serverless", () => ({ neon: () => fake }));
vi.mock("../lib/push", () => ({ sendToUser: vi.fn(async () => ({ sent: 1 })) }));
const today = "2026-12-14"; // a Monday

describe("reel timing", () => {
  it("slides, zoom and the fade into the next one", () => {
    expect(reelFrame(0, 3)).toMatchObject({ index: 0, next: null, zoom: 1, done: false });
    expect(reelFrame(2.3, 3)).toMatchObject({ index: 0, next: 1 });
    expect(reelFrame(2.3, 3).mix).toBeCloseTo(0.5);
    expect(reelFrame(7.4, 3)).toMatchObject({ index: 2, next: null }); // no fade after the last slide
    expect(reelFrame(7.5, 3).done).toBe(true);
  });
});

describe("new formats", () => {
  it("rating breakdown round trip, in a fixed order", () => {
    const s = breakdownString({ music: 9, story: "7.5", visuals: "", acting: 11 });
    expect(s).toBe("story=7.5;music=9");
    expect(parseBreakdown(s).map((b) => [b.key, b.score])).toEqual([["story", 7.5], ["music", 9]]);
    expect(breakdownLines({ breakdown: s, half1: 8, half2: 6 })).toEqual(["Story: 7.5/10", "Music / BGM: 9/10", "First half: 8/10", "Second half: 6/10"]);
  });
  it("review carousel adds breakdown and spoiler slides; caption warns", () => {
    const r = { title: "A", likes: "x", breakdown: "story=8", spoiler: "He dies" };
    expect(slidesFor(r, "carousel").map((s) => s.kind)).toEqual(["cover", "breakdown", "list", "spoilerwarn", "spoiler", "end"]);
    expect(slidesFor(r, "feed").map((s) => s.kind)).toEqual(["cover"]);
    const c = caption({ ...r, verdict: "theatre", spoilerFree: true, half1: 8 });
    expect(c).toContain("⚠️ Spoilers on the last slides");
    expect(c).not.toContain("No spoilers");
    expect(c).toContain("First half: 8/10");
  });
  it("pairs, person rankings and expectations", () => {
    expect(parsePairs("Baahubali | RRR | same scale\nno pair\nA | B")).toEqual([{ liked: "Baahubali", watch: "RRR", why: "same scale" }, { liked: "A", watch: "B", why: "" }]);
    expect(formatSlides({ format: "pairs", items: "A | B\nC | D" }, "carousel").map((s) => s.kind)).toEqual(["pairs", "pair", "pair", "end"]);
    expect(formatSlides({ format: "person", items: "X\nY" }, "carousel")[2]).toMatchObject({ kind: "item", rank: 2 });
    expect(parseExpect("A | 9 | 6\nB | x | 7\nC")).toEqual([{ title: "A", expected: 9, got: 6 }, { title: "B", expected: null, got: 7 }]);
    expect(expectFromPosts([{ format: "predict", title: "A", predicted: 9, score: 6 }, { format: "predict", title: "B", predicted: 7, score: 7.5 }, { format: "predict", title: "C", predicted: 7 }]))
      .toBe("A | 9 | 6\nB | 7 | 7.5");
    const films = [{ tmdbId: 1, title: "Eega" }, { tmdbId: 2, title: "RRR" }, { tmdbId: 9, title: "Magadheera" }];
    expect(personRanking(films, [{ tmdbId: 2, title: "RRR", rating: 5, review: "huge" }, { tmdbId: 2, title: "RRR", rating: 3 }, { tmdbId: null, title: "eega", rating: 4 }, { tmdbId: 5, title: "Other", rating: 5 }]))
      .toEqual(["RRR | huge | 10", "eega |  | 8"]);
    expect(pairIdeas([{ tmdbId: 1, title: "A" }, { tmdbId: 2, title: "B" }], { 1: [{ tmdbId: 1 }, { tmdbId: 7, title: "Seen" }, { tmdbId: 8, title: "New" }], 2: [{ tmdbId: 8, title: "New" }] }, [1, 2, 7]))
      .toBe("A | New | ");
  });
  it("captions for the new formats", () => {
    expect(formatCaption({ format: "interval", title: "Devara", half1: 7, oneLine: "Solid build-up" })).toBe("⏸️ Devara: interval report\nFirst half: 7/10\nSolid build-up\n\nFull review after the second half 🍿");
    expect(formatCaption({ format: "series", title: "Farzi", season: "Season 1", score: 8, verdict: "stream", bestEp: "Ep 6" })).toContain("Best episode: Ep 6");
    expect(formatCaption({ format: "countdown", title: "Kalki", releaseOn: "2026-12-17", today })).toMatch(/^⏳ Kalki: 3 days to go/);
    expect(formatCaption({ format: "person", person: "Rajamouli", items: "RRR | | 10" })).toMatch(/^🎭 Every Rajamouli film I've seen, ranked\n\n1\. RRR \(10\/10\)/);
    expect(formatCaption({ format: "expect", items: "A | 9 | 6" })).toContain("• A: 9/10 → 6/10");
  });
  it("countdown words", () => {
    expect(daysLeft("2026-12-15", today)).toBe(1);
    expect([countdownText(5), countdownText(1), countdownText(0), countdownText(-2), countdownText(3, "te")]).toEqual(["5 days to go", "Tomorrow", "Today", "Out now", "3 రోజుల్లో"]);
    expect(countdownText(null)).toBe("");
  });
});

describe("posters", () => {
  it("full poster: credited, off in commercial mode, bigger image", () => {
    expect(isPosterStyle("fullposter")).toBe(true);
    expect(effectiveStyle("fullposter", { commercial: true })).toBe("text");
    expect(effectiveStyle("fullposter", {})).toBe("fullposter");
    expect(credits({ style: "fullposter" })).toBe("Poster © its studio");
    expect(posterSize("https://image.tmdb.org/t/p/w342/a.jpg", "fullposter")).toBe("https://image.tmdb.org/t/p/w780/a.jpg");
    expect(posterSize("https://image.tmdb.org/t/p/w342/a.jpg", "poster")).toBe("https://image.tmdb.org/t/p/w342/a.jpg");
    expect(cleanLifeData("review_post", { style: "fullposter" })).toEqual({ style: "fullposter" });
  });
});

describe("captions", () => {
  it("hooks: ideas, kinds, and swapping the first line", () => {
    expect(hookIdeas({ title: "Kalki", score: 8 })[1]).toBe("8/10. Here's why.");
    expect(hookIdeas({ title: "Kalki" }, "te")).toHaveLength(4);
    expect(["Is it worth it? 🤔", "8/10. Here's why.", "3 things nobody tells you", "Kalki surprised me.", "Big film.", ""].map(hookKind))
      .toEqual(["Question", "Score first", "Number", "Curiosity", "Statement", null]);
    expect(withHook("line one\nline two", " New hook ")).toBe("New hook\nline two");
    expect(withHook("a\nb", "")).toBe("a\nb");
  });
  it("hashtag sets replace the closing tags", () => {
    expect(tagsOf("#Telugu, tollywood #telugu  #Movie-Review")).toEqual(["#Telugu", "#tollywood", "#MovieReview"]);
    expect(withTags("Body\n\n#A #B", ["#X"])).toBe("Body\n\n#X");
    expect(withTags("Body\n\nNo tags here", ["#X"])).toBe("Body\n\nNo tags here\n\n#X");
    expect(withTags("Body", [])).toBe("Body");
  });
  it("other apps", () => {
    const text = "🍿 Kalki: worth the ticket.\n⭐ Score: 8/10\n\nGreat visuals\n\n#MovieReview #Kalki #Telugu";
    const x = crossPost(text, "x", { handle: "teja" });
    expect(x.length).toBeLessThanOrEqual(280);
    expect(x).toMatch(/#MovieReview #Kalki$/);
    expect(crossPost(text, "whatsapp", { handle: "teja" })).toMatch(/^\*🍿 Kalki: worth the ticket\.\*\n/);
    expect(crossPost(text, "whatsapp", { handle: "teja" })).toMatch(/More on Instagram: @teja$/);
    expect(crossPost("x".repeat(900), "threads").length).toBeLessThanOrEqual(500);
    expect(crossPost(text, "youtube", { link: "https://instagram.com/p/1" })).not.toContain("#");
  });
});

describe("rhythm and habits", () => {
  const posted = (on, format = "review") => ({ posted: true, postedOn: on, format });
  it("content mix against targets", () => {
    expect(parseMix("review=50, list=20; bad=x;poll=0")).toEqual({ review: 50, list: 20 });
    const m = contentMix([posted("2026-12-01"), posted("2026-12-02"), posted("2026-12-03"), posted("2026-12-05", "poll"), posted("2026-11-30", "list")], { review: 50, list: 20 }, "2026-12", { list: "Top list" });
    expect(m.total).toBe(4);
    expect(m.rows.map((r) => [r.format, r.count, r.pct, r.target])).toEqual([["review", 3, 75, 50], ["list", 0, 0, 20], ["poll", 1, 25, null]]);
    expect(m.nudge).toBe("More top list posts: 0% so far, you wanted 20%.");
  });
  it("weekly streak: the week in progress doesn't break it, one freeze per 4 weeks", () => {
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    const ps = ["2026-12-08", "2026-12-10", "2026-11-24", "2026-11-26", "2026-11-17", "2026-11-18"].map((d) => posted(d));
    // weeks: Dec 7 ✓, Nov 30 ✗ (frozen), Nov 23 ✓, Nov 16 ✓
    expect(postingStreak(ps, 2, today)).toEqual({ weeks: 3, thisWeek: 0, target: 2, left: 2, frozen: 1 });
    expect(postingStreak([...ps, posted("2026-12-14"), posted("2026-12-15")], 2, "2026-12-16")).toMatchObject({ weeks: 4, left: 0 });
    // Two misses within four weeks end it.
    expect(postingStreak([posted("2026-12-08"), posted("2026-12-09"), posted("2026-11-10"), posted("2026-11-11")], 2, today).weeks).toBe(1);
    expect(postingStreak(ps, 0, today)).toBe(null);
  });
  it("scoring habits", () => {
    const p = (title, score) => ({ format: "review", title, score });
    expect(scoringHabits([p("A", 8), p("B", 9)])).toBe(null);
    const h = scoringHabits([p("A", 8), p("B", 9), p("C", 6), p("a", 2), { format: "list", title: "D", score: 3 }], { a: 7, b: 7.5, c: 6.5 });
    expect(h).toMatchObject({ count: 3, average: 7.7, compared: 3, vsCrowd: 0.7 });
    expect(h.kinder.title).toBe("B");
    expect(h.buckets.map((b) => b.count)).toEqual([0, 0, 1, 2]);
    expect(habitsAsStats(h)).toContain("Vs TMDB users | +0.7");
  });
});

describe("Instagram shapes, reminders and the public page", () => {
  it("audience and story insights", () => {
    const a = shapeAudience({ data: [{ total_value: { breakdowns: [{ results: [{ dimension_values: ["18-24"], value: 30 }, { dimension_values: ["25-34"], value: 70 }] }] } }] });
    expect(a).toEqual([{ key: "25-34", value: 70, pct: 70 }, { key: "18-24", value: 30, pct: 30 }]);
    expect(shapeAudience({})).toEqual([]);
    expect(shapeStoryInsights({ data: [{ name: "reach", values: [{ value: 120 }] }, { name: "replies", total_value: { value: 3 } }] })).toMatchObject({ reach: 120, replies: 3, shares: 0 });
  });
  it("reminders: planned today, and yesterday's film without a post", () => {
    const r = postReminders([{ id: 1, title: "Kalki", planOn: today }, { id: 2, title: "Auto", planOn: today, autoPost: true }, { id: 3, title: "Seen", posted: true }],
      [{ title: "Devara", date: "2026-12-13", rating: 4 }, { title: "Seen", date: "2026-12-13", rating: 5 }, { title: "Unrated", date: "2026-12-13", rating: 0 }], today);
    expect(r.map((x) => x.key)).toEqual(["plan:1", "fresh:Devara"]);
  });
  it("scheduled posts are due at their India time (18:00 by default)", () => {
    expect(new Date(dueAt({ planOn: today, planTime: "19:30" })).toISOString()).toBe("2026-12-14T14:00:00.000Z");
    expect(new Date(dueAt({ planOn: today })).toISOString()).toBe("2026-12-14T12:30:00.000Z");
    const p = { autoPost: true, igTokens: "a", planOn: today, planTime: "19:30" };
    expect(isDue(p, Date.parse("2026-12-14T13:59:00Z"))).toBe(false);
    expect(isDue(p, Date.parse("2026-12-14T14:00:00Z"))).toBe(true);
    expect(isDue({ ...p, posted: true }, Date.parse("2026-12-15T00:00:00Z"))).toBe(false);
  });
  it("public page: only public posted posts, safe links", () => {
    expect([slugOk("teja.reviews"), slugOk("Te"), slugOk("ab"), slugOk("a b c")]).toEqual([true, false, false, false]);
    expect(slugFrom("@Teja Reviews!")).toBe("tejareviews");
    const out = publicPosts([{ posted: true, public: true, title: "A", link: "javascript:alert(1)", reach: 5, paidBrand: "X" }, { posted: true, title: "B" }, { public: true, title: "C" }]);
    expect(out).toEqual([{ title: "A", format: "review", verdict: null, score: null, oneLine: "", link: "", on: "" }]);
    expect(bioLinks("YouTube | https://youtube.com/@x\nBad | javascript:x\nNo url")).toEqual([{ label: "YouTube", url: "https://youtube.com/@x" }]);
  });
  it("saved data is cleaned", () => {
    expect(cleanLifeData("review_post", { format: "pairs", igKind: "reel", planTime: "25:00", autoPost: "true", breakdown: "story=8" })).toEqual({ format: "pairs", igKind: "reel", autoPost: true, breakdown: "story=8" });
    expect(cleanLifeData("ig_brand", { slug: "teja", weeklyTarget: 40, pageOn: true })).toEqual({ slug: "teja", weeklyTarget: 21, pageOn: true });
    expect(() => cleanLifeData("collab", { name: "x" })).toThrow();
    expect(statsSummary([{ posted: true, reach: 10, likesN: 1, hook: "Why?", tagSet: "te", reel: true }]).groups.map((g) => g.group)).toEqual(expect.arrayContaining(["Hook", "Hashtags", "Type"]));
  });
});

describe("through the API", () => {
  let handler, image, channel, cronIg, db, sched;
  const calls = [];
  let cookie = "";
  let status = "FINISHED";
  async function call(h, method, { query = {}, body, headers = {} } = {}) {
    const out = { headers: {} };
    const res = { setHeader(k, v) { out.headers[k] = v; if (k === "Set-Cookie") cookie = v.split(";")[0]; }, status(c) { out.status = c; return this; }, json(b) { out.body = JSON.parse(JSON.stringify(b)); return this; }, send(b) { out.sent = b; return this; }, end() { return this; } };
    await h({ method, query, body, headers: { cookie, host: "ledger.test", ...headers } }, res);
    return out;
  }
  beforeAll(async () => {
    vi.stubEnv("IG_ACCESS_TOKEN", "tok-AAAA12345678");
    vi.stubEnv("WATER_NOTIFY_SECRET", "s3cret");
    vi.stubEnv("TMDB_API_KEY", "tmdbkey");
    vi.stubGlobal("fetch", async (url, opts = {}) => {
      const u = new URL(String(url));
      const params = opts.body ? Object.fromEntries(new URLSearchParams(opts.body)) : Object.fromEntries(u.searchParams);
      calls.push({ path: u.pathname, method: opts.method || "GET", params });
      const ok = (b) => ({ ok: true, status: 200, json: async () => b });
      if (u.pathname.endsWith("/search/movie")) return ok({ results: params.query === "RRR" ? [{ id: 2, title: "RRR Behind", poster_path: "/x.jpg", popularity: 99 }, { id: 1, title: "RRR", poster_path: "/rrr.jpg", popularity: 5 }] : [] });
      if (u.pathname.endsWith("/search/tv")) return ok({ results: [{ id: 3, name: "Farzi", poster_path: "/f.jpg" }] });
      if (u.pathname.endsWith("/movie/1/images")) return ok({ posters: [{ file_path: "/en.jpg", iso_639_1: "en", vote_count: 50 }, { file_path: "/te.jpg", iso_639_1: "te", vote_count: 1 }, { file_path: "/none.jpg", iso_639_1: null, vote_count: 99 }], backdrops: [{ file_path: "/b1.jpg", iso_639_1: "en", vote_count: 9 }, { file_path: "/b0.jpg", iso_639_1: null, vote_count: 1 }] });
      if (u.pathname.endsWith("/me")) return ok({ user_id: "17841", username: "tejareviews", followers_count: 1234, media_count: 2 });
      if (u.pathname.endsWith("/me/media")) return ok({ data: [{ id: "m1", caption: "🍿 Alpha: worth it\nmore", permalink: "https://instagram.com/p/a", timestamp: "2026-12-10T10:00:00Z" }] });
      if (u.pathname.endsWith("/m1/comments")) return ok({ data: [
        { id: "900001", text: "Loved it!", username: "ravi", timestamp: "2026-12-11T10:00:00Z", replies: { data: [{ text: "Thanks", username: "tejareviews" }] } },
        { id: "900002", text: "Review Devara?", username: "priya", timestamp: "2026-12-12T10:00:00Z" },
        { id: "900003", text: "my own", username: "tejareviews", timestamp: "2026-12-12T11:00:00Z" },
      ] });
      if (u.pathname.endsWith("/900002/replies")) return ok({ id: "r1" });
      if (u.pathname.endsWith("/17841/insights")) return ok({ data: [{ total_value: { breakdowns: [{ results: [{ dimension_values: [params.breakdown === "gender" ? "F" : "x"], value: 5 }] }] } }] });
      if (u.pathname.endsWith("/me/stories")) return ok({ data: [{ id: "st1", permalink: "https://instagram.com/s/1", timestamp: "2026-12-14T05:00:00Z" }] });
      if (u.pathname.endsWith("/st1/insights")) return ok({ data: [{ name: "reach", values: [{ value: 321 }] }, { name: "replies", values: [{ value: 2 }] }] });
      if (u.pathname.endsWith("/17841/media") && opts.method === "POST") return ok({ id: params.media_type === "REELS" ? "55555" : "66666" });
      if (u.pathname.endsWith("/17841/media_publish")) return ok({ id: "pub9" });
      if (u.pathname.endsWith("/pub9")) return ok({ permalink: "https://instagram.com/p/new", timestamp: "2026-12-14T13:30:00Z" });
      if (params.fields === "status_code") return ok({ status_code: status });
      return { ok: false, status: 404, json: async () => ({ error: { message: "nope" } }) };
    });
    db = await import("../lib/db");
    sched = await import("../lib/igSchedule");
    ({ default: handler } = await import("../pages/api/data"));
    ({ default: image } = await import("../pages/api/ig-image"));
    ({ default: channel } = await import("../pages/api/channel"));
    ({ default: cronIg } = await import("../pages/api/cron-ig"));
    await call(handler, "POST", { body: { type: "set-pin", pin: "1234" } });
  });
  afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("posters by title: exact title first, series too", async () => {
    expect((await call(handler, "GET", { query: { type: "posters", titles: "RRR\nNothing Here\nRRR" } })).body.posters).toEqual({ rrr: "https://image.tmdb.org/t/p/w342/rrr.jpg" });
    expect((await call(handler, "GET", { query: { type: "posters", titles: "Farzi", tv: "1" } })).body.posters).toEqual({ farzi: "https://image.tmdb.org/t/p/w342/f.jpg" });
  });

  it("poster picker: Telugu posters first, text-free stills first, by title or id", async () => {
    const d = (await call(handler, "GET", { query: { type: "poster-options", title: "RRR" } })).body;
    expect(d.id).toBe(1);
    expect(d.posters.map((p) => p.lang)).toEqual(["te", "en", ""]);
    expect(d.posters[0]).toEqual({ url: "https://image.tmdb.org/t/p/w342/te.jpg", thumb: "https://image.tmdb.org/t/p/w154/te.jpg", lang: "te" });
    expect(d.backdrops.map((p) => p.url)).toEqual(["https://image.tmdb.org/t/p/w780/b0.jpg", "https://image.tmdb.org/t/p/w780/b1.jpg"]);
    expect((await call(handler, "GET", { query: { type: "poster-options", id: "1" } })).body.posters.length).toBe(3);
    expect((await call(handler, "GET", { query: { type: "poster-options", title: "Nothing Here" } })).body).toEqual({ posters: [], backdrops: [] });
    expect(cleanLifeData("review_post", { posterPick: "https://image.tmdb.org/t/p/w342/te.jpg", posterOwn: true, posterLayout: "framed" })).toMatchObject({ posterOwn: true, posterLayout: "framed" });
  });

  it("a Reel uploads in pieces, waits for processing, then publishes", async () => {
    const big = "A".repeat(2_800_000), rest = "QUJD";
    const up = (await call(handler, "POST", { body: { type: "ig-image", mime: "video/mp4", data: big } })).body;
    expect((await call(handler, "POST", { body: { type: "ig-image-append", token: up.token, data: rest } })).status).toBe(200);
    expect((await call(handler, "POST", { body: { type: "ig-image-append", token: "f".repeat(48), data: rest } })).status).toBe(400);
    const got = await call(image, "GET", { query: { t: up.token } });
    expect(got.headers["Content-Type"]).toBe("video/mp4");
    expect(got.sent.length).toBe((big.length + rest.length) * 3 / 4);
    status = "IN_PROGRESS";
    const p = (await call(handler, "POST", { body: { type: "ig-publish", kind: "reel", tokens: [up.token], caption: "Hi" } })).body;
    expect(p).toEqual({ pending: "55555" });
    expect(calls.find((c) => c.params.media_type === "REELS").params).toMatchObject({ video_url: `https://ledger.test/api/ig-image?t=${up.token}`, share_to_feed: "true", caption: "Hi" });
    expect((await call(handler, "POST", { body: { type: "ig-publish-check", container: "55555", tokens: [up.token] } })).body).toEqual({ pending: "55555" });
    status = "FINISHED";
    expect((await call(handler, "POST", { body: { type: "ig-publish-check", container: "55555", tokens: [up.token] } })).body).toMatchObject({ id: "pub9", permalink: "https://instagram.com/p/new" });
    expect((await call(image, "GET", { query: { t: up.token } })).status).toBe(404);
  });

  it("a scheduled post goes out on the first run after its time, once", async () => {
    const item = (await call(handler, "POST", { body: { type: "life", kind: "review_post", date: today, data: { title: "Kalki", format: "review" } } })).body.item;
    const up = (await call(handler, "POST", { body: { type: "ig-image", data: "data:image/jpeg;base64,/9j/4AAQ", keep: true } })).body;
    expect((await call(handler, "POST", { body: { type: "ig-schedule", id: item.id, tokens: [up.token], kind: "feed", caption: "Cap", planOn: "2026-12-14", planTime: "19:30" } })).status).toBe(200);
    const before = Date.parse("2026-12-14T13:00:00Z"), after = Date.parse("2026-12-14T14:05:00Z");
    expect((await sched.runScheduledPosts("ledger.test", before)).done).toEqual([]);
    status = "IN_PROGRESS";
    expect((await sched.runScheduledPosts("ledger.test", after)).done).toEqual([{ id: item.id, waiting: true }]);
    status = "FINISHED";
    calls.length = 0;
    expect((await sched.runScheduledPosts("ledger.test", after + 600000)).done).toEqual([{ id: item.id, posted: true }]);
    expect(calls.filter((c) => c.params.image_url).length).toBe(0); // the container from the first run was reused
    const saved = JSON.parse((await db.listLife(1, ["review_post"])).find((x) => x.id === item.id).data);
    expect(saved).toMatchObject({ posted: true, igMediaId: "pub9", autoPost: false, postedOn: "2026-12-14", postedTime: "19:00" });
    expect(saved.igTokens).toBeUndefined();
    expect((await call(image, "GET", { query: { t: up.token } })).status).toBe(404);
    expect((await sched.runScheduledPosts("ledger.test", after + 1200000)).done).toEqual([]);
  });

  it("a failed scheduled post stops and says why; unschedule clears it", async () => {
    const item = (await call(handler, "POST", { body: { type: "life", kind: "review_post", date: today, data: { title: "Bad" } } })).body.item;
    const up = (await call(handler, "POST", { body: { type: "ig-image", data: "data:image/jpeg;base64,/9j/4AAQ", keep: true } })).body;
    await call(handler, "POST", { body: { type: "ig-schedule", id: item.id, tokens: [up.token], kind: "feed", caption: "Cap", planOn: "2026-12-14", planTime: "10:00" } });
    status = "ERROR";
    expect((await sched.runScheduledPosts("ledger.test", Date.parse("2026-12-14T06:00:00Z"))).done[0].error).toMatch(/couldn't process/);
    status = "FINISHED";
    const saved = JSON.parse((await db.listLife(1, ["review_post"])).find((x) => x.id === item.id).data);
    expect(saved).toMatchObject({ autoPost: false, autoError: "Instagram couldn't process the media" });
    await call(handler, "POST", { body: { type: "ig-unschedule", id: item.id } });
    expect((await call(image, "GET", { query: { t: up.token } })).status).toBe(404);
    expect((await call(handler, "POST", { body: { type: "ig-schedule", id: 99999, tokens: [up.token], planOn: today } })).status).toBe(404);
  });

  it("the scheduler endpoint needs its secret; it also saves Story stats", async () => {
    expect((await call(cronIg, "GET", { query: { secret: "nope" } })).status).toBe(401);
    const r = await call(cronIg, "GET", { query: { secret: "s3cret" } });
    expect(r.body).toMatchObject({ ok: true, stories: 1 });
    await call(cronIg, "GET", { query: { secret: "s3cret" } });
    const st = (await db.listLife(1, ["story_stat"])).map((x) => JSON.parse(x.data));
    expect(st).toEqual([expect.objectContaining({ igId: "st1", reach: 321, replies: 2, time: "10:30" })]); // updated, not doubled
  });

  it("comments inbox, replies, audience", async () => {
    const c = (await call(handler, "GET", { query: { type: "ig-comments" } })).body.comments;
    expect(c.map((x) => [x.username, x.answered])).toEqual([["priya", false], ["ravi", true]]);
    expect(c[0].post.title).toBe("🍿 Alpha: worth it");
    expect((await call(handler, "POST", { body: { type: "ig-reply", id: "900002", message: "Soon!" } })).status).toBe(200);
    expect(calls.find((x) => x.path.endsWith("/900002/replies")).params.message).toBe("Soon!");
    expect((await call(handler, "POST", { body: { type: "ig-reply", id: "../x", message: "x" } })).status).toBe(400);
    const a = (await call(handler, "GET", { query: { type: "ig-audience" } })).body;
    expect(a.gender).toEqual([{ key: "F", value: 5, pct: 100 }]);
    calls.length = 0;
    await call(handler, "GET", { query: { type: "ig-audience" } });
    expect(calls.length).toBe(0); // cached
  });

  it("public pages show only what's switched on; requests land in the list", async () => {
    expect((await call(channel, "GET", { query: { slug: "tejareviews" } })).status).toBe(404);
    const brand = (await call(handler, "POST", { body: { type: "life", kind: "ig_brand", data: { handle: "tejareviews", slug: "tejareviews", pageOn: true, kitOn: false, links: "YouTube | https://youtube.com/@t", rates: "Post: ₹3,000" } } })).body.item;
    await call(handler, "POST", { body: { type: "life", kind: "review_post", date: today, data: { title: "Public one", posted: true, public: true, postedOn: today, reach: 500, likesN: 40, link: "https://instagram.com/p/z", paidBrand: "Secret" } } });
    await call(handler, "POST", { body: { type: "life", kind: "review_post", date: today, data: { title: "Private one", posted: true, postedOn: today } } });
    const page = (await call(channel, "GET", { query: { slug: "TejaReviews" } })).body;
    expect(page.posts.map((p) => p.title)).toEqual(["Public one"]);
    expect(JSON.stringify(page)).not.toContain("Secret");
    expect(page.links).toEqual([{ label: "YouTube", url: "https://youtube.com/@t" }]);
    expect((await call(channel, "GET", { query: { slug: "tejareviews", kit: "1" } })).status).toBe(404); // kit is off
    await call(handler, "POST", { body: { type: "life", kind: "ig_brand", id: brand.id, data: { handle: "tejareviews", slug: "tejareviews", pageOn: true, kitOn: true, rates: "Post: ₹3,000" } } });
    const kit = (await call(channel, "GET", { query: { slug: "tejareviews", kit: "1" } })).body;
    expect(kit.rates).toEqual([]); // rates only when you say so
    expect(kit.top.map((p) => p.title)).toContain("Private one"); // numbers only, no captions
    expect(kit.audience.gender[0].key).toBe("F");
    expect((await call(channel, "POST", { body: { slug: "tejareviews", title: "Devara", name: "@ravi<script>" } })).status).toBe(201);
    await call(channel, "POST", { body: { slug: "tejareviews", title: "devara", name: "priya" } });
    expect((await call(channel, "POST", { body: { slug: "tejareviews", title: "Bot", website: "spam" } })).status).toBe(201);
    const reqs = (await db.listLife(1, ["request"])).map((x) => JSON.parse(x.data));
    expect(reqs).toEqual([{ title: "Devara", count: 2, names: "@raviscript, priya" }]);
  });

  it("a page address belongs to one person", async () => {
    expect((await call(handler, "POST", { body: { type: "life", kind: "ig_brand", data: { slug: "Bad Slug!" } } })).status).toBe(400);
    const r = await call(handler, "POST", { body: { type: "invite" } });
    const code = r.body.invite.code;
    cookie = "";
    await call(handler, "POST", { body: { type: "join", code, name: "Other", pin: "5678" } });
    const taken = await call(handler, "POST", { body: { type: "life", kind: "ig_brand", data: { slug: "tejareviews" } } });
    expect(taken.status).toBe(400);
    expect(taken.body.error).toBe("That page address is taken");
  });
});
