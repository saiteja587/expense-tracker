// Public media kit for brands: followers, reach, engagement and top posts,
// filled in from the studio's stats. Only shown when the owner turns it on.
import Head from "next/head";
import Link from "next/link";
import { usePublic, pubStyle, box } from "../../../components/PublicChannel";
import { GENDERS } from "../../../lib/channelMore";

const n = (v) => (v == null ? "—" : Number(v).toLocaleString("en-IN"));

function Bars({ title, rows, label = (k) => k }) {
  if (!rows?.length) return null;
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 12, opacity: 0.7, textTransform: "uppercase", letterSpacing: ".05em" }}>{title}</div>
      {rows.map((r) => <div key={r.key} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" }}><span>{label(r.key)}</span><span>{r.pct}%</span></div>)}
    </div>
  );
}

export default function MediaKit() {
  const { slug, d } = usePublic(true);
  if (!d) return <div style={pubStyle()} />;
  if (d.error) return <div style={pubStyle()}><p style={{ textAlign: "center", marginTop: 80 }}>{d.error}</p></div>;
  const stat = (label, value) => <div style={{ textAlign: "center" }}><div style={{ fontSize: 26, fontWeight: 800, color: d.accent }}>{value}</div><div style={{ fontSize: 12, opacity: 0.75 }}>{label}</div></div>;
  return (
    <div style={pubStyle(d)}>
      <Head><title>{`@${d.handle} · media kit`}</title><meta name="robots" content="noindex" /></Head>
      <main style={{ maxWidth: 520, margin: "0 auto" }}>
        <div style={{ fontSize: 12, opacity: 0.7, textTransform: "uppercase", letterSpacing: ".08em" }}>Media kit</div>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 30, margin: "4px 0" }}>@{d.handle}</h1>
        {d.niche && <div style={{ opacity: 0.85 }}>{d.niche}</div>}
        <section style={{ ...box, marginTop: 16, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }} aria-label="Numbers">
          {stat("Followers", n(d.followers))}
          {stat("Avg reach (90 days)", n(d.last90?.avgReach))}
          {stat("Engagement", d.last90?.engagementRate != null ? `${d.last90.engagementRate}%` : "—")}
        </section>
        {d.monthGrowth != null && <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 12 }}>{d.monthGrowth >= 0 ? "+" : ""}{n(d.monthGrowth)} followers in the last 30 days · {n(d.last90?.posts)} posts in 90 days</div>}
        {d.top.length > 0 && (
          <section style={box} aria-label="Top posts">
            <b>Top posts (90 days)</b>
            {d.top.map((p, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14, padding: "5px 0", borderTop: i ? "1px solid rgba(255,255,255,.12)" : "none" }}><span>{p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer" style={{ color: "#fff" }}>{p.title}</a> : p.title}</span><span style={{ opacity: 0.8 }}>{n(p.reach)} reach · {n(p.engagement)} interactions</span></div>)}
          </section>
        )}
        {d.audience && (d.audience.age.length || d.audience.city.length) ? (
          <section style={box} aria-label="Audience">
            <b>Audience</b>
            <Bars title="Age" rows={d.audience.age} />
            <Bars title="Gender" rows={d.audience.gender} label={(k) => GENDERS[k] || k} />
            <Bars title="Top cities" rows={d.audience.city} />
          </section>
        ) : null}
        {d.rates.length > 0 && <section style={box} aria-label="Rates"><b>Rates</b>{d.rates.map((r) => <div key={r} style={{ fontSize: 14, padding: "3px 0" }}>• {r}</div>)}</section>}
        {d.email && <a href={`mailto:${d.email}`} style={{ ...box, display: "block", textAlign: "center", color: "#111", background: d.accent, fontWeight: 700, textDecoration: "none" }}>Email {d.email}</a>}
        <div style={{ fontSize: 12, opacity: 0.6, marginTop: 10 }}>Numbers from Instagram and the creator&apos;s own records, updated {d.updated}.{d.pageOn && <> · <Link href={`/c/${slug}`} style={{ color: "#fff" }}>Reviews</Link></>}</div>
      </main>
    </div>
  );
}
