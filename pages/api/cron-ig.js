// Scheduled Instagram posts and Story stats. Vercel's free plan only runs its
// own cron once a day, so point an outside scheduler (e.g. cron-job.org) at
//   https://<your app>/api/cron-ig?secret=<WATER_NOTIFY_SECRET>
// every 10–15 minutes. A post goes out on the first run after its time.
import crypto from "crypto";
import { isAuthorizedCron } from "../../lib/cronAuth";
import { runScheduledPosts, saveStoryStats, appHost } from "../../lib/igSchedule";

export const config = { maxDuration: 60 };

function secretOk(given) {
  const want = process.env.WATER_NOTIFY_SECRET;
  if (!want || !given) return false;
  const a = Buffer.from(String(given)), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (!secretOk(req.query.secret) && !isAuthorizedCron(req)) return res.status(401).json({ error: "Invalid secret" });
  try {
    const posts = await runScheduledPosts(appHost(req));
    let stories = 0;
    try { stories = await saveStoryStats(); } catch (e) { console.error("[cron-ig] stories:", e.message); }
    return res.status(200).json({ ok: true, posts, stories });
  } catch (e) {
    console.error("[cron-ig]", e);
    return res.status(500).json({ error: "Failed" });
  }
}
