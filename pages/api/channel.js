// Public link-in-bio page and media kit (/c/<address>, /c/<address>/kit).
// No sign-in: it only shows what the channel owner switched on, and posts
// they marked public. Followers can ask for a review (a few per day).
import * as db from "../../lib/db";
import { mapLife } from "../../lib/life";
import { publicPosts, bioLinks, slugOk } from "../../lib/channelMore";
import { statsSummary, followerTrend, engagement } from "../../lib/channel";
import { localDateParts } from "../../lib/dates";

const err = (res, msg, status = 400) => res.status(status).json({ error: msg });
const REQUESTS_PER_DAY = 30;

export default async function handler(req, res) {
  try {
    const slug = String((req.method === "GET" ? req.query.slug : req.body?.slug) || "").toLowerCase();
    if (!slugOk(slug)) return err(res, "Page not found", 404);
    const found = await db.findBrandBySlug(slug);
    const kit = req.method === "GET" && req.query.kit === "1";
    if (!found || !(kit ? found.brand.kitOn : found.brand.pageOn)) return err(res, "Page not found", 404);
    const { uid, brand } = found;
    res.setHeader("Cache-Control", "no-store");

    if (req.method === "GET") {
      const items = (await db.listLife(uid, ["review_post", "followers"])).map(mapLife);
      const posts = items.filter((x) => x.kind === "review_post");
      const head = { handle: brand.handle || "", niche: brand.niche || "", accent: /^#[0-9a-f]{6}$/i.test(brand.accent || "") ? brand.accent : "#F5B301", bg: /^#[0-9a-f]{6}$/i.test(brand.bg || "") ? brand.bg : "#14161F", kitOn: !!brand.kitOn, pageOn: !!brand.pageOn };
      if (!kit) return res.status(200).json({ ...head, bio: brand.bio || "", links: bioLinks(brand.links), posts: publicPosts(posts) });
      // Media kit: numbers only, never captions of unposted drafts or money.
      const today = localDateParts().iso;
      const f = followerTrend(items.filter((x) => x.kind === "followers"), today);
      const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
      const s = statsSummary(posts.filter((p) => (p.postedOn || "") >= since));
      const top = posts.filter((p) => p.posted && (p.postedOn || "") >= since).sort((a, b) => engagement(b) - engagement(a)).slice(0, 3)
        .map((p) => ({ title: p.title || p.heading || "", reach: p.reach || 0, engagement: engagement(p), link: /^https:\/\/(www\.)?instagram\.com\//.test(p.link || "") ? p.link : "" }));
      const aud = JSON.parse((await db.getSetting("ig_audience")) || "null");
      const owner = (await db.listUsers()).find((u) => u.is_owner);
      return res.status(200).json({
        ...head, email: brand.email || "", rates: brand.kitRates ? String(brand.rates || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8) : [],
        followers: f?.now ?? null, monthGrowth: f?.month ?? null,
        last90: s ? { posts: s.posts, avgReach: s.avgReach, engagementRate: s.engagementRate } : null, top,
        audience: aud && owner?.id === uid ? { age: (aud.age || []).slice(0, 4), gender: aud.gender || [], city: (aud.city || []).slice(0, 4) } : null,
        updated: today,
      });
    }

    if (req.method === "POST") {
      const b = req.body || {};
      if (b.website) return res.status(201).json({ ok: true }); // a bot filled the hidden field
      const title = String(b.title || "").trim().slice(0, 120);
      const name = String(b.name || "").trim().replace(/[^\p{L}\p{N}@._ ]/gu, "").slice(0, 40);
      if (title.length < 2) return err(res, "Which film?");
      const key = `bio_requests:${uid}:${localDateParts().iso}`;
      const n = parseInt((await db.getSetting(key)) || "0", 10);
      if (n >= REQUESTS_PER_DAY) return err(res, "Lots of requests today. Try tomorrow!", 429);
      await db.setSetting(key, String(n + 1));
      const reqs = (await db.listLife(uid, ["request"])).map(mapLife);
      const was = reqs.find((x) => !x.done && x.title.toLowerCase() === title.toLowerCase());
      const names = [was?.names, name].filter(Boolean).join(", ").slice(0, 500);
      await db.saveLife(uid, was?.id || null, { kind: "request", date: was?.date || localDateParts().iso, data: { title: was?.title || title, count: (was?.count || 0) + 1, names } });
      return res.status(201).json({ ok: true });
    }
    return err(res, "Method not allowed", 405);
  } catch (e) {
    console.error("[api/channel]", e);
    return res.status(500).json({ error: "Server error" });
  }
}
