// Studio → Stats: Instagram connection and sync, what works best, the best
// time to post, and follower growth.
import { useState } from "react";
import { apiPost } from "../../lib/api";
import { statsSummary, bestTimes, followerTrend, engagement, FORMATS } from "../../lib/channel";
import { todayISO } from "../../lib/format";
import { showToast } from "../../lib/toast";
import { card, fail, H } from "./Editor";

const row = { display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 };
const n = (v) => (v == null ? "—" : Number(v).toLocaleString("en-IN"));

function Connection({ ig, life, onSynced }) {
  const [busy, setBusy] = useState(false);
  async function sync() {
    setBusy(true);
    try {
      const r = await apiPost({ type: "ig-sync" });
      await life.reload();
      showToast(`Updated ${r.updated} post${r.updated === 1 ? "" : "s"}${r.unmatched ? ` · ${r.unmatched} not matched to a draft` : ""}`, "📈");
      onSynced?.();
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  return (
    <section className="card" style={card} aria-label="Instagram connection">
      <H>Instagram</H>
      {ig?.connected ? (<>
        <div style={{ fontSize: 14 }}>Connected as <b>@{ig.username}</b> · {n(ig.followers)} followers</div>
        <button type="button" className="btn btn-primary" style={{ marginTop: 8 }} disabled={busy} onClick={sync}>{busy ? "Syncing…" : "Sync post stats"}</button>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Matches your last 25 posts to drafts by link, or by film title and date. Followers are noted every day by themselves.</div>
      </>) : ig?.configured && ig?.owner === false ? (
        <div style={{ fontSize: 13, color: "var(--muted)" }}>The connected Instagram account belongs to the app&apos;s owner.</div>
      ) : ig?.configured ? (
        <div style={{ fontSize: 13, color: "var(--danger)" }}>The Instagram token didn&apos;t work: {ig.error}. Make a new one and update IG_ACCESS_TOKEN in Vercel.</div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>
          Not connected. Enter numbers by hand on each post, or connect a Business/Creator account for automatic stats and posting:
          <ol style={{ margin: "6px 0 0", paddingLeft: 20 }}>
            <li>developers.facebook.com → Create app → use case &quot;Instagram API with Instagram Login&quot;.</li>
            <li>Add your Instagram account as a tester and accept the invite in Instagram.</li>
            <li>Generate a token with instagram_business_basic, …_manage_insights and …_content_publish.</li>
            <li>Vercel → Settings → Environment Variables: <code>IG_ACCESS_TOKEN</code>, then redeploy.</li>
          </ol>
        </div>
      )}
    </section>
  );
}

function Followers({ life }) {
  const [v, setV] = useState("");
  const t = followerTrend(life.of("followers"), todayISO());
  async function add(e) {
    e.preventDefault();
    try {
      const was = life.of("followers").find((x) => x.date === todayISO());
      await life.save({ kind: "followers", id: was?.id, date: todayISO(), data: { count: parseInt(v, 10) } });
      setV("");
    } catch (err) { fail(err); }
  }
  const pts = t?.points || [];
  const lo = Math.min(...pts.map((p) => p.count)), hi = Math.max(...pts.map((p) => p.count));
  const W = 300, Hh = 80;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${pts.length > 1 ? (i / (pts.length - 1)) * W : W / 2},${hi === lo ? Hh / 2 : Hh - ((p.count - lo) / (hi - lo)) * Hh}`).join(" ");
  const delta = (d) => (d == null ? "" : `${d >= 0 ? "+" : ""}${d.toLocaleString("en-IN")}`);
  return (
    <section className="card" style={card} aria-label="Followers">
      <H sub={t ? `${delta(t.week) ? `${delta(t.week)} this week` : ""}${t.month != null ? ` · ${delta(t.month)} in 30 days` : ""}` : "Note your count once a week."}>Followers{t ? `: ${n(t.now)}` : ""}</H>
      {pts.length > 1 && <svg viewBox={`-4 -4 ${W + 8} ${Hh + 8}`} width="100%" height={Hh + 8} role="img" aria-label={`Followers from ${n(pts[0].count)} to ${n(t.now)}`}><path d={path} fill="none" stroke="var(--accent-solid)" strokeWidth="3" strokeLinejoin="round" /></svg>}
      <form onSubmit={add} style={{ display: "flex", gap: 8, marginTop: 6 }}><input aria-label="Followers today" type="number" inputMode="numeric" min="0" value={v} onChange={(e) => setV(e.target.value)} placeholder="Followers today" /><button type="submit" className="btn btn-secondary" disabled={!(parseInt(v, 10) >= 0)}>Save</button></form>
    </section>
  );
}

export default function Stats({ life, posts, ig, onOpen }) {
  const s = statsSummary(posts);
  const times = bestTimes(posts);
  const groups = s ? [...new Set(s.groups.map((g) => g.group))] : [];
  return (
    <>
      <Connection ig={ig} life={life} />
      <Followers life={life} />
      <section className="card" style={card} aria-label="What works">
        <H sub="Engagement = likes + comments + saves + shares.">What works</H>
        {!s ? <div style={{ fontSize: 13, color: "var(--muted)" }}>Add numbers to a few posted reviews (or sync) to see this.</div> : (<>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, textAlign: "center", marginBottom: 8 }}>
            {[["Posts", s.posts], ["Avg reach", n(s.avgReach)], ["Engagement", s.engagementRate != null ? `${s.engagementRate}%` : n(s.avgEngagement)]].map(([l, v]) => <div key={l}><div className="lora tabnum" style={{ fontSize: 22, fontWeight: 700 }}>{v}</div><div style={{ fontSize: 11.5, color: "var(--muted)" }}>{l}</div></div>)}
          </div>
          {s.top && <div style={{ fontSize: 13, marginBottom: 6 }}>🏆 Best so far: <b>{s.top.title}</b> ({n(s.top.engagement)})</div>}
          {groups.map((g) => { const rows = s.groups.filter((x) => x.group === g); return rows.length > 1 && <div key={g} style={{ marginTop: 8 }}><div className="field-label">{g}</div>{rows.map((x) => <div key={x.key} style={row}><span>{x.key} <span style={{ color: "var(--muted)" }}>· {x.posts}</span></span><span>{n(x.avgEngagement)} avg</span></div>)}</div>; })}
        </>)}
      </section>
      <section className="card" style={card} aria-label="Best time to post">
        <H sub="From your own posts; needs at least two in a slot.">Best time to post</H>
        {times.length ? times.map((x) => <div key={x.when} style={row}><span>{x.when}</span><span>{n(x.avgEngagement)} avg · {x.posts} posts</span></div>) : <div style={{ fontSize: 13, color: "var(--muted)" }}>Not enough posts with a date and time yet.</div>}
      </section>
      <section className="card" style={card} aria-label="Posts">
        <H>Posted</H>
        {posts.filter((p) => p.posted).sort((a, b) => (b.postedOn || "").localeCompare(a.postedOn || "")).slice(0, 15).map((p) => (
          <button key={p.id} type="button" onClick={() => onOpen(p)} style={{ ...row, width: "100%", background: "none", border: "none", borderTop: "1px solid var(--line)", textAlign: "left", cursor: "pointer", color: "inherit" }}>
            <span>{FORMATS[p.format || "review"]?.emoji} {p.title || p.heading || FORMATS[p.format]?.label}<span style={{ color: "var(--muted)" }}> · {p.postedOn || ""}</span></span><span>{p.reach ? `${n(p.reach)} reach · ` : ""}{n(engagement(p))}</span>
          </button>
        ))}
      </section>
    </>
  );
}
