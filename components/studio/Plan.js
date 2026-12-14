// Studio → Plan: this week's calendar, ideas, follower requests and a
// preview of how your grid will look.
import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiGet } from "../../lib/api";
import { FORMATS, unreviewed, gridOrder, formatSlides } from "../../lib/channel";
import { parseMix, contentMix, postingStreak } from "../../lib/channelMore";
import { slidesFor } from "../../lib/reviewCards";
import { drawSlide } from "../../lib/reviewCanvas";
import { todayISO } from "../../lib/format";
import { card, fail, H } from "./Editor";

const nice = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "");
const row = { display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 };

function Calendar({ movies, posts, onNew }) {
  const [cal, setCal] = useState(null);
  const today = todayISO();
  useEffect(() => { apiGet("ig-calendar").then(setCal).catch(() => setCal({ releases: [], streaming: [] })); }, []);
  const todo = unreviewed(movies, posts, today);
  const planned = posts.filter((p) => !p.posted && p.planOn && p.planOn >= today).sort((a, b) => a.planOn.localeCompare(b.planOn));
  const drafts = posts.filter((p) => !p.posted && !p.planOn);
  const Group = ({ title, children, empty }) => <div style={{ marginTop: 10 }}><div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em" }}>{title}</div>{children?.length ? children : <div style={{ fontSize: 13, color: "var(--muted)", padding: "6px 0" }}>{empty}</div>}</div>;
  const start = (title, extra = {}) => onNew({ format: "review", title, verdict: "theatre", style: "text", size: "feed", spoilerFree: true, ...extra });
  return (
    <section className="card" style={card} aria-label="This week">
      <H sub="What to post next.">This week</H>
      <Group title="Planned" empty="Nothing planned. Set a date on a draft.">{planned.map((p) => <div key={p.id} style={row}><span style={{ width: 92, color: "var(--muted)" }}>{nice(p.planOn)}</span><span style={{ flex: 1 }}>{FORMATS[p.format || "review"]?.emoji} {p.title || p.heading || FORMATS[p.format]?.label}</span></div>)}</Group>
      <Group title="Watched, not posted" empty="All caught up.">{todo.slice(0, 6).map((m) => <div key={m.id} style={row}><span style={{ flex: 1 }}>{m.title}<span style={{ color: "var(--muted)" }}> · {nice(m.date)}</span></span><button type="button" className="chip" onClick={() => start(m.title, { tmdbId: m.tmdbId || undefined, year: m.date.slice(0, 4), score: m.rating ? m.rating * 2 : "", oneLine: m.review || "", verdict: m.myTake === "disliked" ? "skip" : m.venueType === "OTT" ? "stream" : "theatre" })}>Review</button></div>)}</Group>
      <Group title="In theatres this week" empty={cal ? "Nothing found (needs the TMDB key)." : "Loading…"}>{(cal?.releases || []).map((f) => <div key={f.tmdbId} style={row}><span style={{ width: 92, color: "var(--muted)" }}>{nice(f.releaseDate)}</span><span style={{ flex: 1 }}>{f.title}<span style={{ color: "var(--muted)" }}>{f.language ? ` · ${f.language}` : ""}</span></span><span style={{ display: "flex", gap: 4 }}><button type="button" className="chip" onClick={() => onNew({ format: "poll", title: f.title, size: "story", style: "text" })}>Poll</button><button type="button" className="chip" onClick={() => onNew({ format: "countdown", title: f.title, releaseOn: f.releaseDate, size: "story", style: "text" })}>Countdown</button><button type="button" className="chip" onClick={() => onNew({ format: "predict", title: f.title, size: "feed", style: "text" })}>Predict</button></span></div>)}</Group>
      <Group title="New on streaming (likely)" empty={cal ? "Nothing found." : "Loading…"}>{(cal?.streaming || []).map((f) => <div key={f.tmdbId} style={row}><span style={{ flex: 1 }}>{f.title}<span style={{ color: "var(--muted)" }}> · {f.on.join(", ")}</span></span></div>)}</Group>
      {drafts.length > 0 && <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 10 }}>{drafts.length} draft{drafts.length > 1 ? "s" : ""} without a date.</div>}
    </section>
  );
}

function Ideas({ life, onNew }) {
  const [t, setT] = useState("");
  const ideas = life.of("idea").filter((x) => !x.done);
  async function add(e) {
    e.preventDefault();
    try { await life.save({ kind: "idea", date: todayISO(), data: { text: t } }); setT(""); } catch (err) { fail(err); }
  }
  return (
    <section className="card" style={card} aria-label="Ideas">
      <H sub="Jot it down before you forget.">Ideas</H>
      <form onSubmit={add} style={{ display: "flex", gap: 8 }}><input aria-label="New idea" value={t} onChange={(e) => setT(e.target.value)} placeholder="e.g. Top 5 Prabhas films" maxLength={200} /><button type="submit" className="btn btn-secondary" disabled={!t.trim()}>Add</button></form>
      {ideas.map((x) => (
        <div key={x.id} style={row}>
          <span style={{ flex: 1 }}>{x.text}</span>
          <button type="button" className="chip" onClick={async () => { onNew({ format: /top|best|list/i.test(x.text) ? "list" : /vs\b|versus/i.test(x.text) ? "vs" : "review", heading: x.text, title: "", style: "text", size: "feed", verdict: "theatre" }); await life.save({ kind: "idea", id: x.id, date: x.date, data: { text: x.text, done: true } }).catch(() => {}); }}>Make it</button>
          <button type="button" className="icon-btn danger" aria-label={`Remove idea ${x.text}`} onClick={() => life.remove(x.id)}><Trash2 size={15} /></button>
        </div>
      ))}
    </section>
  );
}

function Requests({ life, onNew }) {
  const [f, setF] = useState({ title: "", name: "" });
  const reqs = life.of("request").filter((x) => !x.done).sort((a, b) => (b.count || 1) - (a.count || 1));
  async function add(e) {
    e.preventDefault();
    const was = reqs.find((x) => x.title.toLowerCase() === f.title.trim().toLowerCase());
    const names = [was?.names, f.name.trim()].filter(Boolean).join(", ");
    try { await life.save({ kind: "request", id: was?.id, date: was?.date || todayISO(), data: { title: was?.title || f.title.trim(), count: (was?.count || 0) + 1, names } }); setF({ title: "", name: "" }); } catch (err) { fail(err); }
  }
  return (
    <section className="card" style={card} aria-label="Requests">
      <H sub="Films followers asked you to review.">Requests</H>
      <form onSubmit={add} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input aria-label="Requested film" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Film" style={{ flex: "2 1 140px" }} maxLength={120} />
        <input aria-label="Asked by" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="@who (optional)" style={{ flex: "1 1 100px" }} maxLength={40} />
        <button type="submit" className="btn btn-secondary" disabled={!f.title.trim()}>Add</button>
      </form>
      {reqs.map((x) => (
        <div key={x.id} style={row}>
          <span style={{ flex: 1 }}>{x.title}<span style={{ color: "var(--muted)" }}> · {x.count || 1} ask{(x.count || 1) > 1 ? "s" : ""}{x.names ? ` (${x.names})` : ""}</span></span>
          <button type="button" className="chip" onClick={async () => { onNew({ format: "review", title: x.title, verdict: "theatre", style: "text", size: "feed", spoilerFree: true }); await life.save({ kind: "request", id: x.id, date: x.date, data: { title: x.title, count: x.count, names: x.names, done: true } }).catch(() => {}); }}>Review</button>
          <button type="button" className="icon-btn danger" aria-label={`Remove request ${x.title}`} onClick={() => life.remove(x.id)}><Trash2 size={15} /></button>
        </div>
      ))}
    </section>
  );
}

function Grid({ posts, brand }) {
  const nine = useMemo(() => gridOrder(posts), [posts]);
  const imgs = useMemo(() => nine.map((p) => {
    const f = p.format || "review";
    const s = (f === "review" ? slidesFor(p, "feed") : formatSlides({ ...p, stats: [] }, "feed"))[0];
    return drawSlide(s, { review: p, facts: null, brand, style: "text", size: "feed", imgs: {}, index: 0, count: 1 }).toDataURL("image/jpeg", 0.5);
  }), [nine, brand]);
  if (!nine.length) return null;
  return (
    <section className="card" style={card} aria-label="Grid preview">
      <H sub="Drafts first, then what's posted, as your profile will show them. Photos are left out here.">Grid preview</H>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 3 }}>
        {imgs.map((u, i) => <div key={nine[i].id} style={{ position: "relative" }}><img src={u} alt={nine[i].title || nine[i].heading || "Post"} style={{ width: "100%", aspectRatio: "4 / 5", objectFit: "cover", display: "block", opacity: nine[i].posted ? 1 : 0.85 }} />{!nine[i].posted && <span style={{ position: "absolute", top: 4, left: 4, fontSize: 10, background: "rgba(0,0,0,.6)", color: "#fff", borderRadius: 6, padding: "1px 5px" }}>Draft</span>}</div>)}
      </div>
    </section>
  );
}

// Weekly target streak, and this month's mix of formats against your plan.
function Rhythm({ brand, posts }) {
  const today = todayISO();
  const st = postingStreak(posts, brand.weeklyTarget, today);
  const targets = parseMix(brand.mix);
  const mix = contentMix(posts, targets, today.slice(0, 7), Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f.label])));
  return (
    <section className="card" style={card} aria-label="Rhythm">
      <H sub="Set a weekly target and your format mix under Brand.">Rhythm</H>
      {st ? (
        <div style={{ fontSize: 14, marginBottom: 8 }}>
          🔥 <b>{st.weeks} week{st.weeks === 1 ? "" : "s"}</b> in a row at {st.target}+ posts{st.frozen ? ` (${st.frozen} week${st.frozen > 1 ? "s" : ""} frozen)` : ""}.
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>This week: {st.thisWeek}/{st.target}{st.left ? ` · ${st.left} more to keep it going` : " · done ✓"}. One missed week can be frozen every 4 weeks.</div>
        </div>
      ) : <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 8 }}>No weekly target yet.</div>}
      {mix.total > 0 ? (<>
        <div className="field-label">This month ({mix.total} posted)</div>
        {mix.rows.map((x) => <div key={x.format} style={row}><span style={{ flex: 1 }}>{FORMATS[x.format]?.emoji} {x.label}</span><span>{x.count} · {x.pct}%{x.target != null ? <span style={{ color: x.gap < -10 ? "var(--warn)" : "var(--muted)" }}> (want {x.target}%)</span> : ""}</span></div>)}
        {mix.nudge && <div style={{ fontSize: 12.5, color: "var(--warn)", marginTop: 6 }}>{mix.nudge}</div>}
      </>) : <div style={{ fontSize: 13, color: "var(--muted)" }}>Nothing posted this month yet.</div>}
    </section>
  );
}

export default function Plan({ life, brand, movies, posts, onNew }) {
  return <><Rhythm brand={brand} posts={posts} /><Calendar movies={movies} posts={posts} onNew={onNew} /><Ideas life={life} onNew={onNew} /><Requests life={life} onNew={onNew} /><Grid posts={posts} brand={brand} /></>;
}
