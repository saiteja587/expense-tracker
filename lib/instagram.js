// Instagram (Instagram API with Instagram Login, graph.instagram.com):
// post stats, follower count, and publishing. Server only. Needs a
// Business/Creator account and a long-lived token in IG_ACCESS_TOKEN.
// The token lasts 60 days; the daily job refreshes it and keeps the newest
// copy in app_settings (server-side only, never sent to the browser).
import { getSetting, setSetting } from "./db";
import { shapeAudience, shapeStoryInsights } from "./channelMore";

const API = "https://graph.instagram.com/v22.0";
const DAY = 86400000;
export const igConfigured = () => !!process.env.IG_ACCESS_TOKEN;

async function token() {
  const saved = JSON.parse((await getSetting("ig_token").catch(() => null)) || "null");
  // A refreshed token wins, unless the env one was replaced since (a new account or token).
  if (saved?.token && saved.from === tail(process.env.IG_ACCESS_TOKEN)) return saved.token;
  return process.env.IG_ACCESS_TOKEN;
}
const tail = (t) => String(t || "").slice(-8);

async function call(path, { method = "GET", params = {} } = {}) {
  const url = new URL(path.startsWith("http") ? path : `${API}${path}`);
  const body = new URLSearchParams({ ...params, access_token: await token() });
  const r = method === "GET" ? await fetch(`${url}${url.search ? "&" : "?"}${body}`) : await fetch(url, { method, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw Object.assign(new Error(j.error?.message || `Instagram ${r.status}`), { status: r.status === 400 ? 400 : 502 });
  return j;
}

export async function account() {
  return call("/me", { params: { fields: "user_id,username,followers_count,media_count" } });
}

// Reach, saves, shares and views per post. If a metric isn't offered for a
// post type, fall back to the counts on the post itself.
const METRICS = "reach,saved,shares,views,likes,comments";
export function shapeInsights(j) {
  const out = {};
  for (const m of j?.data || []) out[m.name] = m.values?.[0]?.value ?? m.total_value?.value ?? 0;
  return { reach: out.reach || 0, saves: out.saved || 0, shares: out.shares || 0, views: out.views || 0, likes: out.likes, comments: out.comments };
}
export async function recentPosts(limit = 25) {
  const media = (await call("/me/media", { params: { fields: "id,caption,media_type,permalink,timestamp,like_count,comments_count", limit: String(limit) } })).data || [];
  const out = [];
  for (const m of media) {
    let ins = {};
    try { ins = shapeInsights(await call(`/${m.id}/insights`, { params: { metric: METRICS } })); } catch { /* not available for this post */ }
    out.push({
      id: m.id, permalink: m.permalink, caption: m.caption || "", timestamp: m.timestamp, type: m.media_type,
      likes: ins.likes ?? m.like_count ?? 0, comments: ins.comments ?? m.comments_count ?? 0, reach: ins.reach || 0, saves: ins.saves || 0, shares: ins.shares || 0, views: ins.views || 0,
    });
  }
  return out;
}

// Publish images that Instagram can fetch from a public URL. kind: feed | story | carousel.
async function waitReady(id) {
  for (let i = 0; i < 10; i++) {
    const s = await call(`/${id}`, { params: { fields: "status_code" } });
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw Object.assign(new Error("Instagram couldn't process the image"), { status: 502 });
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw Object.assign(new Error("Instagram is still processing; try again in a minute"), { status: 502 });
}
// Step 1: hand Instagram the media. kind: feed | story | carousel | reel.
// Videos (reels) take a while to process, so callers check back later.
export async function createContainer({ urls, caption, kind }) {
  const me = await account();
  const uid = me.user_id;
  if (kind === "carousel" && urls.length > 1) {
    const children = [];
    for (const u of urls.slice(0, 10)) children.push((await call(`/${uid}/media`, { method: "POST", params: { image_url: u, is_carousel_item: "true" } })).id);
    for (const c of children) await waitReady(c);
    return (await call(`/${uid}/media`, { method: "POST", params: { media_type: "CAROUSEL", children: children.join(","), caption } })).id;
  }
  if (kind === "reel") return (await call(`/${uid}/media`, { method: "POST", params: { media_type: "REELS", video_url: urls[0], caption, share_to_feed: "true" } })).id;
  if (kind === "story") return (await call(`/${uid}/media`, { method: "POST", params: { image_url: urls[0], media_type: "STORIES" } })).id;
  return (await call(`/${uid}/media`, { method: "POST", params: { image_url: urls[0], caption } })).id;
}
// "FINISHED", "IN_PROGRESS", "ERROR", "EXPIRED" or "PUBLISHED".
export async function containerStatus(id) {
  return (await call(`/${id}`, { params: { fields: "status_code" } })).status_code || "IN_PROGRESS";
}
// Step 2: publish a finished container.
export async function publishContainer(creation) {
  const me = await account();
  const id = (await call(`/${me.user_id}/media_publish`, { method: "POST", params: { creation_id: creation } })).id;
  const post = await call(`/${id}`, { params: { fields: "permalink,timestamp" } }).catch(() => ({}));
  return { id, permalink: post.permalink || "", timestamp: post.timestamp || new Date().toISOString() };
}
export async function publish({ urls, caption, kind }) {
  const creation = await createContainer({ urls, caption, kind });
  await waitReady(creation);
  return publishContainer(creation);
}

// ---- Comments (needs instagram_business_manage_comments) -----------------------------
// Comments on your latest posts, newest first, marking ones you've answered.
export async function recentComments(posts = 8) {
  const me = await account();
  const media = (await call("/me/media", { params: { fields: "id,caption,permalink,timestamp", limit: String(posts) } })).data || [];
  const out = [];
  for (const m of media) {
    let cs = [];
    try { cs = (await call(`/${m.id}/comments`, { params: { fields: "id,text,username,timestamp,like_count,replies{id,text,username,timestamp}", limit: "50" } })).data || []; } catch { /* comments off for this post */ }
    for (const c of cs) {
      if (c.username === me.username) continue;
      const replies = c.replies?.data || [];
      out.push({ id: c.id, text: c.text || "", username: c.username || "", timestamp: c.timestamp, likes: c.like_count || 0, post: { id: m.id, title: String(m.caption || "").split("\n")[0].slice(0, 80), link: m.permalink }, answered: replies.some((r) => r.username === me.username), replies: replies.map((r) => ({ text: r.text, username: r.username })) });
    }
  }
  return out.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
}
export async function replyToComment(id, message) {
  return call(`/${id}/replies`, { method: "POST", params: { message } });
}

// ---- Audience (Instagram gives it to accounts with 100+ followers) -------------------
export async function audience() {
  const me = await account();
  const one = async (breakdown) => {
    try { return shapeAudience(await call(`/${me.user_id}/insights`, { params: { metric: "follower_demographics", period: "lifetime", metric_type: "total_value", breakdown } })); } catch { return []; }
  };
  const [age, gender, city] = await Promise.all([one("age"), one("gender"), one("city")]);
  return { age, gender, city: city.slice(0, 8), followers: me.followers_count || 0 };
}

// ---- Stories (they vanish after 24 hours, so the stats are saved as we go) -------------
export async function storyStats() {
  const list = (await call("/me/stories", { params: { fields: "id,media_type,permalink,timestamp" } })).data || [];
  const out = [];
  for (const s of list) {
    let ins = {};
    try { ins = shapeStoryInsights(await call(`/${s.id}/insights`, { params: { metric: "reach,views,replies,shares,follows,navigation" } })); } catch { /* too new */ }
    out.push({ igId: s.id, permalink: s.permalink || "", timestamp: s.timestamp, ...ins });
  }
  return out;
}

// Every ~50 days, swap the token for a fresh 60-day one.
export async function refreshTokenIfDue(now = Date.now()) {
  if (!igConfigured()) return false;
  const saved = JSON.parse((await getSetting("ig_token").catch(() => null)) || "null");
  const current = saved?.from === tail(process.env.IG_ACCESS_TOKEN) ? saved : null;
  if (current && now - current.at < 50 * DAY) return false;
  if (!current && saved === null) {
    // First run: start the clock without refreshing a token that may be brand new.
    await setSetting("ig_token", JSON.stringify({ token: process.env.IG_ACCESS_TOKEN, at: now, from: tail(process.env.IG_ACCESS_TOKEN) }));
    return false;
  }
  const j = await call("https://graph.instagram.com/refresh_access_token", { params: { grant_type: "ig_refresh_token" } });
  await setSetting("ig_token", JSON.stringify({ token: j.access_token, at: now, from: tail(process.env.IG_ACCESS_TOKEN) }));
  return true;
}

// Match Instagram posts to drafts: by saved post id, by link, else by the
// film's title in the caption within 3 days of the planned/posted date.
export function matchPosts(drafts, igPosts) {
  const used = new Set();
  const out = [];
  for (const d of drafts) {
    const day = (d.postedOn || d.date || "").slice(0, 10);
    const hit = igPosts.find((m) => !used.has(m.id) && (m.id === d.igMediaId || (d.link && m.permalink === d.link)))
      || igPosts.find((m) => !used.has(m.id) && d.title && m.caption.toLowerCase().includes(d.title.toLowerCase()) && day && Math.abs(new Date(m.timestamp) - new Date(day)) <= 3 * DAY);
    if (hit) { used.add(hit.id); out.push({ draft: d, post: hit }); }
  }
  return out;
}
