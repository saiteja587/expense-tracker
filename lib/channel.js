// Running the Instagram channel: more card formats, post stats and the best
// time to post, follower growth, channel money (by financial year), the
// release-day checklist, calendar groups, the giveaway draw and the rate card.
// Pure (tests/channel.test.js). Card drawing: lib/reviewCanvas.js.
import { lines, scoreText, VERDICTS } from "./reviewCards";
import { parsePairs, parseExpect, breakdownLines, countdownText, daysLeft, hookKind } from "./channelMore";

const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const round1 = (n) => Math.round(n * 10) / 10;
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000);
const addDays = (iso, n) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 86400000).toISOString().slice(0, 10);

// ---- Formats ------------------------------------------------------------------------
export const FORMATS = {
  review: { label: "Review", emoji: "🎬" },
  vs: { label: "This vs that", emoji: "⚔️" },
  list: { label: "Top list", emoji: "🏆" },
  week: { label: "Weekly roundup", emoji: "🗓️" },
  ott: { label: "OTT picks", emoji: "📺" },
  year: { label: "Year in review", emoji: "🎉" },
  poll: { label: "Story poll", emoji: "🗳️" },
  predict: { label: "Prediction vs verdict", emoji: "🔮" },
  quote: { label: "Quote", emoji: "💬" },
  rate: { label: "Rate card", emoji: "💼" },
  breakdown: { label: "Rating breakdown", emoji: "📊" },
  interval: { label: "Interval report", emoji: "⏸️" },
  pairs: { label: "If you liked…", emoji: "🔗" },
  person: { label: "Director/actor ranked", emoji: "🎭" },
  expect: { label: "Expectation vs reality", emoji: "📉" },
  series: { label: "Web series", emoji: "📺" },
  countdown: { label: "Release countdown", emoji: "⏳" },
};
// "Title | one line | 8" per line → items.
export function parseItems(text) {
  return lines(String(text || "").replace(/;/g, "\u0000")).map((l) => {
    const [title, note = "", score = ""] = l.replace(/\u0000/g, ";").split("|").map((x) => x.trim());
    const s = parseFloat(score);
    return { title, note, score: s >= 0 && s <= 10 ? s : null };
  }).filter((x) => x.title);
}

// The slides for any format (the review format lives in reviewCards.slidesFor).
export function formatSlides(p, size) {
  const many = size === "carousel";
  const items = parseItems(p.items);
  switch (p.format) {
    case "vs": return [{ kind: "vs" }];
    case "list": case "week": case "ott": case "person":
      if (!many) return [{ kind: "listcover", items }];
      return [{ kind: "listcover", items: [] }, ...items.map((it, i) => ({ kind: "item", item: it, rank: ["list", "person"].includes(p.format) ? i + 1 : null })), { kind: "end" }];
    case "year": return many ? [{ kind: "yearcover" }, { kind: "yearstats" }, { kind: "end" }] : [{ kind: "yearcover", withStats: true }];
    case "poll": return [{ kind: "poll" }];
    case "predict": return [{ kind: "predict" }];
    case "quote": return [{ kind: "quote" }];
    case "rate": return [{ kind: "rate" }];
    case "breakdown": return [{ kind: "breakdown" }];
    case "interval": return [{ kind: "interval" }];
    case "series": return [{ kind: "series" }];
    case "countdown": return [{ kind: "countdown" }];
    case "pairs": { const ps = parsePairs(p.items); return many ? [{ kind: "pairs", pairs: [] }, ...ps.map((x) => ({ kind: "pair", pair: x })), { kind: "end" }] : [{ kind: "pairs", pairs: ps }]; }
    case "expect": return [{ kind: "expect", rows: parseExpect(p.items) }];
    default: return null;
  }
}
// Headline for list-like cards when you haven't typed one.
export function defaultHeading(p, lang = "en") {
  const te = lang === "te";
  if (p.format === "week") return te ? "ఈ వారం నేను చూసినవి" : "What I watched this week";
  if (p.format === "ott") return te ? "ఈ వారం OTT లో" : "OTT picks this week";
  if (p.format === "list") return te ? `టాప్ ${parseItems(p.items).length}` : `My top ${parseItems(p.items).length}`;
  if (p.format === "poll") return te ? "చూడాలా వద్దా?" : "Watch or skip?";
  if (p.format === "person") return (te ? `${p.person || ""} సినిమాలు: నా ర్యాంకింగ్` : `Every ${p.person || ""} film I've seen, ranked`).replace(/\s+/g, " ").trim();
  if (p.format === "pairs") return te ? "ఇది నచ్చితే, ఇది చూడండి" : "If you liked this, watch that";
  if (p.format === "expect") return te ? "అంచనా vs నిజం" : "Expectation vs reality";
  return p.heading || p.title || "";
}

// ---- Captions for the other formats ---------------------------------------------------
export function formatCaption(p, { lang = "en" } = {}) {
  const te = lang === "te";
  const items = parseItems(p.items);
  const list = (numbered) => items.map((it, i) => `${numbered ? `${i + 1}.` : "•"} ${it.title}${it.score != null ? ` (${scoreText(it.score)})` : ""}${it.note ? ` — ${it.note}` : ""}`);
  const ask = te ? "మీ అభిప్రాయం కామెంట్స్‌లో చెప్పండి 👇" : "Tell me in the comments 👇";
  switch (p.format) {
    case "vs": {
      const v = (k) => VERDICTS[k]?.[te ? "te" : "en"] || "";
      return [`⚔️ ${p.title} vs ${p.title2}`, "", `${p.title}: ${scoreText(p.score) || "—"} · ${v(p.verdict)}`, `${p.title2}: ${scoreText(p.score2) || "—"} · ${v(p.verdict2)}`, p.oneLine ? `\n${p.oneLine}` : "", "", te ? "మీరు ఏది ఎంచుకుంటారు? 👇" : "Which one are you picking? 👇"].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
    }
    case "list": case "week": case "ott": case "person":
      return [`${FORMATS[p.format].emoji} ${p.heading || defaultHeading(p, lang)}`, "", ...list(["list", "person"].includes(p.format)), "", ask].join("\n");
    case "breakdown": return [`📊 ${p.title}${p.score > 0 ? `: ${scoreText(p.score)}` : ""}`, "", ...breakdownLines(p, lang).map((l) => `• ${l}`), p.oneLine ? `\n${p.oneLine}` : "", "", ask].join("\n");
    case "interval": return [`⏸️ ${p.title}: ${te ? "ఇంటర్వెల్ రిపోర్ట్" : "interval report"}`, p.half1 > 0 ? `${te ? "ఫస్ట్ హాఫ్" : "First half"}: ${scoreText(p.half1)}` : "", p.oneLine || "", "", te ? "సెకండ్ హాఫ్ తర్వాత పూర్తి రివ్యూ 🍿" : "Full review after the second half 🍿"].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
    case "pairs": return [`🔗 ${p.heading || defaultHeading(p, lang)}`, "", ...parsePairs(p.items).map((x) => `• ${x.liked} → ${x.watch}${x.why ? ` (${x.why})` : ""}`), "", te ? "మీరైతే ఏది సూచిస్తారు? 👇" : "What would you add? 👇"].join("\n");
    case "expect": return [`📉 ${p.heading || defaultHeading(p, lang)}`, "", ...parseExpect(p.items).map((x) => `• ${x.title}: ${scoreText(x.expected) || "—"} → ${scoreText(x.got) || "—"}`), "", ask].join("\n");
    case "series": return [`📺 ${p.title}${p.season ? ` ${p.season}` : ""}${p.score > 0 ? `: ${scoreText(p.score)}` : ""}`, VERDICTS[p.verdict] ? `${VERDICTS[p.verdict].emoji} ${VERDICTS[p.verdict][te ? "te" : "en"]}` : "", p.bestEp ? `${te ? "బెస్ట్ ఎపిసోడ్" : "Best episode"}: ${p.bestEp}` : "", p.oneLine ? `\n${p.oneLine}` : "", p.where ? `📍 ${p.where}` : "", "", ask].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
    case "countdown": return [`⏳ ${p.title}: ${countdownText(daysLeft(p.releaseOn, p.today || new Date().toISOString().slice(0, 10)), lang)}`, p.releaseOn ? `${te ? "విడుదల" : "Release"}: ${p.releaseOn}` : "", "", te ? "మీరు మొదటి రోజే చూస్తారా? 👇" : "Are you watching it on day one? 👇"].join("\n");
    case "year": return [`🎉 ${p.heading || (te ? "నా సినిమా సంవత్సరం" : "My year in movies")}`, "", ...(p.stats || []).map((s) => `${s.label}: ${s.value}`), "", ask].join("\n");
    case "poll": return [`🗳️ ${p.title}: ${te ? "చూడాలా వద్దా?" : "watch or skip?"}`, te ? "స్టోరీలో ఓటు వేయండి." : "Vote in my Story."].join("\n");
    case "predict": return [`🔮 ${p.title}`, `${te ? "ట్రైలర్ చూసి అనుకున్నది" : "What I expected from the trailer"}: ${scoreText(p.predicted) || "—"}`, `${te ? "సినిమా చూశాక" : "What I got"}: ${scoreText(p.score) || "—"}`, p.oneLine ? `\n${p.oneLine}` : "", "", ask].join("\n");
    case "quote": return [`💬 “${p.quote}”`, `— ${[p.speaker, p.title].filter(Boolean).join(", ")}`, "", ask].join("\n");
    case "rate": return "";
    default: return null;
  }
}

// ASCI asks for a clear label at the start of a paid post.
export function paidLabel(p) {
  if (!p.paid) return "";
  return p.paidBrand ? `#ad · Paid partnership with ${p.paidBrand}` : "#ad · Paid partnership";
}

// ---- Release-day checklist ---------------------------------------------------------------
export const CHECKLIST = [["watch", "Watched the first show"], ["notes", "Wrote quick notes"], ["card", "Made the card"], ["posted", "Posted"], ["story", "Story poll up"], ["replies", "Replied to comments"]];
export const checksOf = (p) => new Set(String(p.checks || "").split(",").filter(Boolean));
export function toggleCheck(p, key) {
  const s = checksOf(p);
  if (s.has(key)) s.delete(key); else s.add(key);
  return CHECKLIST.map(([k]) => k).filter((k) => s.has(k)).join(",");
}

// ---- Post stats -------------------------------------------------------------------------------
// likesN: the like count (likes is the "what works" text).
export const engagement = (p) => (p.likesN || 0) + (p.comments || 0) + (p.saves || 0) + (p.shares || 0);
const hasStats = (p) => p.posted && (p.reach > 0 || engagement(p) > 0);
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function statsSummary(posts) {
  const done = posts.filter(hasStats);
  if (!done.length) return null;
  const rate = (p) => (p.reach > 0 ? engagement(p) / p.reach : null);
  const by = (keyOf, name) => {
    const g = {};
    for (const p of done) { const k = keyOf(p); if (k) (g[k] = g[k] || []).push(p); }
    return Object.entries(g).map(([k, ps]) => ({ group: name, key: k, posts: ps.length, avgEngagement: Math.round(avg(ps.map(engagement))), avgReach: Math.round(avg(ps.map((p) => p.reach || 0))) }))
      .sort((a, b) => b.avgEngagement - a.avgEngagement);
  };
  const rates = done.map(rate).filter((x) => x != null);
  const top = [...done].sort((a, b) => engagement(b) - engagement(a))[0];
  return {
    posts: done.length,
    avgReach: Math.round(avg(done.map((p) => p.reach || 0))),
    avgEngagement: Math.round(avg(done.map(engagement))),
    engagementRate: rates.length ? round1(avg(rates) * 100) : null,
    top: top ? { title: top.title || FORMATS[top.format]?.label, engagement: engagement(top) } : null,
    groups: [
      ...by((p) => FORMATS[p.format || "review"]?.label, "Format"),
      ...by((p) => (p.format || "review") === "review" && VERDICTS[p.verdict]?.en, "Verdict"),
      ...by((p) => ({ text: "Text only", photo: "My photo", poster: "Poster", press: "Press kit" })[p.style || "text"], "Style"),
      ...by((p) => p.captionLang && ({ en: "English", te: "Telugu", both: "Both" })[p.captionLang], "Caption"),
      ...by((p) => hookKind(p.hook), "Hook"),
      ...by((p) => p.tagSet && `#${p.tagSet}`, "Hashtags"),
      ...by((p) => (p.reel ? "Reel" : "Images"), "Type"),
    ],
  };
}
// Weekday × time of day, only where there are 2+ posts to compare.
export function bestTimes(posts) {
  const slot = (t) => { const h = Number(String(t || "").slice(0, 2)); return Number.isNaN(h) || !t ? null : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"; };
  const g = {};
  for (const p of posts.filter(hasStats)) {
    if (!p.postedOn) continue;
    const day = WEEKDAYS[new Date(p.postedOn + "T00:00:00Z").getUTCDay()];
    for (const k of [`${day}`, slot(p.postedTime) && `${day} ${slot(p.postedTime)}`, slot(p.postedTime)]) if (k) (g[k] = g[k] || []).push(engagement(p));
  }
  return Object.entries(g).filter(([, xs]) => xs.length >= 2).map(([when, xs]) => ({ when, posts: xs.length, avgEngagement: Math.round(avg(xs)) })).sort((a, b) => b.avgEngagement - a.avgEngagement).slice(0, 5);
}

// ---- Followers -------------------------------------------------------------------------------------
export function followerTrend(logs, todayIso) {
  const pts = [...logs].filter((l) => l.count >= 0 && l.date).sort((a, b) => a.date.localeCompare(b.date));
  if (!pts.length) return null;
  const last = pts[pts.length - 1];
  const before = (n) => [...pts].reverse().find((p) => p.date <= addDays(todayIso, -n));
  const w = before(7), m = before(30);
  return { now: last.count, at: last.date, week: w ? last.count - w.count : null, month: m ? last.count - m.count : null, points: pts.slice(-26) };
}

// ---- Money -------------------------------------------------------------------------------------------
export const MONEY_KINDS = { sponsorship: "Sponsorship", promotion: "Paid promotion", free_ticket: "Free ticket / screening", affiliate: "Affiliate", ticket: "Tickets", gear: "Gear", software: "Apps & software", other: "Other" };
// fy: { start, end }. Free tickets count as income in kind (their value).
export function channelMoney(entries, fy) {
  const xs = entries.filter((e) => e.date >= fy.start && e.date <= fy.end);
  const sum = (t) => xs.filter((e) => e.type === t).reduce((s, e) => s + (e.amount || 0), 0);
  const byKind = {};
  for (const e of xs) byKind[`${e.type}:${e.category || "other"}`] = (byKind[`${e.type}:${e.category || "other"}`] || 0) + (e.amount || 0);
  const income = sum("income"), costs = sum("cost");
  return { income: Math.round(income), costs: Math.round(costs), profit: Math.round(income - costs), count: xs.length, byKind };
}
export const DEAL_STATUS = { lead: "Talking", agreed: "Agreed", delivered: "Posted", paid: "Paid" };
export function dealsSummary(deals, todayIso) {
  const open = deals.filter((d) => d.status !== "paid");
  return {
    owed: Math.round(deals.filter((d) => d.status === "delivered").reduce((s, d) => s + (d.amount || 0), 0)),
    overdue: open.filter((d) => d.status === "delivered" && d.dueOn && d.dueOn < todayIso),
    pipeline: Math.round(open.filter((d) => d.status === "agreed").reduce((s, d) => s + (d.amount || 0), 0)),
  };
}

// ---- Rate card ------------------------------------------------------------------------------------------
export function rateCardFacts({ followers = null, posts = [], since = null }) {
  const s = statsSummary(since ? posts.filter((p) => (p.postedOn || "") >= since) : posts);
  return { followers, avgReach: s?.avgReach || null, engagementRate: s?.engagementRate ?? null, posts: s?.posts || 0 };
}

// ---- Calendar --------------------------------------------------------------------------------------------
// Films you watched recently and haven't made a post for.
export function unreviewed(movies, posts, todayIso, days = 30) {
  const done = new Set(posts.map((p) => String(p.title || "").toLowerCase()));
  const seen = new Set();
  return movies.filter((m) => m.date <= todayIso && daysBetween(m.date, todayIso) <= days && (m.myTake || m.rating > 0))
    .filter((m) => { const k = m.title.toLowerCase(); if (done.has(k) || seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.date.localeCompare(a.date));
}
// The next 9 posts as your grid will show them: drafts in planned order, then what's posted.
export function gridOrder(posts) {
  const drafts = posts.filter((p) => !p.posted).sort((a, b) => (b.planOn || b.date || "").localeCompare(a.planOn || a.date || ""));
  const posted = posts.filter((p) => p.posted).sort((a, b) => (b.postedOn || b.date || "").localeCompare(a.postedOn || a.date || ""));
  return [...drafts, ...posted].slice(0, 9);
}

// ---- Giveaway --------------------------------------------------------------------------------------------
// Names or @handles, one per line or pasted comments; each person once.
export function entrants(text, exclude = []) {
  const skip = new Set(exclude.map((x) => x.toLowerCase().replace(/^@/, "")));
  const out = new Map();
  for (const raw of String(text || "").split(/\n/)) {
    const m = raw.match(/@([\w.]{1,30})/) || raw.trim().match(/^([\p{L}\p{N}._ ]{1,40})$/u);
    if (!m) continue;
    const name = m[1].trim(), key = name.toLowerCase();
    if (!skip.has(key) && !out.has(key)) out.set(key, name);
  }
  return [...out.values()];
}
// rand: () => [0, 1). The page passes crypto-based randomness.
export function draw(names, count = 1, rand = Math.random) {
  const pool = [...names];
  const winners = [];
  while (winners.length < count && pool.length) winners.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return winners;
}
