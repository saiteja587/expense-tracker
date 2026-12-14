// Scheduled Instagram posts and Story stats, run by the outside scheduler
// (/api/cron-ig, and piggybacked on /api/notify-water) and the daily job.
// The card images were made on the phone when the post was scheduled and are
// kept server-side until it goes out. Owner's account only.
import { listUsers, listLife, saveLife, deleteIgImages, claimLock, releaseLock } from "./db";
import { mapLife } from "./life";
import { isDue } from "./channelMore";
import * as ig from "./instagram";
import { sendToUser } from "./push";

const LOCK = "ig_schedule_lock";
const stripLife = ({ id, kind, refId, date, hasPhoto, vault, createdAt, ...data }) => data; // eslint-disable-line no-unused-vars

async function owner() {
  return (await listUsers()).find((u) => u.is_owner) || null;
}

// host: where Instagram can fetch the images (this app's public address).
export async function runScheduledPosts(host, now = Date.now()) {
  if (!ig.igConfigured() || !host) return { skipped: true };
  const me = await owner();
  if (!me) return { skipped: true };
  if (!(await claimLock(LOCK, 4 * 60000, now))) return { busy: true };
  const done = [];
  try {
    const posts = (await listLife(me.id, ["review_post"])).map(mapLife);
    for (const p of posts.filter((x) => isDue(x, now)).slice(0, 3)) {
      const save = (extra) => saveLife(me.id, p.id, { kind: "review_post", date: p.date, data: { ...stripLife(p), ...extra } });
      const tokens = String(p.igTokens || "").split(",").filter((t) => /^[a-f0-9]{48}$/.test(t));
      try {
        let container = p.igContainer;
        if (!container) {
          const kind = p.igKind || "feed";
          container = await ig.createContainer({ urls: tokens.map((t) => `https://${host}/api/ig-image?t=${t}`), caption: p.captionText || "", kind });
          await save({ igContainer: container });
        }
        const status = await ig.containerStatus(container);
        if (status === "ERROR" || status === "EXPIRED") throw new Error("Instagram couldn't process the media");
        if (status !== "FINISHED") { done.push({ id: p.id, waiting: true }); continue; } // a video still processing: next run
        const r = await ig.publishContainer(container);
        const t = new Date(new Date(r.timestamp).getTime() + 5.5 * 3600000).toISOString();
        await save({ posted: true, autoPost: false, igMediaId: r.id, link: r.permalink || p.link, postedOn: t.slice(0, 10), postedTime: t.slice(11, 16), igTokens: "", igContainer: "", autoError: "", checks: [p.checks, "card", "posted"].filter(Boolean).join(",") });
        await deleteIgImages(me.id, tokens);
        await sendToUser(me.id, { title: "🎉 Posted on Instagram", body: `${p.title || p.heading || "Your post"} went out as planned.`, url: "/review-studio" }).catch(() => {});
        done.push({ id: p.id, posted: true });
      } catch (e) {
        await save({ autoPost: false, igContainer: "", autoError: String(e.message || "Failed").slice(0, 200) }).catch(() => {});
        await sendToUser(me.id, { title: "⚠️ Scheduled post didn't go out", body: `${p.title || p.heading || "Your post"}: ${e.message}. Open the studio to try again.`, url: "/review-studio" }).catch(() => {});
        done.push({ id: p.id, error: e.message });
      }
    }
  } finally {
    await releaseLock(LOCK).catch(() => {});
  }
  return { done };
}

// Saves (or updates) stats for Stories that are still up.
export async function saveStoryStats() {
  if (!ig.igConfigured()) return 0;
  const me = await owner();
  if (!me) return 0;
  const stories = await ig.storyStats();
  if (!stories.length) return 0;
  const saved = (await listLife(me.id, ["story_stat"])).map(mapLife);
  for (const s of stories) {
    const was = saved.find((x) => x.igId === s.igId);
    const local = new Date(new Date(s.timestamp).getTime() + 5.5 * 3600000).toISOString();
    await saveLife(me.id, was?.id || null, { kind: "story_stat", date: local.slice(0, 10), data: { igId: s.igId, time: local.slice(11, 16), permalink: s.permalink, reach: s.reach, views: s.views, replies: s.replies, shares: s.shares, follows: s.follows, navigation: s.navigation } });
  }
  return stories.length;
}

// The app's public address for Instagram to fetch from.
export const appHost = (req) => process.env.APP_HOST || process.env.VERCEL_PROJECT_PRODUCTION_URL || req?.headers?.["x-forwarded-host"] || req?.headers?.host || "";
