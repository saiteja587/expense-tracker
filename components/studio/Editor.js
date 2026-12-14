// Review studio editor: every card format, preview, caption, checklist,
// paid-post label, stats after posting, and posting straight to Instagram
// when the account is connected.
import { useEffect, useMemo, useRef, useState } from "react";
import { apiGet, apiPost } from "../../lib/api";
import { SIZES, STYLES, VERDICTS, effectiveStyle, credits, slidesFor, caption, isPosterStyle, posterSize } from "../../lib/reviewCards";
import { parsePairs } from "../../lib/channelMore";
import { FORMATS, formatSlides, formatCaption, paidLabel, parseItems, CHECKLIST, checksOf, toggleCheck, rateCardFacts, followerTrend } from "../../lib/channel";
import { rankFilms } from "../../lib/movieLab";
import { yearRecap } from "../../lib/movieInsights";
import { drawSlide, loadImage, canvasBlob, shareImages } from "../../lib/reviewCanvas";
import { fileToCompressedDataUrl } from "../../lib/receiptImage";
import { localHHMM } from "../../lib/dates";
import { todayISO } from "../../lib/format";
import { showToast } from "../../lib/toast";
import { withHook, withTags, tagsOf } from "../../lib/channelMore";
import { MoreFormatFields, ReviewExtras, HookField, TagSetPicker, CrossPost, ReelMaker, Schedule, PosterPicker } from "./EditorMore";

export const card = { borderRadius: 18, padding: 16, marginBottom: 16 };
export const fail = (e) => showToast(e.message, "⚠️");
export const H = ({ children, sub }) => <div style={{ marginBottom: 10 }}><div className="lora" style={{ fontSize: 16, fontWeight: 600 }}>{children}</div>{sub && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{sub}</div>}</div>;
export const Group = ({ label, children }) => <div style={{ display: "grid", gap: 3, flex: 1 }}><span className="field-label">{label}</span>{children}</div>;
export const Field = ({ label, children }) => <label style={{ display: "grid", gap: 3, flex: 1 }}><span className="field-label">{label}</span>{children}</label>;
export const Chips = ({ label: l, options, value, onChange, disabled = {} }) => (
  <div role="radiogroup" aria-label={l} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
    {Object.entries(options).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={value === k} disabled={!!disabled[k]} title={disabled[k] || undefined} className={`chip${value === k ? " active" : ""}`} onClick={() => onChange(k)}>{t}</button>)}
  </div>
);
// The editor is four steps; extras fold away under "More" sections.
const STEPS = [["what", "Format"], ["write", "Write"], ["look", "Look"], ["share", "Share"]];
const POPULAR = ["review", "breakdown", "list", "vs", "poll", "series"];
const FORMAT_HELP = {
  review: "Your verdict on one film", vs: "Two films head to head", list: "Your top 5 or top 10", week: "What you watched this week",
  ott: "What to stream this week", year: "Your year in numbers", poll: "Story: watch or skip?", predict: "Trailer guess vs final score",
  quote: "A line from a film", rate: "Your prices, for brands", breakdown: "Scores for story, music, acting…", interval: "Quick Story at the interval",
  pairs: "Liked this? Watch that", person: "Every film of a director or actor, ranked", expect: "Hype vs what you got",
  series: "A web series season", countdown: "Days to a big release",
};
const More = ({ title, children, open }) => (
  <details className="card studio-more" style={{ ...card, padding: 0 }} open={open}>
    <summary style={{ padding: "14px 16px", cursor: "pointer", fontWeight: 600, fontSize: 14.5 }}>{title}</summary>
    <div style={{ display: "grid", gap: 10, padding: "0 16px 16px" }}>{children}</div>
  </details>
);
const FIELDS = ["posterPick", "posterOwn", "posterLayout", "title", "year", "tmdbId", "verdict", "score", "oneLine", "likes", "dislikes", "forWho", "where", "spoilerFree", "style", "size", "pressId", "posted", "link",
  "format", "title2", "verdict2", "score2", "items", "predicted", "quote", "speaker", "heading", "checks", "planOn", "postedOn", "postedTime", "captionLang", "paid", "paidBrand", "reach", "likesN", "comments", "saves", "shares", "views", "igMediaId",
  "breakdown", "half1", "half2", "spoiler", "person", "season", "bestEp", "releaseOn", "hook", "tagSet", "public", "reel",
  "autoPost", "planTime", "igKind", "igTokens", "captionText", "igContainer", "autoError"];
const pick = (o) => Object.fromEntries(FIELDS.filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== "").map((k) => [k, o[k]]));
const num = (v) => (v === "" ? "" : Math.max(0, parseFloat(v) || 0));
const verdictOptions = Object.fromEntries(Object.entries(VERDICTS).map(([k, v]) => [k, `${v.emoji} ${v.en}`]));
const TITLED = ["review", "vs", "poll", "predict", "quote", "breakdown", "interval", "series", "countdown"];
const MORE = ["breakdown", "interval", "pairs", "person", "expect", "series", "countdown"];
// Ticks the given checklist items (keeps the others as they are).
const withChecks = (r, ...keys) => { const s = checksOf(r); keys.forEach((k) => s.add(k)); return CHECKLIST.map(([k]) => k).filter((k) => s.has(k)).join(","); };

export default function Editor({ life, brand, draft, movies, posts, ig, onDone, onNew }) {
  const [r, setR] = useState({ format: "review", ...draft });
  const [facts, setFacts] = useState(null);
  const [posterUrl, setPosterUrl] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoNew, setPhotoNew] = useState(false); // only upload a photo that changed
  const [previews, setPreviews] = useState([]);
  const [lang, setLang] = useState(draft.captionLang || (brand.cardLang === "te" ? "both" : "en"));
  const [busy, setBusy] = useState("");
  const [reel, setReel] = useState(null);
  const [step, setStep] = useState(draft.id ? (draft.posted ? "share" : "look") : draft.title || draft.heading ? "write" : "what");
  const [showAll, setShowAll] = useState(!POPULAR.includes(draft.format || "review"));
  const canvases = useRef([]);
  const tagSets = life.of("tagset");
  const press = life.of("press_image");
  const pressImg = press.find((p) => p.id === Number(r.pressId));
  const fmtKey = r.format || "review";
  const noPosters = fmtKey === "rate" || fmtKey === "year";
  const style = effectiveStyle(noPosters && isPosterStyle(r.style) ? "text" : r.style, brand);
  // Posters for everything else on the card: the film, the second film, list items.
  const [posterMap, setPosterMap] = useState({});
  const posterTitles = useMemo(() => {
    if (fmtKey === "review" || noPosters || brand.commercial) return [];
    const ts = [];
    if (TITLED.includes(fmtKey) || fmtKey === "vs") ts.push(r.title);
    if (fmtKey === "vs") ts.push(r.title2);
    if (["list", "week", "ott", "person"].includes(fmtKey)) ts.push(...parseItems(r.items).map((x) => x.title));
    if (fmtKey === "pairs") ts.push(...parsePairs(r.items).flatMap((x) => [x.liked, x.watch]));
    return [...new Set(ts.map((t) => String(t || "").trim()).filter(Boolean))].slice(0, 12);
  }, [fmtKey, noPosters, brand.commercial, r.title, r.title2, r.items]);
  useEffect(() => {
    if (!posterTitles.length) return;
    let live = true;
    const t = setTimeout(() => apiGet("posters", { titles: posterTitles.join("\n"), tv: fmtKey === "series" ? "1" : "" }).then((d) => live && setPosterMap((m) => ({ ...m, ...d.posters })), () => {}), 600);
    return () => { live = false; clearTimeout(t); };
  }, [posterTitles.join("\n"), fmtKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const posterOf = (t) => posterMap[String(t || "").trim().toLowerCase()] || null;
  // Your choice (picked from TMDB's list, or your own upload) wins over the first match.
  const mainPosterAuto = fmtKey === "review" ? posterUrl : posterOf(r.title);
  const mainPoster = r.posterOwn && photo ? photo : r.posterPick || mainPosterAuto;
  const set = (k) => (v) => setR((x) => ({ ...x, [k]: v }));

  // Facts for a review: TMDB normally; Wikidata in commercial mode.
  useEffect(() => {
    if (fmtKey !== "review" || !r.title?.trim()) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        if (brand.commercial) {
          const d = await apiGet("film-facts", { title: r.title.trim(), year: r.year || "" });
          if (live) { setFacts(d.facts); setPosterUrl(null); }
        } else {
          const d = await apiGet("movie-details", r.tmdbId ? { id: String(r.tmdbId) } : { title: r.title.trim(), year: r.year || "" });
          if (!live) return;
          const x = d.details;
          setFacts(x ? { runtime: x.runtime, language: x.language, genres: x.genres, directors: x.directors, source: "tmdb" } : null);
          setPosterUrl(x?.poster || null);
          if (x && x.providers?.stream?.length) setR((y) => ({ ...y, where: y.where || x.providers.stream.slice(0, 2).map((p) => p.name).join(", ") }));
        }
      } catch { if (live) setFacts(null); }
    }, 500);
    return () => { live = false; clearTimeout(t); };
  }, [r.title, r.year, r.tmdbId, brand.commercial, fmtKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!r.id || !draft.hasPhoto) return;
    apiGet("life-photo", { id: r.id }).then((x) => setPhoto(x.photo || null)).catch(() => {});
  }, [r.id, draft.hasPhoto]);
  const [pressSrc, setPressSrc] = useState(null);
  useEffect(() => {
    setPressSrc(null);
    if (pressImg) apiGet("life-photo", { id: pressImg.id }).then((x) => setPressSrc(x.photo || null)).catch(() => {});
  }, [pressImg?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const followers = followerTrend(life.of("followers"), todayISO())?.now ?? ig?.followers ?? null;
  const cardData = useMemo(() => ({
    ...r,
    stats: fmtKey === "year" ? parseItems(r.items).map((it) => ({ label: it.title, value: it.note })) : undefined,
    rateFacts: fmtKey === "rate" ? rateCardFacts({ followers, posts }) : undefined,
    today: todayISO(),
  }), [r, fmtKey, followers, posts]);
  const creditText = credits({ style, factsSource: fmtKey === "review" ? facts?.source : null, pressFrom: pressImg?.from });
  const slides = useMemo(() => (fmtKey === "review" ? slidesFor(r, r.size) : formatSlides(cardData, r.size)), [r, cardData, fmtKey]);

  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const ps = isPosterStyle(style);
      const items = new Map();
      const [ph, po, po2, pr] = await Promise.all([
        style === "photo" ? loadImage(photo) : null, ps ? loadImage(posterSize(mainPoster, style)) : null,
        ps && fmtKey === "vs" ? loadImage(posterSize(posterOf(r.title2), style)) : null, style === "press" ? loadImage(pressSrc) : null,
        ...(ps ? posterTitles.filter(posterOf).map(async (t) => { const im = await loadImage(posterSize(posterOf(t), style)); if (im) items.set(t.toLowerCase(), im); }) : []),
      ]);
      if (!live) return;
      const draw = (noPoster) => slides.map((s, index) => drawSlide(s, { review: cardData, facts: fmtKey === "review" ? facts : null, brand, style, size: r.size, imgs: noPoster ? { photo: ph, press: pr } : { photo: ph, poster: po, poster2: po2, items, press: pr }, creditText, index, count: slides.length }));
      let cs = draw(false), urls;
      try { urls = cs.map((c) => c.toDataURL("image/jpeg", 0.6)); } catch { cs = draw(true); urls = cs.map((c) => c.toDataURL("image/jpeg", 0.6)); }
      canvases.current = cs;
      setPreviews(urls);
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [cardData, facts, brand, style, photo, posterUrl, pressSrc, slides, creditText, r.size, fmtKey, posterMap]); // eslint-disable-line react-hooks/exhaustive-deps

  const baseBody = fmtKey === "review" ? caption({ ...r, title: r.title || "" }, { lang, facts, creditText }) : [formatCaption(cardData, { lang: lang === "te" ? "te" : "en" }), creditText, fmtKey === "rate" ? "" : "#Movies #MovieReview"].filter(Boolean).join("\n\n");
  const set_ = tagSets.find((s) => s.name === r.tagSet);
  const body = withTags(withHook(baseBody, r.hook), set_ ? tagsOf(set_.tags) : null);
  const text = [paidLabel(r), body].filter(Boolean).join("\n\n");
  const nameOf = () => (r.title || r.heading || FORMATS[fmtKey].label).replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase();

  async function save(extra = {}) {
    const next = { ...r, captionLang: lang, ...extra };
    const item = await life.save({ kind: "review_post", id: r.id, date: r.date || todayISO(), data: pick(next), photo: photoNew ? photo : undefined });
    setPhotoNew(false);
    setR((x) => ({ ...x, ...extra, id: item?.id || x.id }));
    return item;
  }
  async function share() {
    setBusy("share");
    try {
      const blobs = await Promise.all(canvases.current.map(canvasBlob));
      const how = await shareImages(blobs, nameOf(), text);
      try { await navigator.clipboard.writeText(text); showToast(how === "downloaded" ? "Images saved · caption copied" : "Caption copied, paste it in Instagram", "📋"); } catch { /* clipboard blocked */ }
      await save({ checks: withChecks(r, "card") });
    } catch (e) { fail(e); } finally { setBusy(""); }
  }
  async function publish() {
    const kind = r.size === "story" ? "story" : canvases.current.length > 1 ? "carousel" : "feed";
    if (!window.confirm(`Post this ${kind === "story" ? "Story" : kind} to @${ig.username} now?`)) return;
    setBusy("publish");
    try {
      const tokens = [];
      for (const c of canvases.current.slice(0, 10)) tokens.push((await apiPost({ type: "ig-image", data: c.toDataURL("image/jpeg", 0.9) })).token);
      const p = await apiPost({ type: "ig-publish", tokens, kind, caption: text });
      const t = new Date(new Date(p.timestamp).getTime() + 5.5 * 3600000).toISOString();
      await save({ posted: true, igMediaId: p.id, link: p.permalink || r.link, postedOn: t.slice(0, 10), postedTime: t.slice(11, 16), checks: withChecks(r, "card", "posted") });
      showToast("Posted on Instagram", "🎉");
    } catch (e) { fail(e); } finally { setBusy(""); }
  }
  async function pickPosterFile(file) {
    try { setPhoto(await fileToCompressedDataUrl(file, { maxDimension: 1400, quality: 0.85 })); setPhotoNew(true); setR((x) => ({ ...x, posterOwn: true })); } catch (err) { fail(err); }
  }
  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { setPhoto(await fileToCompressedDataUrl(file, { maxDimension: 1400, quality: 0.8 })); setPhotoNew(true); setR((x) => ({ ...x, style: "photo", posterOwn: false })); } catch (err) { fail(err); }
  }
  const pickMovie = (title, key = "title") => {
    const m = movies.find((x) => x.title === title);
    if (key !== "title") return setR((x) => ({ ...x, [key]: title }));
    setR((x) => ({ ...x, title, ...(m ? { tmdbId: m.tmdbId || undefined, year: m.date.slice(0, 4), score: x.score || (m.rating ? m.rating * 2 : ""), oneLine: x.oneLine || m.review || "", where: x.where || (m.venueType === "OTT" ? m.venueName : "In theatres") } : {}) }));
  };
  // Fill list-like cards from your diary.
  function fill() {
    const today = todayISO();
    const since = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    const row = (m) => [m.title, m.review || "", m.rating ? m.rating * 2 : ""].join(" | ").replace(/( \| )+$/, "");
    let items = "";
    if (fmtKey === "week") items = movies.filter((m) => m.date >= since(7) && m.date <= today).map(row).join("\n");
    if (fmtKey === "ott") items = movies.filter((m) => m.venueType === "OTT" && m.date >= since(14) && m.date <= today).map((m) => [m.title, m.venueName, m.rating ? m.rating * 2 : ""].join(" | ")).join("\n");
    if (fmtKey === "list") items = rankFilms(movies, [...life.of("duel")].sort((a, b) => a.id - b.id), today).slice(0, 5).map((f) => f.title).join("\n");
    if (fmtKey === "year") {
      const y = yearRecap({ movies, meta: {}, year: today.slice(0, 4), todayIso: today });
      if (y) items = [["Movies watched", y.viewings], ["In theatres", y.theatre], ["Streamed", y.streamed], ["Favourite theatre", y.favTheatre], ["Top rated", y.topRated?.title], ["Watched most with", y.topCompanion]].filter(([, v]) => v).map(([l, v]) => `${l} | ${v}`).join("\n");
    }
    if (!items) return showToast("Nothing in your diary for that yet", "🤷");
    setR((x) => ({ ...x, items }));
  }

  const formatFields = {
    vs: (<>
      <Field label="First film"><input list="studio-movies" aria-label="First film" value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} maxLength={120} /></Field>
      <Chips label="First verdict" options={verdictOptions} value={r.verdict} onChange={set("verdict")} />
      <Field label="First score /10"><input aria-label="First score" type="number" step="0.5" value={r.score ?? ""} onChange={(e) => set("score")(Math.min(10, num(e.target.value)))} /></Field>
      <Field label="Second film"><input list="studio-movies" aria-label="Second film" value={r.title2 || ""} onChange={(e) => set("title2")(e.target.value)} maxLength={120} /></Field>
      <Chips label="Second verdict" options={verdictOptions} value={r.verdict2} onChange={set("verdict2")} />
      <Field label="Second score /10"><input aria-label="Second score" type="number" step="0.5" value={r.score2 ?? ""} onChange={(e) => set("score2")(Math.min(10, num(e.target.value)))} /></Field>
      <Field label="Your call"><input aria-label="Your call" value={r.oneLine || ""} onChange={(e) => set("oneLine")(e.target.value)} maxLength={140} /></Field>
    </>),
    list: null, week: null, ott: null, year: null,
    poll: (<>
      <Field label="Film"><input list="studio-movies" aria-label="Film" value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} maxLength={120} /></Field>
      <Field label="Question"><input aria-label="Question" value={r.heading || ""} onChange={(e) => set("heading")(e.target.value)} placeholder="Watch or skip?" maxLength={80} /></Field>
    </>),
    predict: (<>
      <Field label="Film"><input list="studio-movies" aria-label="Film" value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} maxLength={120} /></Field>
      <div style={{ display: "flex", gap: 8 }}>
        <Field label="Expected /10"><input aria-label="Expected" type="number" step="0.5" value={r.predicted ?? ""} onChange={(e) => set("predicted")(Math.min(10, num(e.target.value)))} /></Field>
        <Field label="Got /10"><input aria-label="Got" type="number" step="0.5" value={r.score ?? ""} onChange={(e) => set("score")(Math.min(10, num(e.target.value)))} /></Field>
      </div>
      <Field label="One line"><input aria-label="One line" value={r.oneLine || ""} onChange={(e) => set("oneLine")(e.target.value)} maxLength={140} /></Field>
    </>),
    quote: (<>
      <Field label="Quote (keep it short)"><textarea aria-label="Quote" rows={3} value={r.quote || ""} onChange={(e) => set("quote")(e.target.value)} maxLength={220} /></Field>
      <div style={{ display: "flex", gap: 8 }}>
        <Field label="Who says it"><input aria-label="Who says it" value={r.speaker || ""} onChange={(e) => set("speaker")(e.target.value)} maxLength={80} /></Field>
        <Field label="Film"><input list="studio-movies" aria-label="Film" value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} maxLength={120} /></Field>
      </div>
    </>),
    rate: <div style={{ fontSize: 13, color: "var(--muted)" }}>Uses your Brand (niche, rates, email), your latest follower count and post stats.</div>,
  };
  const listLike = ["list", "week", "ott", "year"].includes(fmtKey);

  const goStep = (s) => { setStep(s); if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" }); };
  const stepIndex = STEPS.findIndex(([k]) => k === step);
  const posterWhy = brand.commercial ? "Posters are off because Commercial mode is on (More → Brand)." : noPosters ? "This format doesn't use posters." : "";
  const shown = showAll ? Object.keys(FORMATS) : POPULAR;

  return (
    <div className="studio-editor" style={{ display: "grid", gap: 14 }}>
      <datalist id="studio-movies">{[...new Set(movies.map((m) => m.title))].slice(0, 200).map((t) => <option key={t} value={t} />)}</datalist>

      <div className="studio-steps" role="tablist" aria-label="Steps">
        <button type="button" className="chip" onClick={onDone} aria-label="Back">←</button>
        {STEPS.map(([k, l], i) => <button key={k} type="button" role="tab" aria-selected={step === k} className={`studio-step${step === k ? " active" : ""}${i < stepIndex ? " done" : ""}`} onClick={() => goStep(k)}><b>{i + 1}</b> {l}</button>)}
      </div>

      <section className={`card studio-preview${step === "look" || step === "share" ? "" : " studio-preview-desk"}`} style={{ ...card, display: "grid", gap: 10 }} aria-label="Card">
        <div className="h-scroll" data-no-tab-swipe="1" style={{ gap: 10 }} aria-label="Preview">
          {previews.map((u, i) => <img key={i} src={u} alt={`Card ${i + 1} of ${previews.length}`} style={{ width: r.size === "story" ? 180 : 230, borderRadius: 10, flexShrink: 0, boxShadow: "var(--shadow-sm)" }} />)}
        </div>
        {creditText && <div style={{ fontSize: 12, color: "var(--muted)" }}>Credit on the card: {creditText}</div>}
      </section>

      {step === "what" && (
        <section className="card" style={{ ...card, display: "grid", gap: 12 }} aria-label="Format">
          <H sub="Tap one to start. You can change it later.">{r.id ? "Edit post" : "New post"}: what are you making?</H>
          <div className="format-grid" role="radiogroup" aria-label="Format">
            {shown.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={fmtKey === k} className={`format-tile${fmtKey === k ? " active" : ""}`}
                onClick={() => { setR((x) => ({ ...x, format: k, size: ["poll", "interval", "countdown"].includes(k) ? "story" : x.size })); goStep("write"); }}>
                <span style={{ fontSize: 24 }}>{FORMATS[k].emoji}</span><b>{FORMATS[k].label}</b><span>{FORMAT_HELP[k]}</span>
              </button>
            ))}
          </div>
          {!showAll && <button type="button" className="chip" style={{ justifySelf: "start" }} onClick={() => setShowAll(true)}>More formats ({Object.keys(FORMATS).length - POPULAR.length})</button>}
        </section>
      )}

      {step === "write" && (
        <section className="card" style={{ ...card, display: "grid", gap: 10 }} aria-label="Post">
          <H sub={FORMAT_HELP[fmtKey]}>{FORMATS[fmtKey].emoji} {FORMATS[fmtKey].label}</H>
          {fmtKey === "review" && (<>
            <Field label="Film"><input list="studio-movies" aria-label="Film" value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} placeholder="Pick from your diary or type a title" maxLength={120} /></Field>
            <Group label="Verdict"><Chips label="Verdict" options={verdictOptions} value={r.verdict} onChange={set("verdict")} /></Group>
            <div style={{ display: "flex", gap: 8 }}>
              <Field label="Score /10"><input aria-label="Score" type="number" min="0" max="10" step="0.5" value={r.score ?? ""} onChange={(e) => set("score")(e.target.value === "" ? "" : Math.min(10, num(e.target.value)))} style={{ width: 90 }} /></Field>
              <Field label="Where to watch"><input aria-label="Where to watch" value={r.where || ""} onChange={(e) => set("where")(e.target.value)} placeholder="In theatres / Netflix" maxLength={80} /></Field>
            </div>
            <Field label="One line"><input aria-label="One line" value={r.oneLine || ""} onChange={(e) => set("oneLine")(e.target.value)} placeholder="Your verdict in one sentence" maxLength={140} /></Field>
            <Field label="What works (one per line)"><textarea aria-label="What works" rows={3} value={r.likes || ""} onChange={(e) => set("likes")(e.target.value)} maxLength={400} /></Field>
            <Field label="What doesn't (one per line)"><textarea aria-label="What doesn't" rows={3} value={r.dislikes || ""} onChange={(e) => set("dislikes")(e.target.value)} maxLength={400} /></Field>
            <Field label="Watch it if…"><input aria-label="Watch it if" value={r.forWho || ""} onChange={(e) => set("forWho")(e.target.value)} placeholder="you love slow-burn thrillers" maxLength={160} /></Field>
            <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!r.spoilerFree} onChange={(e) => set("spoilerFree")(e.target.checked)} style={{ width: 18, height: 18 }} /> No spoilers badge</label>
            <ReviewExtras r={r} setR={setR} />
          </>)}
          {formatFields[fmtKey]}
          {MORE.includes(fmtKey) && <MoreFormatFields fmt={fmtKey} r={r} setR={setR} pickMovie={pickMovie} posts={posts} />}
          {fmtKey === "interval" && onNew && r.title && <button type="button" className="chip" style={{ justifySelf: "start" }} onClick={() => save().then(() => onNew({ format: "review", title: r.title, tmdbId: r.tmdbId, year: r.year, half1: r.half1, verdict: "theatre", style: "text", size: "carousel", spoilerFree: true }), fail)}>Start the full review →</button>}
          {listLike && (<>
            <Field label="Heading"><input aria-label="Heading" value={r.heading || ""} onChange={(e) => set("heading")(e.target.value)} placeholder={fmtKey === "year" ? "My 2026 in movies" : "Leave empty for the default"} maxLength={80} /></Field>
            <Field label={fmtKey === "year" ? "Stats: label | value, one per line" : "One per line: Title | note | score"}><textarea aria-label="Items" rows={6} value={r.items || ""} onChange={(e) => set("items")(e.target.value)} maxLength={1500} /></Field>
            <button type="button" className="chip" style={{ justifySelf: "start" }} onClick={fill}>Fill from my diary</button>
          </>)}
          {fmtKey === "rate" && <div style={{ fontSize: 12, color: "var(--muted)" }}>Followers: {followers != null ? followers.toLocaleString("en-IN") : "add a count on the Stats tab"}</div>}
        </section>
      )}

      {step === "look" && (
        <section className="card" style={{ ...card, display: "grid", gap: 12 }} aria-label="Look">
          <H sub="The preview updates as you choose.">How it looks</H>
          <Group label="Size"><Chips label="Size" options={Object.fromEntries(Object.entries(SIZES).map(([k, s]) => [k, s.label]))} value={r.size} onChange={set("size")} /></Group>
          <Group label="Background">
            <Chips label="Style" options={STYLES} value={style} onChange={set("style")} disabled={{ poster: posterWhy, fullposter: posterWhy, press: press.length ? "" : "Add an image to the press kit first" }} />
          </Group>
          {posterWhy && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{posterWhy}</div>}
          {!press.length && <div style={{ fontSize: 12, color: "var(--muted)" }}>Press kit: add official images under More → Press kit.</div>}
          {isPosterStyle(style) && (<>
            <PosterPicker title={fmtKey === "vs" ? r.title : r.title} tmdbId={fmtKey === "review" ? r.tmdbId : null} tv={fmtKey === "series"} value={r.posterOwn ? "own" : r.posterPick || mainPosterAuto || ""}
              onPick={(url) => setR((x) => ({ ...x, posterPick: url, posterOwn: false }))} onUpload={pickPosterFile} ownSrc={r.posterOwn ? photo : null} />
            {fmtKey === "review" && style === "poster" && <Group label="Poster layout"><Chips label="Poster layout" options={{ side: "Beside the text", top: "Big on top", framed: "Framed" }} value={r.posterLayout || "side"} onChange={set("posterLayout")} /></Group>}
            <div style={{ fontSize: 12, color: "var(--warn)" }}>Posters belong to the studio. The credit is added for you; for paid posts use your own image or a press kit.{style === "fullposter" ? " A full poster is the riskiest style." : ""}</div>
          </>)}
          {style === "photo" && <label className="chip" style={{ justifySelf: "start" }}>{photo && !r.posterOwn ? "Change photo" : "📷 Choose your photo"}<input type="file" accept="image/*" onChange={pickPhoto} style={{ display: "none" }} /></label>}
          {style === "press" && <select aria-label="Press image" value={r.pressId || ""} onChange={(e) => set("pressId")(e.target.value)}><option value="">Choose an image</option>{press.map((p) => <option key={p.id} value={p.id}>{p.title} · from {p.from}</option>)}</select>}
        </section>
      )}

      {step === "share" && (<>
        <section className="card" style={{ ...card, display: "grid", gap: 10 }} aria-label="Caption">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><H>Caption</H><Chips label="Caption language" options={{ en: "English", te: "తెలుగు", both: "Both" }} value={lang} onChange={setLang} /></div>
          <textarea aria-label="Caption text" readOnly rows={7} value={text} style={{ fontSize: 13 }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" style={{ flex: "2 1 160px" }} disabled={!!busy || !previews.length} onClick={share}>{busy === "share" ? "Making images…" : `Share ${previews.length > 1 ? `${previews.length} images` : "image"}`}</button>
            <button type="button" className="btn btn-secondary" style={{ flex: "1 1 120px" }} onClick={() => navigator.clipboard?.writeText(text).then(() => showToast("Caption copied", "📋"), () => showToast("Select the text and copy it", "⚠️"))}>Copy caption</button>
            {ig?.connected && !r.posted && <button type="button" className="btn btn-primary" style={{ flex: "1 1 100%" }} disabled={!!busy || !previews.length} onClick={publish}>{busy === "publish" ? "Posting…" : `Post to @${ig.username} now`}</button>}
          </div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Share saves the images (or opens your phone&apos;s share sheet) and copies the caption, ready to paste in Instagram.</div>
        </section>

        <More title="✍️ Opening line & hashtags">
          {fmtKey !== "rate" && <HookField r={r} setR={setR} lang={lang} />}
          <TagSetPicker sets={tagSets} value={r.tagSet} onChange={set("tagSet")} />
        </More>
        <More title="🎞️ Make a Reel">
          <ReelMaker canvases={canvases} brand={brand} ig={ig} posted={r.posted} reel={reel} onReel={setReel} caption={text}
            onPosted={async (p) => { const t = new Date(new Date(p.timestamp).getTime() + 5.5 * 3600000).toISOString(); await save({ posted: true, reel: true, igMediaId: p.id, link: p.permalink || r.link, postedOn: t.slice(0, 10), postedTime: t.slice(11, 16), checks: withChecks(r, "card", "posted") }); }} />
        </More>
        <More title="📅 Plan a date / auto-post" open={!!(r.planOn || r.autoPost)}>
          <Field label="Plan to post on"><input type="date" aria-label="Plan to post on" value={r.planOn || ""} onChange={(e) => set("planOn")(e.target.value)} /></Field>
          <Schedule r={r} setR={setR} save={save} canvases={canvases} reel={reel} caption={text} ig={ig} life={life} />
        </More>
        <More title="📣 Copy for other apps"><CrossPost text={text} handle={brand.handle} link={r.link} /></More>
        <More title={r.paid ? "💰 Paid post (on)" : "💰 Paid or sponsored?"} open={!!r.paid}>
          <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!r.paid} onChange={(e) => set("paid")(e.target.checked)} style={{ width: 18, height: 18 }} /> Paid or sponsored post</label>
          {r.paid && <><input aria-label="Paid by" value={r.paidBrand || ""} onChange={(e) => set("paidBrand")(e.target.value)} placeholder="Brand that paid" maxLength={80} /><div style={{ fontSize: 12, color: "var(--muted)" }}>Adds &quot;#ad · Paid partnership&quot; to the top of the caption and the card, as India&apos;s advertising rules (ASCI) require. Also turn on Instagram&apos;s own &quot;Paid partnership&quot; label when posting.</div></>}
        </More>
        {fmtKey === "review" && (
          <More title="✅ Release-day checklist">
            {CHECKLIST.map(([k, l]) => <label key={k} style={{ display: "flex", gap: 8, fontSize: 13.5, padding: "3px 0" }}><input type="checkbox" checked={checksOf(r).has(k)} onChange={() => set("checks")(toggleCheck(r, k))} style={{ width: 18, height: 18 }} /> {l}</label>)}
          </More>
        )}
        <More title={r.posted ? "📈 Posted · add the numbers" : "📈 After posting"} open={!!r.posted}>
          <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!r.posted} onChange={(e) => { const extra = { posted: e.target.checked, ...(e.target.checked && !r.postedOn ? { postedOn: todayISO(), postedTime: localHHMM() } : {}) }; setR((x) => ({ ...x, ...extra })); save(extra).catch(fail); }} style={{ width: 18, height: 18 }} /> Posted on Instagram</label>
          {r.posted && (<>
            <input aria-label="Post link" value={r.link || ""} onChange={(e) => set("link")(e.target.value)} placeholder="Link to the post (optional)" />
            {brand.pageOn && <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!r.public} onChange={(e) => { const on = e.target.checked; setR((x) => ({ ...x, public: on })); save({ public: on }).then(() => showToast(on ? "On your bio page" : "Hidden from your bio page", "🔗"), fail); }} style={{ width: 18, height: 18 }} /> Show on my bio page</label>}
            <div style={{ display: "flex", gap: 8 }}>
              <Field label="Posted on"><input type="date" value={r.postedOn || ""} onChange={(e) => set("postedOn")(e.target.value)} /></Field>
              <Field label="At"><input type="time" value={r.postedTime || ""} onChange={(e) => set("postedTime")(e.target.value)} /></Field>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>A few days later, copy the numbers from Instagram (or press Sync on the Stats tab if your account is connected):</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {[["reach", "Reach"], ["likesN", "Likes"], ["comments", "Comments"], ["saves", "Saves"], ["shares", "Shares"], ["views", "Views"]].map(([k, l]) => <Field key={k} label={l}><input aria-label={l} type="number" inputMode="numeric" min="0" value={r[k] ?? ""} onChange={(e) => set(k)(e.target.value === "" ? "" : Math.round(num(e.target.value)))} /></Field>)}
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => save().then(() => showToast("Saved", "📈"), fail)}>Save numbers</button>
            {r.paid && <div style={{ fontSize: 12.5 }}>Paid post: add the payment under More → Business so it counts in your channel money{r.paidBrand ? ` (${r.paidBrand})` : ""}.</div>}
          </>)}
        </More>
      </>)}

      <div className="studio-bar">
        {stepIndex > 0 && <button type="button" className="btn btn-secondary" onClick={() => goStep(STEPS[stepIndex - 1][0])}>← {STEPS[stepIndex - 1][1]}</button>}
        <button type="button" className="btn btn-secondary" style={{ flex: 1 }} disabled={!!busy} onClick={() => save().then(() => showToast("Draft saved", "💾"), fail)}>Save draft</button>
        {stepIndex < STEPS.length - 1 && <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => goStep(STEPS[stepIndex + 1][0])}>Next: {STEPS[stepIndex + 1][1]} →</button>}
      </div>
    </div>
  );
}
