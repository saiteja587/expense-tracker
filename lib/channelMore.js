// More for the Instagram channel: Reel timing, rating breakdowns, spoiler and
// interval cards, "if you liked" pairs, person rankings, expectation lists,
// series and countdown cards, hooks, hashtag sets, other-app captions, the
// content mix, the weekly posting streak, scoring habits, audience shapes,
// post reminders and scheduled-post timing. Pure (tests/channel-more.test.js).
import { scoreText } from "./reviewCards";

const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const round1 = (n) => Math.round(n * 10) / 10;
const addDays = (iso, n) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 86400000).toISOString().slice(0, 10);
const splitRows = (text) => String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
const num10 = (v) => { const s = parseFloat(v); return s >= 0 && s <= 10 ? s : null; };

// ---- Reel timing ------------------------------------------------------------------------
// Which slide shows at time t (seconds), how far the zoom has gone, and the
// fade into the next slide during the last `fade` seconds of each one.
export function reelFrame(t, count, per = 2.5, fade = 0.4) {
  const total = count * per;
  const tt = Math.max(0, Math.min(t, total - 1e-6));
  const i = Math.min(count - 1, Math.floor(tt / per));
  const into = tt - i * per;
  const fading = i < count - 1 && into > per - fade;
  return { index: i, next: fading ? i + 1 : null, mix: fading ? (into - (per - fade)) / fade : 0, zoom: 1 + 0.05 * (into / per), done: t >= total };
}
export const reelSeconds = (count, per = 2.5) => count * per;

// ---- Rating breakdown -------------------------------------------------------------------
export const BREAKDOWN = [["story", "Story", "కథ"], ["acting", "Performances", "నటన"], ["music", "Music / BGM", "సంగీతం / BGM"], ["visuals", "Visuals", "విజువల్స్"], ["direction", "Direction", "దర్శకత్వం"]];
// "story=8;music=9.5" ⇄ [{ key, en, te, score }]
export function parseBreakdown(s) {
  const got = Object.fromEntries(String(s || "").split(";").map((x) => x.split("=")).filter(([k, v]) => k && num10(v) != null).map(([k, v]) => [k.trim(), num10(v)]));
  return BREAKDOWN.filter(([k]) => got[k] != null).map(([key, en, te]) => ({ key, en, te, score: got[key] }));
}
export const breakdownString = (obj) => BREAKDOWN.map(([k]) => k).filter((k) => num10(obj[k]) != null && obj[k] !== "").map((k) => `${k}=${num10(obj[k])}`).join(";");
export function breakdownLines(p, lang = "en") {
  const rows = parseBreakdown(p.breakdown).map((b) => `${b[lang === "te" ? "te" : "en"]}: ${scoreText(b.score)}`);
  const halves = [p.half1 > 0 && `${lang === "te" ? "ఫస్ట్ హాఫ్" : "First half"}: ${scoreText(p.half1)}`, p.half2 > 0 && `${lang === "te" ? "సెకండ్ హాఫ్" : "Second half"}: ${scoreText(p.half2)}`].filter(Boolean);
  return [...rows, ...halves];
}

// ---- Pairs, rankings and expectations ---------------------------------------------------
// "Liked | Watch | why" per line.
export function parsePairs(text) {
  return splitRows(text).map((l) => { const [liked, watch = "", why = ""] = l.split("|").map((x) => x.trim()); return { liked, watch, why }; }).filter((x) => x.liked && x.watch);
}
// "Title | expected | got" per line.
export function parseExpect(text) {
  return splitRows(text).map((l) => { const [title, e, g] = l.split("|").map((x) => x.trim()); return { title, expected: num10(e), got: num10(g) }; }).filter((x) => x.title && (x.expected != null || x.got != null));
}
// From prediction posts that have both numbers, biggest surprises first.
export function expectFromPosts(posts) {
  return posts.filter((p) => p.format === "predict" && p.title && p.predicted > 0 && p.score > 0)
    .sort((a, b) => Math.abs(b.score - b.predicted) - Math.abs(a.score - a.predicted))
    .slice(0, 6).map((p) => `${p.title} | ${p.predicted} | ${p.score}`).join("\n");
}
// Your diary films with this person, best first. diary: [{ tmdbId, title, rating (1-5), review }]
export function personRanking(personFilms, diary) {
  const ids = new Set(personFilms.map((f) => f.tmdbId));
  const titles = new Set(personFilms.map((f) => String(f.title).toLowerCase()));
  const best = new Map();
  for (const m of diary) {
    if (!(ids.has(m.tmdbId) || titles.has(String(m.title).toLowerCase()))) continue;
    const k = String(m.title).toLowerCase();
    if (!best.has(k) || (m.rating || 0) > (best.get(k).rating || 0)) best.set(k, m);
  }
  return [...best.values()].sort((a, b) => (b.rating || 0) - (a.rating || 0)).map((m) => [m.title, m.review || "", m.rating ? m.rating * 2 : ""].join(" | ").replace(/( \| )+$/, ""));
}
// One unseen recommendation per film you loved. recs: { [tmdbId]: [{ tmdbId, title }] }
export function pairIdeas(loved, recs, seenIds, max = 5) {
  const seen = new Set(seenIds), used = new Set();
  const out = [];
  for (const m of loved) {
    const r = (recs[m.tmdbId] || []).find((x) => !seen.has(x.tmdbId) && !used.has(x.tmdbId));
    if (!r) continue;
    used.add(r.tmdbId);
    out.push(`${m.title} | ${r.title} | `);
    if (out.length >= max) break;
  }
  return out.join("\n");
}

// ---- Countdown --------------------------------------------------------------------------
export function daysLeft(releaseOn, todayIso) {
  if (!releaseOn) return null;
  return Math.round((new Date(releaseOn + "T00:00:00Z") - new Date(todayIso + "T00:00:00Z")) / 86400000);
}
export function countdownText(n, lang = "en") {
  if (n == null) return "";
  const te = lang === "te";
  if (n < 0) return te ? "విడుదలైంది" : "Out now";
  if (n === 0) return te ? "ఈరోజే" : "Today";
  if (n === 1) return te ? "రేపే" : "Tomorrow";
  return te ? `${n} రోజుల్లో` : `${n} days to go`;
}

// ---- Hooks (the caption's first line) -------------------------------------------------------
export function hookIdeas(p, lang = "en") {
  const t = p.title || "this one";
  const s = p.score > 0 ? scoreText(p.score) : "";
  if (lang === "te") return [`${t} చూడాలా వద్దా? 🤔`, s ? `${s}. ఎందుకంటే…` : `${t}: నా నిజాయితీ రివ్యూ`, `${t} గురించి 3 విషయాలు`, `${t}: ఎవరూ చెప్పని నిజం`];
  return [`Is ${t} worth your money? 🤔`, s ? `${s}. Here's why.` : `${t}: my honest take.`, `3 things nobody tells you about ${t}`, `${t} surprised me.`];
}
export function hookKind(text) {
  const t = String(text || "").trim();
  if (!t) return null;
  if (/\?\s*\S{0,3}$/.test(t)) return "Question";
  if (/^\d+(\.\d+)?\s*\/\s*10/.test(t)) return "Score first";
  if (/^\d|\b\d+ (things|reasons)/i.test(t) || /\d+ విషయాలు/.test(t)) return "Number";
  if (/nobody|no one|honest|truth|surprised|నిజం|నిజాయితీ/i.test(t)) return "Curiosity";
  return "Statement";
}
// Swap the first line of a caption for your hook.
export function withHook(caption, hook) {
  if (!hook?.trim()) return caption;
  const ls = String(caption).split("\n");
  ls[0] = hook.trim();
  return ls.join("\n");
}

// ---- Hashtag sets -----------------------------------------------------------------------
export function tagsOf(text) {
  const seen = new Set();
  return String(text || "").split(/[\s,]+/).map((x) => x.replace(/^#*/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter((x) => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 30).map((x) => `#${x}`);
}
// Replace a caption's closing hashtag line with a saved set.
export function withTags(caption, tags) {
  if (!tags?.length) return caption;
  const parts = String(caption).split("\n\n");
  if (/^(#\S+\s*)+$/.test(parts[parts.length - 1].trim())) parts.pop();
  return [...parts, tags.join(" ")].join("\n\n");
}

// ---- Other apps -------------------------------------------------------------------------
export const CROSS = { threads: "Threads", x: "X", whatsapp: "WhatsApp channel", youtube: "YouTube community" };
export function crossPost(caption, target, { handle = "", link = "" } = {}) {
  const parts = String(caption || "").split("\n\n");
  const tags = /^(#\S+\s*)+$/.test((parts[parts.length - 1] || "").trim()) ? parts.pop().trim().split(/\s+/) : [];
  const body = parts.join("\n\n").trim();
  const ig = handle ? `More on Instagram: @${handle.replace(/^@/, "")}` : "";
  const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");
  if (target === "x") {
    const tail = [link, tags.slice(0, 2).join(" ")].filter(Boolean).join(" ");
    return [cut(body.split("\n").filter(Boolean).slice(0, 3).join("\n"), 280 - tail.length - 2), tail].filter(Boolean).join("\n\n");
  }
  if (target === "threads") return cut([body, link || ig, tags.slice(0, 1).join(" ")].filter(Boolean).join("\n\n"), 500);
  if (target === "whatsapp") {
    const [first, ...rest] = body.split("\n");
    return [`*${first.replace(/\*/g, "")}*`, ...rest].join("\n") + (link ? `\n\n${link}` : ig ? `\n\n${ig}` : "");
  }
  return [body, link || ig].filter(Boolean).join("\n\n"); // YouTube community
}

// ---- Content mix ------------------------------------------------------------------------
// "review=50,list=20" → { review: 50, list: 20 }
export function parseMix(s) {
  return Object.fromEntries(String(s || "").split(/[,;]/).map((x) => x.split("=")).map(([k, v]) => [String(k || "").trim(), parseInt(v, 10)]).filter(([k, v]) => k && v > 0 && v <= 100));
}
export function contentMix(posts, targets, month, labels = {}) {
  const done = posts.filter((p) => p.posted && (p.postedOn || "").startsWith(month));
  const counts = {};
  for (const p of done) counts[p.format || "review"] = (counts[p.format || "review"] || 0) + 1;
  const keys = [...new Set([...Object.keys(targets), ...Object.keys(counts)])];
  const rows = keys.map((k) => {
    const pct = done.length ? Math.round(((counts[k] || 0) / done.length) * 100) : 0;
    return { format: k, label: labels[k] || k, count: counts[k] || 0, pct, target: targets[k] ?? null, gap: targets[k] != null ? pct - targets[k] : null };
  }).sort((a, b) => (b.target || 0) - (a.target || 0) || b.count - a.count);
  const under = rows.filter((r) => r.target != null && r.gap < -10).sort((a, b) => a.gap - b.gap)[0];
  return { total: done.length, rows, nudge: under ? `More ${under.label.toLowerCase()} posts: ${under.pct}% so far, you wanted ${under.target}%.` : "" };
}

// ---- Weekly posting streak --------------------------------------------------------------
// Weeks start Monday. The week in progress never breaks the streak. One missed
// week can be frozen once every 4 weeks.
export const mondayOf = (iso) => { const d = new Date(iso + "T00:00:00Z"); return addDays(iso, -((d.getUTCDay() + 6) % 7)); };
export function postingStreak(posts, target, todayIso) {
  if (!(target > 0)) return null;
  const byWeek = {};
  for (const p of posts) if (p.posted && p.postedOn) { const w = mondayOf(p.postedOn); byWeek[w] = (byWeek[w] || 0) + 1; }
  const now = mondayOf(todayIso);
  const thisWeek = byWeek[now] || 0;
  let weeks = thisWeek >= target ? 1 : 0, frozen = 0, lastFreeze = null;
  const first = Object.keys(byWeek).sort()[0];
  for (let w = addDays(now, -7); first && w >= first; w = addDays(w, -7)) {
    if ((byWeek[w] || 0) >= target) { weeks++; continue; }
    const canFreeze = weeks > 0 && (lastFreeze == null || (new Date(lastFreeze) - new Date(w)) / 86400000 >= 28);
    if (!canFreeze) break;
    frozen++; lastFreeze = w;
  }
  return { weeks, thisWeek, target, left: Math.max(0, target - thisWeek), frozen };
}

// ---- Scoring habits ---------------------------------------------------------------------
// crowd: { [title lowercased]: TMDB users' rating /10 }
export function scoringHabits(posts, crowd = {}) {
  const seen = new Set();
  const rated = posts.filter((p) => (p.format || "review") === "review" && p.score > 0 && p.title && !seen.has(p.title.toLowerCase()) && seen.add(p.title.toLowerCase()));
  if (rated.length < 3) return null;
  const xs = rated.map((p) => p.score);
  const mean = avg(xs);
  const spread = Math.sqrt(avg(xs.map((x) => (x - mean) ** 2)));
  const buckets = [[0, 4, "0–4"], [4, 6, "4–6"], [6, 8, "6–8"], [8, 10.01, "8–10"]].map(([lo, hi, l]) => ({ label: l, count: xs.filter((x) => x >= lo && x < hi).length }));
  const vs = rated.map((p) => ({ title: p.title, mine: p.score, crowd: crowd[p.title.toLowerCase()] })).filter((x) => x.crowd > 0).map((x) => ({ ...x, diff: round1(x.mine - x.crowd) }));
  const diff = vs.length >= 3 ? round1(avg(vs.map((x) => x.diff))) : null;
  return {
    count: rated.length, average: round1(mean), spread: round1(spread), buckets,
    vsCrowd: diff, compared: vs.length,
    kinder: [...vs].sort((a, b) => b.diff - a.diff)[0] || null, harsher: [...vs].sort((a, b) => a.diff - b.diff)[0] || null,
    note: spread < 1 ? "Your scores sit close together; use the whole scale so a 9 means something." : mean > 8 ? "You score high; followers may read a 7 as a warning." : "",
  };
}
export function habitsAsStats(h) {
  if (!h) return "";
  return [["Films scored", h.count], ["My average", `${h.average}/10`], h.vsCrowd != null && ["Vs TMDB users", `${h.vsCrowd > 0 ? "+" : ""}${h.vsCrowd}`], ["Most common", [...h.buckets].sort((a, b) => b.count - a.count)[0].label]].filter(Boolean).map(([l, v]) => `${l} | ${v}`).join("\n");
}

// ---- Audience (Instagram follower_demographics) -------------------------------------------
export function shapeAudience(j) {
  const res = j?.data?.[0]?.total_value?.breakdowns?.[0]?.results || [];
  const total = res.reduce((s, r) => s + (r.value || 0), 0);
  return res.map((r) => ({ key: (r.dimension_values || []).join(" "), value: r.value || 0, pct: total ? Math.round(((r.value || 0) / total) * 100) : 0 })).sort((a, b) => b.value - a.value);
}
export const GENDERS = { F: "Women", M: "Men", U: "Not given" };

// ---- Story stats --------------------------------------------------------------------------
export function shapeStoryInsights(j) {
  const out = {};
  for (const m of j?.data || []) out[m.name] = m.values?.[0]?.value ?? m.total_value?.value ?? 0;
  return { reach: out.reach || 0, views: out.views || 0, replies: out.replies || 0, shares: out.shares || 0, follows: out.follows || 0, navigation: out.navigation || 0 };
}

// ---- Reminders ----------------------------------------------------------------------------
// posts: review posts; movies: diary [{ title, date, rating, myTake }]
export function postReminders(posts, movies, todayIso) {
  const out = [];
  for (const p of posts) if (!p.posted && !p.autoPost && p.planOn === todayIso) out.push({ key: `plan:${p.id}`, title: "📸 Post today", body: `${p.title || p.heading || "Your planned post"} is planned for today.` });
  const done = new Set(posts.map((p) => String(p.title || "").toLowerCase()));
  const y = addDays(todayIso, -1);
  for (const m of movies) {
    if (m.date !== y || done.has(String(m.title).toLowerCase()) || !(m.rating > 0 || m.myTake)) continue;
    done.add(String(m.title).toLowerCase());
    out.push({ key: `fresh:${m.title}`, title: "🎬 Review it while it's fresh", body: `You watched ${m.title} yesterday. Make the post?` });
  }
  return out.slice(0, 3);
}

// ---- Scheduled posts ------------------------------------------------------------------------
// planOn + planTime are India time. A post with no time goes at 18:00.
export function dueAt(p) {
  if (!p.planOn) return null;
  const t = /^\d\d:\d\d$/.test(p.planTime || "") ? p.planTime : "18:00";
  return new Date(`${p.planOn}T${t}:00+05:30`).getTime();
}
export const isDue = (p, now) => !!(p.autoPost && !p.posted && p.igTokens && dueAt(p) != null && dueAt(p) <= now);

// ---- Public page --------------------------------------------------------------------------
export const slugOk = (s) => /^[a-z0-9._-]{3,40}$/.test(String(s || ""));
export const slugFrom = (s) => String(s || "").toLowerCase().replace(/^@/, "").replace(/[^a-z0-9._-]/g, "").slice(0, 40);
// Only what you marked public, newest first, with nothing private in it.
export function publicPosts(posts) {
  return posts.filter((p) => p.posted && p.public).sort((a, b) => (b.postedOn || "").localeCompare(a.postedOn || "")).slice(0, 30)
    .map((p) => ({ title: p.title || p.heading || "", format: p.format || "review", verdict: p.verdict || null, score: p.score || null, oneLine: p.oneLine || "", link: /^https:\/\/(www\.)?instagram\.com\//.test(p.link || "") ? p.link : "", on: p.postedOn || "" }));
}
export function bioLinks(text) {
  return splitRows(text).map((l) => { const [label, url] = l.split("|").map((x) => x.trim()); return { label, url }; }).filter((x) => x.label && /^https:\/\/\S+$/.test(x.url || "")).slice(0, 8);
}

// ---- Collabs ------------------------------------------------------------------------------
export const COLLAB_STATUS = { idea: "Idea", asked: "Asked", agreed: "Agreed", done: "Done" };
