// Instagram review cards: what goes on each slide, the credits a card needs,
// and the caption (English / Telugu). Pure, so it can be tested; the drawing
// is in lib/reviewCanvas.js and the page is pages/review-studio.js.

export const SIZES = { feed: { w: 1080, h: 1350, label: "Post (4:5)" }, story: { w: 1080, h: 1920, label: "Story / Reel (9:16)" }, carousel: { w: 1080, h: 1350, label: "Carousel (4:5, several)" } };
export const STYLES = { text: "Text only", photo: "My photo", poster: "Poster", fullposter: "Full poster", press: "Press kit image" };
export const isPosterStyle = (s) => s === "poster" || s === "fullposter";
// A bigger TMDB size for posters that fill the card.
export const posterSize = (url, style) => (url && style === "fullposter" ? url.replace(/\/w\d+\//, "/w780/") : url);
export const FONTS = { serif: "Georgia, 'Noto Serif Telugu', serif", sans: "system-ui, 'Segoe UI', Roboto, 'Noto Sans Telugu', sans-serif", mono: "'Courier New', 'Noto Sans Telugu', monospace" };
export const DEFAULT_BRAND = { handle: "", accent: "#F5B301", bg: "#14161F", font: "serif", commercial: false, cardLang: "en" };

export const VERDICTS = {
  theatre: { color: "#2E9E5B", en: "Theatre-worthy", te: "థియేటర్‌లో చూడండి", emoji: "🍿" },
  stream: { color: "#1F8A8A", en: "Stream it", te: "ఇంట్లోనే చూడండి", emoji: "📺" },
  ott: { color: "#D99A1E", en: "Wait for OTT", te: "OTT వరకు ఆగండి", emoji: "⏳" },
  skip: { color: "#D0473C", en: "Skip it", te: "స్కిప్ చేయండి", emoji: "🚫" },
};
const L = {
  en: { likes: "What works", dislikes: "What doesn't", forWho: "Watch it if", where: "Where to watch", spoiler: "No spoilers", follow: "Follow for more reviews", score: "Score" },
  te: { likes: "నచ్చినవి", dislikes: "నచ్చనివి", forWho: "ఎవరికి నచ్చుతుంది", where: "ఎక్కడ చూడాలి", spoiler: "స్పాయిలర్లు లేవు", follow: "మరిన్ని రివ్యూల కోసం ఫాలో అవ్వండి", score: "రేటింగ్" },
};
export const label = (lang, k) => (L[lang] || L.en)[k];
export const lines = (s) => String(s || "").split(/\n|;/).map((x) => x.replace(/^[-•*✅❌\s]+/, "").trim()).filter(Boolean);
export const scoreText = (s) => (s > 0 ? `${Math.round(s * 10) / 10}/10` : "");

// Commercial mode keeps studio images and TMDB data off public cards.
export function effectiveStyle(style, brand) {
  if (brand?.commercial && isPosterStyle(style)) return "text";
  return STYLES[style] ? style : "text";
}

// "2h 46m · Telugu · Action · Dir. Nag Ashwin"
export function factLine(f) {
  if (!f) return "";
  const rt = f.runtime > 0 ? `${Math.floor(f.runtime / 60)}h ${f.runtime % 60}m` : "";
  return [rt, f.language, (f.genres || [])[0], f.directors?.[0] && `Dir. ${f.directors[0]}`].filter(Boolean).join(" · ");
}

// Credits for whatever the card uses. Facts themselves are free to state, but
// the sources' terms ask for a credit.
export function credits({ style, factsSource, pressFrom }) {
  const out = [];
  if (isPosterStyle(style)) out.push("Poster © its studio");
  if (style === "press" && pressFrom) out.push(`Image courtesy ${pressFrom}`);
  if (factsSource === "tmdb") out.push("Data: TMDB");
  if (factsSource === "wikidata") out.push("Facts: Wikidata");
  return out.join(" · ");
}

// Which slides to draw. A single card holds the cover; a carousel adds one
// slide per section you filled in, then a closing slide.
export function slidesFor(review, size) {
  const r = review || {};
  const cover = { kind: "cover" };
  if (size !== "carousel") return [cover];
  const out = [cover];
  if (lines(r.likes).length) out.push({ kind: "list", key: "likes", items: lines(r.likes) });
  if (lines(r.dislikes).length) out.push({ kind: "list", key: "dislikes", items: lines(r.dislikes) });
  if (r.forWho?.trim()) out.push({ kind: "text", key: "forWho", text: r.forWho.trim() });
  if (r.breakdown || r.half1 > 0 || r.half2 > 0) out.splice(1, 0, { kind: "breakdown" });
  // Spoilers go last, behind a warning slide, so people choose to swipe.
  if (r.spoiler?.trim()) out.push({ kind: "spoilerwarn" }, { kind: "spoiler", text: r.spoiler.trim() });
  out.push({ kind: "end" });
  return out;
}

// ---- Caption ---------------------------------------------------------------------
const HOOK = {
  en: { theatre: (t) => `🍿 ${t}: worth the ticket.`, stream: (t) => `📺 ${t} is streaming, and it's worth your evening.`, ott: (t) => `⏳ ${t}: you can wait for OTT.`, skip: (t) => `🚫 ${t}: save your money.` },
  te: { theatre: (t) => `🍿 ${t}: థియేటర్‌లో చూడాల్సిన సినిమా.`, stream: (t) => `📺 ${t}: ఇంట్లోనే హాయిగా చూడండి.`, ott: (t) => `⏳ ${t}: OTT వరకు ఆగొచ్చు.`, skip: (t) => `🚫 ${t}: మీ డబ్బు దాచుకోండి.` },
};
const ASK = { en: "Have you seen it? Tell me in the comments 👇", te: "మీరు చూశారా? మీ అభిప్రాయం కామెంట్స్‌లో చెప్పండి 👇" };
const tag = (s) => String(s || "").replace(/[^\p{L}\p{N}]+/gu, "");

export function hashtags(review, facts) {
  const lang = facts?.language;
  const v = { theatre: "MustWatch", stream: "OTTPicks", ott: "OTTRelease", skip: "SkipIt" }[review.verdict];
  const tags = ["MovieReview", tag(review.title) && `${tag(review.title)}Review`, lang && `${tag(lang)}Movies`, lang === "Telugu" ? "Tollywood" : lang === "Hindi" ? "Bollywood" : null, v];
  return [...new Set(tags.filter(Boolean))].slice(0, 5).map((t) => `#${t}`).join(" ");
}

function captionIn(lang, r, facts, creditText) {
  const v = VERDICTS[r.verdict] || VERDICTS.theatre;
  const out = [(HOOK[lang][r.verdict] || HOOK[lang].theatre)(r.title)];
  if (r.score > 0) out.push(`⭐ ${label(lang, "score")}: ${scoreText(r.score)} · ${v[lang]}`);
  if (r.oneLine?.trim()) out.push("", r.oneLine.trim());
  const likes = lines(r.likes), dislikes = lines(r.dislikes);
  if (likes.length) out.push("", `✅ ${label(lang, "likes")}:`, ...likes.map((x) => `• ${x}`));
  if (dislikes.length) out.push("", `❌ ${label(lang, "dislikes")}:`, ...dislikes.map((x) => `• ${x}`));
  if (r.forWho?.trim()) out.push("", `👥 ${label(lang, "forWho")}: ${r.forWho.trim()}`);
  if (r.where?.trim()) out.push(`📍 ${label(lang, "where")}: ${r.where.trim()}`);
  if (r.half1 > 0 || r.half2 > 0) out.push("", ...[r.half1 > 0 && `${lang === "te" ? "ఫస్ట్ హాఫ్" : "First half"}: ${scoreText(r.half1)}`, r.half2 > 0 && `${lang === "te" ? "సెకండ్ హాఫ్" : "Second half"}: ${scoreText(r.half2)}`].filter(Boolean));
  if (r.spoiler?.trim()) out.push(lang === "te" ? "⚠️ చివరి స్లైడ్‌లలో స్పాయిలర్లు ఉన్నాయి" : "⚠️ Spoilers on the last slides");
  else if (r.spoilerFree) out.push(`(${label(lang, "spoiler")})`);
  out.push("", ASK[lang]);
  return out.join("\n");
}
// lang: "en", "te" or "both" (Telugu first, then English).
export function caption(review, { lang = "en", facts = null, creditText = "" } = {}) {
  const parts = lang === "both" ? [captionIn("te", review, facts), "—", captionIn("en", review, facts)] : [captionIn(lang === "te" ? "te" : "en", review, facts)];
  if (creditText) parts.push(creditText);
  parts.push(hashtags(review, facts));
  return parts.join("\n\n");
}

// ---- Facts from Wikidata (free for any use) --------------------------------------
// SPARQL rows (one per combination) → one film's facts; picks the film released
// in (or a year around) `year` when several share the title.
export function shapeFilmFacts(j, year) {
  const rows = j?.results?.bindings || [];
  if (!rows.length) return null;
  const films = new Map();
  for (const r of rows) {
    const id = r.film?.value;
    if (!id) continue;
    const f = films.get(id) || { id, dates: new Set(), runtime: 0, directors: new Set(), languages: new Set(), genres: new Set(), cast: new Set() };
    if (r.date?.value) f.dates.add(r.date.value.slice(0, 10));
    if (r.runtime?.value) f.runtime = Math.round(parseFloat(r.runtime.value)) || f.runtime;
    const add = (set, v) => { if (v && !/^Q\d+$/.test(v)) set.add(v); };
    add(f.directors, r.dirLabel?.value);
    add(f.languages, r.langLabel?.value?.replace(/ language$/, ""));
    add(f.genres, r.genreLabel?.value?.replace(/ film$/, ""));
    add(f.cast, r.castLabel?.value);
    films.set(id, f);
  }
  const first = (f) => [...f.dates].sort()[0] || "";
  const list = [...films.values()];
  const y = Number(year) || 0;
  const pick = (y && list.find((f) => Number(first(f).slice(0, 4)) === y)) || (y && list.find((f) => Math.abs(Number(first(f).slice(0, 4)) - y) <= 1)) || list.sort((a, b) => first(b).localeCompare(first(a)))[0];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  return {
    releaseDate: first(pick), year: first(pick).slice(0, 4), runtime: pick.runtime,
    directors: [...pick.directors].slice(0, 2), language: [...pick.languages][0] || "",
    genres: [...pick.genres].slice(0, 3).map(cap), cast: [...pick.cast].slice(0, 4), source: "wikidata", wikidata: pick.id,
  };
}
export function filmFactsQuery(title) {
  const t = String(title).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `SELECT ?film ?date ?runtime ?dirLabel ?langLabel ?genreLabel ?castLabel WHERE {
  ?film rdfs:label "${t}"@en; wdt:P31 wd:Q11424.
  OPTIONAL { ?film wdt:P577 ?date } OPTIONAL { ?film wdt:P2047 ?runtime } OPTIONAL { ?film wdt:P57 ?dir }
  OPTIONAL { ?film wdt:P364 ?lang } OPTIONAL { ?film wdt:P136 ?genre } OPTIONAL { ?film wdt:P161 ?cast }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} LIMIT 400`;
}
