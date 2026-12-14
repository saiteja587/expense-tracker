// Review studio: Instagram cards (post, story, carousel) in your own style,
// a caption in English / Telugu, your branding, and a press-kit folder.
// Commercial mode keeps studio posters and TMDB data off public cards.
import { useEffect, useMemo, useRef, useState } from "react";
import { Instagram, Trash2, Pencil } from "lucide-react";
import { useLife } from "../lib/useLife";
import { apiGet } from "../lib/api";
import { mapMovie } from "../lib/ledger";
import { SIZES, STYLES, FONTS, DEFAULT_BRAND, VERDICTS, effectiveStyle, credits, slidesFor, caption } from "../lib/reviewCards";
import { drawSlide, loadImage, canvasBlob, shareImages } from "../lib/reviewCanvas";
import { fileToCompressedDataUrl } from "../lib/receiptImage";
import { todayISO } from "../lib/format";
import { showToast } from "../lib/toast";
import PageHeader, { Loading, pageStyle } from "../components/PageHeader";

const card = { borderRadius: 18, padding: 16, marginBottom: 16 };
const BRAND_FIELDS = Object.keys(DEFAULT_BRAND);
const REVIEW_FIELDS = ["title", "year", "tmdbId", "verdict", "score", "oneLine", "likes", "dislikes", "forWho", "where", "spoilerFree", "style", "size", "pressId", "posted", "link"];
const pickFields = (o, fs) => Object.fromEntries(fs.filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== "").map((k) => [k, o[k]]));
const fail = (e) => showToast(e.message, "⚠️");
const H = ({ children, sub }) => <div style={{ marginBottom: 10 }}><div className="lora" style={{ fontSize: 16, fontWeight: 600 }}>{children}</div>{sub && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{sub}</div>}</div>;
const Field = ({ label, children }) => <label style={{ display: "grid", gap: 3 }}><span className="field-label">{label}</span>{children}</label>;
const Chips = ({ label: l, options, value, onChange, disabled = {} }) => (
  <div role="radiogroup" aria-label={l} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
    {Object.entries(options).map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={value === k} disabled={!!disabled[k]} title={disabled[k] || undefined} className={`chip${value === k ? " active" : ""}`} onClick={() => onChange(k)}>{t}</button>)}
  </div>
);

function Brand({ life, brand }) {
  const [f, setF] = useState(brand);
  useEffect(() => setF(brand), [brand]);
  const saved = life.of("ig_brand")[0];
  async function save(e) {
    e.preventDefault();
    try { await life.save({ kind: "ig_brand", id: saved?.id, data: { ...pickFields(f, BRAND_FIELDS), commercial: !!f.commercial } }); showToast("Brand saved", "🎨"); } catch (err) { fail(err); }
  }
  return (
    <form onSubmit={save} className="card" style={{ ...card, display: "grid", gap: 10 }}>
      <H sub="Used on every card.">Your brand</H>
      <Field label="Instagram handle"><input value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value.replace(/\s/g, "") })} placeholder="yourchannel" maxLength={40} /></Field>
      <div style={{ display: "flex", gap: 12 }}>
        <Field label="Accent"><input type="color" value={f.accent} onChange={(e) => setF({ ...f, accent: e.target.value })} style={{ width: 70, height: 40, padding: 2 }} /></Field>
        <Field label="Background"><input type="color" value={f.bg} onChange={(e) => setF({ ...f, bg: e.target.value })} style={{ width: 70, height: 40, padding: 2 }} /></Field>
      </div>
      <Field label="Font"><Chips label="Font" options={{ serif: "Classic", sans: "Clean", mono: "Typewriter" }} value={f.font} onChange={(font) => setF({ ...f, font })} /></Field>
      <Field label="Card language"><Chips label="Card language" options={{ en: "English", te: "తెలుగు" }} value={f.cardLang} onChange={(cardLang) => setF({ ...f, cardLang })} /></Field>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13.5 }}>
        <input type="checkbox" checked={!!f.commercial} onChange={(e) => setF({ ...f, commercial: e.target.checked })} style={{ width: 20, height: 20, marginTop: 2 }} />
        <span><b>Commercial mode</b><span style={{ display: "block", color: "var(--muted)", fontSize: 12.5 }}>For a channel that earns money. No studio posters and no TMDB data on cards; facts come from Wikidata (free for any use). Your photos and press-kit images you have permission for still work.</span></span>
      </label>
      <button type="submit" className="btn btn-primary">Save brand</button>
    </form>
  );
}

function PressKit({ life }) {
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const items = life.of("press_image");
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { const photo = await fileToCompressedDataUrl(file, { maxDimension: 1400, quality: 0.8 }); setF((x) => ({ ...x, photo })); } catch (err) { fail(err); }
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try { await life.save({ kind: "press_image", date: todayISO(), photo: f.photo, data: { title: f.title, from: f.from, note: f.note } }); setF(null); } catch (err) { fail(err); } finally { setBusy(false); }
  }
  return (
    <section className="card" style={card} aria-label="Press kit">
      <H sub="Official images you were given permission to use, with who gave it.">Press kit</H>
      {items.map((p) => (
        <div key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 }}>
          <span><b>{p.title}</b><span style={{ color: "var(--muted)" }}> · from {p.from} · {p.date}{p.note ? ` · ${p.note}` : ""}</span></span>
          <button type="button" className="icon-btn danger" aria-label={`Remove ${p.title} image`} onClick={() => life.remove(p.id, "Remove this image?")}><Trash2 size={15} /></button>
        </div>
      ))}
      {f ? (
        <form onSubmit={save} style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <input aria-label="Film" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Film" maxLength={120} />
          <input aria-label="Permission from" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} placeholder="Who gave permission (e.g. XYZ PR team, email 3 Dec)" maxLength={100} />
          <input aria-label="Note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Conditions, if any (optional)" maxLength={200} />
          <label className="chip" style={{ justifySelf: "start" }}>{f.photo ? "Image added ✓" : "🖼️ Choose image"}<input type="file" accept="image/*" onChange={pick} style={{ display: "none" }} /></label>
          <button type="submit" className="btn btn-primary" disabled={busy || !f.title.trim() || !f.from.trim() || !f.photo}>Save</button>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ title: "", from: "", note: "" })}>Add an image</button>}
    </section>
  );
}

function Editor({ life, brand, draft, movies, onDone }) {
  const [r, setR] = useState(draft);
  const [facts, setFacts] = useState(null);
  const [posterUrl, setPosterUrl] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoNew, setPhotoNew] = useState(false); // only upload a photo that changed
  const [previews, setPreviews] = useState([]);
  const [lang, setLang] = useState(brand.cardLang === "te" ? "both" : "en");
  const [busy, setBusy] = useState(false);
  const canvases = useRef([]);
  const press = life.of("press_image");
  const pressImg = press.find((p) => p.id === Number(r.pressId));
  const style = effectiveStyle(r.style, brand);
  const set = (k) => (v) => setR((x) => ({ ...x, [k]: v }));

  // Facts: TMDB normally; Wikidata in commercial mode (free for any use).
  useEffect(() => {
    if (!r.title?.trim()) return;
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
          if (x && !r.where && x.providers?.stream?.length) setR((y) => ({ ...y, where: y.where || x.providers.stream.slice(0, 2).map((p) => p.name).join(", ") }));
        }
      } catch { if (live) setFacts(null); }
    }, 500);
    return () => { live = false; clearTimeout(t); };
  }, [r.title, r.year, r.tmdbId, brand.commercial]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!r.id || !draft.hasPhoto) return;
    apiGet("life-photo", { id: r.id }).then((x) => setPhoto(x.photo || null)).catch(() => {});
  }, [r.id, draft.hasPhoto]);
  const [pressSrc, setPressSrc] = useState(null);
  useEffect(() => {
    setPressSrc(null);
    if (pressImg) apiGet("life-photo", { id: pressImg.id }).then((x) => setPressSrc(x.photo || null)).catch(() => {});
  }, [pressImg?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const creditText = credits({ style, factsSource: facts?.source, pressFrom: pressImg?.from });
  const slides = useMemo(() => slidesFor(r, r.size), [r]);

  // Redraw the preview a moment after typing stops.
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const [ph, po, pr] = await Promise.all([style === "photo" ? loadImage(photo) : null, style === "poster" ? loadImage(posterUrl) : null, style === "press" ? loadImage(pressSrc) : null]);
      if (!live) return;
      const draw = (noPoster) => slides.map((s, index) => drawSlide(s, { review: r, facts, brand, style, size: r.size, imgs: { photo: ph, poster: noPoster ? null : po, press: pr }, creditText, index, count: slides.length }));
      let cs = draw(false), urls;
      try { urls = cs.map((c) => c.toDataURL("image/jpeg", 0.6)); } catch { cs = draw(true); urls = cs.map((c) => c.toDataURL("image/jpeg", 0.6)); }
      canvases.current = cs;
      setPreviews(urls);
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [r, facts, brand, style, photo, posterUrl, pressSrc, slides, creditText]);

  const text = caption({ ...r, title: r.title || "" }, { lang, facts, creditText });
  async function save(extra = {}) {
    const data = pickFields({ ...r, ...extra }, REVIEW_FIELDS);
    const item = await life.save({ kind: "review_post", id: r.id, date: r.date || todayISO(), data, photo: photoNew ? photo : undefined });
    setPhotoNew(false);
    setR((x) => ({ ...x, ...extra, id: item?.id || x.id }));
    return item;
  }
  async function share() {
    setBusy(true);
    try {
      const blobs = await Promise.all(canvases.current.map(canvasBlob));
      const how = await shareImages(blobs, (r.title || "review").replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase(), text);
      try { await navigator.clipboard.writeText(text); showToast(how === "downloaded" ? "Images saved · caption copied" : "Caption copied, paste it in Instagram", "📋"); } catch { /* clipboard blocked */ }
      await save();
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { setPhoto(await fileToCompressedDataUrl(file, { maxDimension: 1400, quality: 0.8 })); setPhotoNew(true); setR((x) => ({ ...x, style: "photo" })); } catch (err) { fail(err); }
  }
  const pickMovie = (title) => {
    const m = movies.find((x) => x.title === title);
    setR((x) => ({ ...x, title, ...(m ? { tmdbId: m.tmdbId || undefined, year: m.date.slice(0, 4), score: x.score || (m.rating ? m.rating * 2 : ""), oneLine: x.oneLine || m.review || "", where: x.where || (m.venueType === "OTT" ? m.venueName : "In theatres") } : {}) }));
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <section className="card" style={{ ...card, display: "grid", gap: 10 }} aria-label="Review">
        <div style={{ display: "flex", justifyContent: "space-between" }}><H>{r.id ? "Edit review" : "New review"}</H><button type="button" className="chip" onClick={onDone}>Back</button></div>
        <Field label="Film">
          <input list="studio-movies" aria-label="Film" value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} placeholder="Pick from your diary or type a title" maxLength={120} />
        </Field>
        <datalist id="studio-movies">{[...new Set(movies.map((m) => m.title))].slice(0, 200).map((t) => <option key={t} value={t} />)}</datalist>
        <Field label="Verdict"><Chips label="Verdict" options={Object.fromEntries(Object.entries(VERDICTS).map(([k, v]) => [k, `${v.emoji} ${v.en}`]))} value={r.verdict} onChange={set("verdict")} /></Field>
        <div style={{ display: "flex", gap: 8 }}>
          <Field label="Score /10"><input aria-label="Score" type="number" min="0" max="10" step="0.5" value={r.score ?? ""} onChange={(e) => set("score")(e.target.value === "" ? "" : Math.min(10, Math.max(0, parseFloat(e.target.value) || 0)))} style={{ width: 90 }} /></Field>
          <Field label="Where to watch"><input aria-label="Where to watch" value={r.where || ""} onChange={(e) => set("where")(e.target.value)} placeholder="In theatres / Netflix" maxLength={80} /></Field>
        </div>
        <Field label="One line"><input aria-label="One line" value={r.oneLine || ""} onChange={(e) => set("oneLine")(e.target.value)} placeholder="Your verdict in one sentence" maxLength={140} /></Field>
        <Field label="What works (one per line)"><textarea aria-label="What works" rows={3} value={r.likes || ""} onChange={(e) => set("likes")(e.target.value)} maxLength={400} /></Field>
        <Field label="What doesn't (one per line)"><textarea aria-label="What doesn't" rows={3} value={r.dislikes || ""} onChange={(e) => set("dislikes")(e.target.value)} maxLength={400} /></Field>
        <Field label="Watch it if…"><input aria-label="Watch it if" value={r.forWho || ""} onChange={(e) => set("forWho")(e.target.value)} placeholder="you love slow-burn thrillers" maxLength={160} /></Field>
        <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!r.spoilerFree} onChange={(e) => set("spoilerFree")(e.target.checked)} style={{ width: 18, height: 18 }} /> No spoilers badge</label>
      </section>

      <section className="card" style={{ ...card, display: "grid", gap: 10 }} aria-label="Card">
        <Field label="Size"><Chips label="Size" options={Object.fromEntries(Object.entries(SIZES).map(([k, s]) => [k, s.label]))} value={r.size} onChange={set("size")} /></Field>
        <Field label="Style">
          <Chips label="Style" options={STYLES} value={style} onChange={set("style")} disabled={{ poster: brand.commercial ? "Off in commercial mode" : !posterUrl ? "No poster found" : "", press: press.length ? "" : "Add an image to the press kit first" }} />
        </Field>
        {style === "photo" && <label className="chip" style={{ justifySelf: "start" }}>{photo ? "Change photo" : "📷 Choose your photo"}<input type="file" accept="image/*" onChange={pickPhoto} style={{ display: "none" }} /></label>}
        {style === "photo" && <div style={{ fontSize: 12, color: "var(--muted)" }}>Your own photo: the theatre, your ticket, popcorn, you. Not a photo of the screen.</div>}
        {style === "press" && <select aria-label="Press image" value={r.pressId || ""} onChange={(e) => set("pressId")(e.target.value)}><option value="">Choose an image</option>{press.map((p) => <option key={p.id} value={p.id}>{p.title} · from {p.from}</option>)}</select>}
        {style === "poster" && <div style={{ fontSize: 12, color: "var(--warn)" }}>Posters belong to the studio. The credit is added for you; for paid posts, ask for a press kit instead.</div>}
        <div className="h-scroll" data-no-tab-swipe="1" style={{ gap: 10 }} aria-label="Preview">
          {previews.map((u, i) => <img key={i} src={u} alt={`Card ${i + 1} of ${previews.length}`} style={{ width: r.size === "story" ? 180 : 230, borderRadius: 10, flexShrink: 0, boxShadow: "var(--shadow-sm)" }} />)}
        </div>
        {creditText && <div style={{ fontSize: 12, color: "var(--muted)" }}>Credit on the card: {creditText}</div>}
      </section>

      <section className="card" style={{ ...card, display: "grid", gap: 10 }} aria-label="Caption">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><H>Caption</H><Chips label="Caption language" options={{ en: "English", te: "తెలుగు", both: "Both" }} value={lang} onChange={setLang} /></div>
        <textarea aria-label="Caption text" readOnly rows={8} value={text} style={{ fontSize: 13 }} />
        <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard?.writeText(text).then(() => showToast("Caption copied", "📋"), () => showToast("Select the text and copy it", "⚠️"))}>Copy caption</button>
        {lang !== "en" && <div style={{ fontSize: 12, color: "var(--muted)" }}>The Telugu phrases are fixed templates; give them a read before posting.</div>}
      </section>

      <div style={{ display: "flex", gap: 8, position: "sticky", bottom: 80 }}>
        <button type="button" className="btn btn-secondary" style={{ flex: 1 }} disabled={busy || !r.title?.trim()} onClick={() => save().then(() => showToast("Draft saved", "💾"), fail)}>Save draft</button>
        <button type="button" className="btn btn-primary" style={{ flex: 2 }} disabled={busy || !r.title?.trim() || !previews.length} onClick={share}>{busy ? "Making images…" : `Share ${previews.length > 1 ? `${previews.length} images` : "image"}`}</button>
      </div>
      <section className="card" style={{ ...card, display: "grid", gap: 8 }} aria-label="Posted">
        <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!r.posted} onChange={(e) => save({ posted: e.target.checked }).catch(fail)} disabled={!r.title?.trim()} style={{ width: 18, height: 18 }} /> Posted on Instagram</label>
        {r.posted && <input aria-label="Post link" value={r.link || ""} onChange={(e) => set("link")(e.target.value)} onBlur={() => save().catch(fail)} placeholder="Link to the post (optional)" />}
      </section>
    </div>
  );
}

export default function ReviewStudio() {
  const life = useLife(["review_post", "press_image", "ig_brand"]);
  const [tab, setTab] = useState("reviews");
  const [editing, setEditing] = useState(null);
  const [movies, setMovies] = useState([]);
  useEffect(() => {
    apiGet("movies").then((d) => {
      const ms = (d.movies || []).map((x) => ({ ...mapMovie(x), tmdbId: x.tmdb_id > 0 ? x.tmdb_id : null }));
      setMovies(ms);
      const id = new URLSearchParams(window.location.search).get("movie");
      const m = id && ms.find((x) => String(x.id) === id);
      if (m) setEditing({ title: m.title, tmdbId: m.tmdbId || undefined, year: m.date.slice(0, 4), score: m.rating ? m.rating * 2 : "", oneLine: m.review || "", where: m.venueType === "OTT" ? m.venueName : "In theatres", verdict: m.myTake === "disliked" ? "skip" : m.venueType === "OTT" ? "stream" : "theatre", style: "text", size: "feed", spoilerFree: true });
    }).catch(() => {});
  }, []);
  const brand = useMemo(() => ({ ...DEFAULT_BRAND, ...(life.of("ig_brand")[0] || {}) }), [life]);
  if (!life.loaded) return <Loading />;
  const posts = life.of("review_post");
  const fresh = () => ({ verdict: "theatre", style: "text", size: "feed", spoilerFree: true, title: "" });

  return (
    <div className="page-container" style={pageStyle}>
      <PageHeader back="/movies" backLabel="Movies" icon={<Instagram size={22} color="var(--accent-solid)" />} title="Review studio" sub="Cards and captions for your Instagram reviews." />
      {editing ? <Editor key={editing.id || "new"} life={life} brand={brand} draft={editing} movies={movies} onDone={() => setEditing(null)} /> : (
        <>
          <div className="h-scroll" role="tablist" aria-label="Studio" style={{ gap: 6, marginBottom: 16 }}>
            {[["reviews", "📝 Reviews"], ["brand", "🎨 Brand"], ["press", "🗂️ Press kit"]].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`chip${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
          </div>
          {tab === "reviews" && (
            <section className="card" style={card} aria-label="Reviews">
              <div style={{ display: "flex", justifyContent: "space-between" }}><H sub={`${posts.filter((p) => p.posted).length} posted · ${posts.filter((p) => !p.posted).length} drafts`}>Reviews</H><button type="button" className="chip active" onClick={() => setEditing(fresh())}>New review</button></div>
              {!brand.handle && <div style={{ fontSize: 13, marginBottom: 8 }}>Tip: set your handle under Brand so it's on every card.</div>}
              {brand.commercial && <div style={{ fontSize: 12.5, color: "var(--success)", marginBottom: 8 }}>Commercial mode is on: no studio posters or TMDB data on cards.</div>}
              {posts.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No reviews yet. Tap New review, or use 📸 on a film in your Movies diary.</div>}
              {posts.map((p) => (
                <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: "1px solid var(--line)" }}>
                  <div style={{ flex: 1, fontSize: 14 }}>{VERDICTS[p.verdict]?.emoji} <b>{p.title}</b>{p.score ? ` · ${p.score}/10` : ""}<div style={{ fontSize: 12, color: "var(--muted)" }}>{p.posted ? (p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer">Posted ↗</a> : "Posted") : "Draft"} · {p.date}</div></div>
                  <button type="button" className="icon-btn" aria-label={`Edit ${p.title}`} onClick={() => setEditing(p)}><Pencil size={16} /></button>
                  <button type="button" className="icon-btn danger" aria-label={`Delete ${p.title}`} onClick={() => life.remove(p.id, `Delete the ${p.title} review?`)}><Trash2 size={16} /></button>
                </div>
              ))}
            </section>
          )}
          {tab === "brand" && <Brand life={life} brand={brand} />}
          {tab === "press" && <PressKit life={life} />}
          <div style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.5 }}>Facts like title, runtime and cast are free to state. Posters and stills belong to the studios: use them small, credited, and for paid posts only with permission (press kit). Not legal advice.</div>
        </>
      )}
    </div>
  );
}
