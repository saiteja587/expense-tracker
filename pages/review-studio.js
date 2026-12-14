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
import { tagsOf, slugFrom } from "../lib/channelMore";
import { fileToCompressedDataUrl } from "../lib/receiptImage";
import { todayISO } from "../lib/format";
import { showToast } from "../lib/toast";
import Editor, { card, fail, H, Field, Chips } from "../components/studio/Editor";
import Plan from "../components/studio/Plan";
import Stats from "../components/studio/Stats";
import Business from "../components/studio/Business";
import Community from "../components/studio/Community";
import PageHeader, { Loading, pageStyle } from "../components/PageHeader";

const BRAND_FIELDS = [...Object.keys(DEFAULT_BRAND), "niche", "email", "rates", "pageOn", "kitOn", "kitRates", "slug", "bio", "links", "mix", "weeklyTarget"];
const pickFields = (o, fs) => Object.fromEntries(fs.filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== "").map((k) => [k, o[k]]));
const KINDS = ["review_post", "press_image", "ig_brand", "idea", "request", "deal", "chan_money", "followers", "reply", "duel", "tagset", "story_stat", "collab"];
const TABS = [["posts", "📝 Posts"], ["plan", "🗓️ Plan"], ["stats", "📈 Stats"], ["business", "💼 Business"], ["community", "💬 Community"], ["brand", "🎨 Brand"], ["press", "🗂️ Press kit"]];

function Brand({ life, brand }) {
  const [f, setF] = useState(brand);
  useEffect(() => setF(brand), [brand]);
  const saved = life.of("ig_brand")[0];
  async function save(e) {
    e.preventDefault();
    const slug = f.pageOn || f.kitOn ? slugFrom(f.slug || f.handle) : f.slug;
    try { await life.save({ kind: "ig_brand", id: saved?.id, data: { ...pickFields({ ...f, slug }, BRAND_FIELDS), commercial: !!f.commercial, pageOn: !!f.pageOn, kitOn: !!f.kitOn, kitRates: !!f.kitRates } }); setF((x) => ({ ...x, slug })); showToast("Brand saved", "🎨"); } catch (err) { fail(err); }
  }
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const addr = slugFrom(f.slug || f.handle);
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
      <div className="field-label" style={{ marginTop: 6 }}>Rhythm</div>
      <div style={{ display: "flex", gap: 8 }}>
        <Field label="Posts a week (streak target)"><input aria-label="Posts a week" type="number" min="0" max="21" value={f.weeklyTarget ?? ""} onChange={(e) => setF({ ...f, weeklyTarget: e.target.value === "" ? "" : Math.min(21, Math.max(0, parseInt(e.target.value, 10) || 0)) })} style={{ width: 90 }} /></Field>
        <Field label="Format mix (%)"><input aria-label="Format mix" value={f.mix || ""} onChange={(e) => setF({ ...f, mix: e.target.value })} placeholder="review=50, list=20, poll=15" maxLength={200} /></Field>
      </div>
      <div style={{ fontSize: 11.5, color: "var(--muted)" }}>Format names: {Object.keys(FORMATS).join(", ")}.</div>

      <div className="field-label" style={{ marginTop: 6 }}>Public pages</div>
      <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!f.pageOn} onChange={(e) => setF({ ...f, pageOn: e.target.checked })} style={{ width: 18, height: 18 }} /> Link-in-bio page (posts you mark public + a review request form)</label>
      <label style={{ display: "flex", gap: 8, fontSize: 13.5 }}><input type="checkbox" checked={!!f.kitOn} onChange={(e) => setF({ ...f, kitOn: e.target.checked })} style={{ width: 18, height: 18 }} /> Media kit for brands (followers, reach, engagement, top posts, audience)</label>
      {f.kitOn && <label style={{ display: "flex", gap: 8, fontSize: 13.5, marginLeft: 26 }}><input type="checkbox" checked={!!f.kitRates} onChange={(e) => setF({ ...f, kitRates: e.target.checked })} style={{ width: 18, height: 18 }} /> Show my rates on it</label>}
      {(f.pageOn || f.kitOn) && (<>
        <Field label="Page address"><input aria-label="Page address" value={f.slug || ""} onChange={(e) => setF({ ...f, slug: slugFrom(e.target.value) })} placeholder={slugFrom(f.handle) || "yourchannel"} maxLength={40} /></Field>
        {addr && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{origin}/c/{addr}{f.kitOn ? ` · ${origin}/c/${addr}/kit` : ""}</div>}
        {f.pageOn && <>
          <Field label="Short bio"><textarea aria-label="Bio" rows={2} value={f.bio || ""} onChange={(e) => setF({ ...f, bio: e.target.value })} maxLength={200} /></Field>
          <Field label="Links, one per line: Label | https://…"><textarea aria-label="Links" rows={3} value={f.links || ""} onChange={(e) => setF({ ...f, links: e.target.value })} placeholder={"YouTube | https://youtube.com/@you\nLetterboxd | https://letterboxd.com/you"} maxLength={600} /></Field>
        </>}
        <div style={{ fontSize: 11.5, color: "var(--muted)" }}>Anyone with the link can open these pages; nothing else in the app is shown. Never your money, drafts or other posts.</div>
      </>)}
      <button type="submit" className="btn btn-primary">Save brand</button>
    </form>
  );
}

function TagSets({ life }) {
  const [f, setF] = useState(null);
  const sets = life.of("tagset");
  async function save(e) {
    e.preventDefault();
    try { await life.save({ kind: "tagset", id: f.id, data: { name: f.name.replace(/^#/, "").trim(), tags: tagsOf(f.tags).join(" ") } }); setF(null); } catch (err) { fail(err); }
  }
  return (
    <section className="card" style={card} aria-label="Hashtag sets">
      <H sub="Swap a set into any caption. Stats shows which set brings the most reach.">Hashtag sets</H>
      {sets.map((s) => (
        <div key={s.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 }}>
          <button type="button" onClick={() => setF(s)} style={{ flex: 1, textAlign: "left", background: "none", border: "none", padding: 0, color: "inherit", cursor: "pointer" }}><b>#{s.name}</b><div style={{ fontSize: 12, color: "var(--muted)" }}>{s.tags}</div></button>
          <button type="button" className="icon-btn danger" aria-label={`Remove set ${s.name}`} onClick={() => life.remove(s.id)}><Trash2 size={15} /></button>
        </div>
      ))}
      {f ? (
        <form onSubmit={save} style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <input aria-label="Set name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Name, e.g. Telugu" maxLength={40} />
          <textarea aria-label="Hashtags" rows={3} value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="#TeluguMovies #Tollywood #MovieReview" maxLength={600} />
          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{tagsOf(f.tags).length} tags. 3–5 focused tags usually beat 30.</div>
          <button type="submit" className="btn btn-primary" disabled={!f.name.trim() || !tagsOf(f.tags).length}>Save set</button>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ name: "", tags: "" })}>New set</button>}
    </section>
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
  const [tab, setTab] = useState(() => (typeof window !== "undefined" && TABS.some(([k]) => k === new URLSearchParams(window.location.search).get("tab")) ? new URLSearchParams(window.location.search).get("tab") : "posts"));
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
  const open = (d) => { setEditing({ _k: Date.now(), ...d }); window.scrollTo({ top: 0 }); };
  const fresh = () => ({ format: "review", verdict: "theatre", style: "text", size: "feed", spoilerFree: true, title: "" });

  return (
    <div className={`page-container${editing ? " studio-wide" : ""}`} style={pageStyle}>
      <PageHeader back="/movies" backLabel="Movies" icon={<Instagram size={22} color="var(--accent-solid)" />} title="Review studio" sub="Plan, make and track your Instagram posts." />
      {editing ? <Editor key={editing.id || editing._k || "new"} life={life} brand={brand} draft={editing} movies={movies} posts={posts} ig={ig} onDone={() => setEditing(null)} onNew={open} /> : (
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
                  <div style={{ flex: 1, fontSize: 14 }}>{(p.format || "review") === "review" ? VERDICTS[p.verdict]?.emoji : FORMATS[p.format]?.emoji} <b>{p.title || p.heading || FORMATS[p.format || "review"]?.label}</b>{p.score ? ` · ${p.score}/10` : ""}{p.paid ? " · #ad" : ""}<div style={{ fontSize: 12, color: p.autoError ? "var(--danger)" : "var(--muted)" }}>{p.posted ? (p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer">Posted ↗</a> : "Posted") : p.autoPost ? `⏰ Auto-posts ${p.planOn}${p.planTime ? ` ${p.planTime}` : ""}` : p.autoError ? "Auto-post failed" : p.planOn ? `Planned for ${p.planOn}` : "Draft"} · {FORMATS[p.format || "review"]?.label}{p.reel ? " · Reel" : ""}{p.public ? " · 🔗" : ""}</div></div>
                  <button type="button" className="icon-btn" aria-label={`Edit ${p.title || p.heading || "post"}`} onClick={() => open(p)}><Pencil size={16} /></button>
                  <button type="button" className="icon-btn danger" aria-label={`Delete ${p.title || p.heading || "post"}`} onClick={() => life.remove(p.id, "Delete this post?")}><Trash2 size={16} /></button>
                </div>
              ))}
            </section>
          )}
          {tab === "plan" && <Plan life={life} brand={brand} movies={movies} posts={posts} onNew={open} />}
          {tab === "stats" && <Stats life={life} posts={posts} ig={ig} onOpen={open} />}
          {tab === "business" && <Business life={life} onNew={open} brand={brand} />}
          {tab === "community" && <Community life={life} ig={ig} />}
          {tab === "brand" && <><Brand life={life} brand={brand} /><TagSets life={life} /></>}
          {tab === "press" && <PressKit life={life} />}
          <div style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.5 }}>Facts like title, runtime and cast are free to state. Posters and stills belong to the studios: use them small, credited, and for paid posts only with permission (press kit). Not legal advice.</div>
        </>
      )}
    </div>
  );
}
