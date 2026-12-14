// Review studio: Instagram posts in every format, your brand, a plan for the
// week, stats, channel money and brand deals, community tools, and a press
// kit. Commercial mode keeps studio posters and TMDB data off public cards.
import { useEffect, useMemo, useState } from "react";
import { Instagram, Trash2, Pencil } from "lucide-react";
import { useLife } from "../lib/useLife";
import { apiGet } from "../lib/api";
import { mapMovie } from "../lib/ledger";
import { DEFAULT_BRAND, VERDICTS } from "../lib/reviewCards";
import { FORMATS } from "../lib/channel";
import { fileToCompressedDataUrl } from "../lib/receiptImage";
import { todayISO } from "../lib/format";
import { showToast } from "../lib/toast";
import Editor, { card, fail, H, Field, Chips } from "../components/studio/Editor";
import Plan from "../components/studio/Plan";
import Stats from "../components/studio/Stats";
import Business from "../components/studio/Business";
import Community from "../components/studio/Community";
import PageHeader, { Loading, pageStyle } from "../components/PageHeader";

const BRAND_FIELDS = [...Object.keys(DEFAULT_BRAND), "niche", "email", "rates"];
const pickFields = (o, fs) => Object.fromEntries(fs.filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== "").map((k) => [k, o[k]]));
const KINDS = ["review_post", "press_image", "ig_brand", "idea", "request", "deal", "chan_money", "followers", "reply", "duel"];
const TABS = [["posts", "📝 Posts"], ["plan", "🗓️ Plan"], ["stats", "📈 Stats"], ["business", "💼 Business"], ["community", "💬 Community"], ["brand", "🎨 Brand"], ["press", "🗂️ Press kit"]];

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
      <Field label="What your channel is about"><input aria-label="Niche" value={f.niche || ""} onChange={(e) => setF({ ...f, niche: e.target.value })} placeholder="Telugu & Hindi film reviews, no spoilers" maxLength={100} /></Field>
      <Field label="Business email"><input aria-label="Business email" type="email" value={f.email || ""} onChange={(e) => setF({ ...f, email: e.target.value })} maxLength={100} /></Field>
      <Field label="Your rates, one per line (for the rate card)"><textarea aria-label="Rates" rows={3} value={f.rates || ""} onChange={(e) => setF({ ...f, rates: e.target.value })} placeholder={"Feed post: ₹3,000\nStory: ₹1,000\nReel: ₹5,000"} maxLength={400} /></Field>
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


export default function ReviewStudio() {
  const life = useLife(KINDS);
  const [tab, setTab] = useState("posts");
  const [editing, setEditing] = useState(null);
  const [movies, setMovies] = useState([]);
  const [ig, setIg] = useState(null);
  useEffect(() => {
    apiGet("ig-status").then(setIg).catch(() => setIg({ connected: false }));
    apiGet("movies").then((d) => {
      const ms = (d.movies || []).map((x) => ({ ...mapMovie(x), tmdbId: x.tmdb_id > 0 ? x.tmdb_id : null }));
      setMovies(ms);
      const id = new URLSearchParams(window.location.search).get("movie");
      const m = id && ms.find((x) => String(x.id) === id);
      if (m) setEditing({ format: "review", title: m.title, tmdbId: m.tmdbId || undefined, year: m.date.slice(0, 4), score: m.rating ? m.rating * 2 : "", oneLine: m.review || "", where: m.venueType === "OTT" ? m.venueName : "In theatres", verdict: m.myTake === "disliked" ? "skip" : m.venueType === "OTT" ? "stream" : "theatre", style: "text", size: "feed", spoilerFree: true });
    }).catch(() => {});
  }, []);
  const brand = useMemo(() => ({ ...DEFAULT_BRAND, ...(life.of("ig_brand")[0] || {}) }), [life]);
  if (!life.loaded) return <Loading />;
  const posts = life.of("review_post");
  const open = (d) => { setEditing(d); window.scrollTo({ top: 0 }); };
  const fresh = () => ({ format: "review", verdict: "theatre", style: "text", size: "feed", spoilerFree: true, title: "" });

  return (
    <div className="page-container" style={pageStyle}>
      <PageHeader back="/movies" backLabel="Movies" icon={<Instagram size={22} color="var(--accent-solid)" />} title="Review studio" sub="Plan, make and track your Instagram posts." />
      {editing ? <Editor key={editing.id || "new"} life={life} brand={brand} draft={editing} movies={movies} posts={posts} ig={ig} onDone={() => setEditing(null)} /> : (
        <>
          <div className="h-scroll" data-no-tab-swipe="1" role="tablist" aria-label="Studio" style={{ gap: 6, marginBottom: 16 }}>
            {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`chip${tab === k ? " active" : ""}`} style={{ flexShrink: 0 }} onClick={() => setTab(k)}>{l}</button>)}
          </div>
          {tab === "posts" && (
            <section className="card" style={card} aria-label="Posts">
              <div style={{ display: "flex", justifyContent: "space-between" }}><H sub={`${posts.filter((p) => p.posted).length} posted · ${posts.filter((p) => !p.posted).length} drafts`}>Posts</H><button type="button" className="chip active" onClick={() => open(fresh())}>New post</button></div>
              {!brand.handle && <div style={{ fontSize: 13, marginBottom: 8 }}>Tip: set your handle under Brand so it&apos;s on every card.</div>}
              {brand.commercial && <div style={{ fontSize: 12.5, color: "var(--success)", marginBottom: 8 }}>Commercial mode is on: no studio posters or TMDB data on cards.</div>}
              {posts.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No posts yet. Tap New post, or use 📸 on a film in your Movies diary.</div>}
              {[...posts].sort((a, b) => (a.posted - b.posted) || (b.planOn || b.date || "").localeCompare(a.planOn || a.date || "")).map((p) => (
                <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: "1px solid var(--line)" }}>
                  <div style={{ flex: 1, fontSize: 14 }}>{(p.format || "review") === "review" ? VERDICTS[p.verdict]?.emoji : FORMATS[p.format]?.emoji} <b>{p.title || p.heading || FORMATS[p.format || "review"]?.label}</b>{p.score ? ` · ${p.score}/10` : ""}{p.paid ? " · #ad" : ""}<div style={{ fontSize: 12, color: "var(--muted)" }}>{p.posted ? (p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer">Posted ↗</a> : "Posted") : p.planOn ? `Planned for ${p.planOn}` : "Draft"} · {FORMATS[p.format || "review"]?.label}</div></div>
                  <button type="button" className="icon-btn" aria-label={`Edit ${p.title || p.heading || "post"}`} onClick={() => open(p)}><Pencil size={16} /></button>
                  <button type="button" className="icon-btn danger" aria-label={`Delete ${p.title || p.heading || "post"}`} onClick={() => life.remove(p.id, "Delete this post?")}><Trash2 size={16} /></button>
                </div>
              ))}
            </section>
          )}
          {tab === "plan" && <Plan life={life} brand={brand} movies={movies} posts={posts} onNew={open} />}
          {tab === "stats" && <Stats life={life} posts={posts} ig={ig} onOpen={open} />}
          {tab === "business" && <Business life={life} onNew={open} />}
          {tab === "community" && <Community life={life} />}
          {tab === "brand" && <Brand life={life} brand={brand} />}
          {tab === "press" && <PressKit life={life} />}
          <div style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.5 }}>Facts like title, runtime and cast are free to state. Posters and stills belong to the studios: use them small, credited, and for paid posts only with permission (press kit). Not legal advice.</div>
        </>
      )}
    </div>
  );
}
