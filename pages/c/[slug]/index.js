// Public link-in-bio page for the Instagram channel. No sign-in; it only
// talks to /api/channel and shows posts the owner marked public.
import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { VERDICTS } from "../../../lib/reviewCards";
import { usePublic, pubStyle, box } from "../../../components/PublicChannel";

function Ask({ slug, accent }) {
  const [f, setF] = useState({ title: "", name: "", website: "" });
  const [state, setState] = useState("");
  async function send(e) {
    e.preventDefault();
    setState("sending");
    const r = await fetch("/api/channel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, ...f }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    setState(r?.ok ? "sent" : j?.error || "Couldn't send");
    if (r?.ok) setF({ title: "", name: "", website: "" });
  }
  const input = { width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,.25)", background: "rgba(0,0,0,.25)", color: "#fff", fontSize: 15, boxSizing: "border-box" };
  return (
    <form onSubmit={send} style={{ ...box, display: "grid", gap: 8 }} aria-label="Request a review">
      <b>Request a review</b>
      <input aria-label="Film" style={input} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Which film or series?" maxLength={120} />
      <input aria-label="Your Instagram handle" style={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your @handle (optional)" maxLength={40} />
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" style={{ position: "absolute", left: -9999 }} value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
      <button type="submit" disabled={f.title.trim().length < 2 || state === "sending"} style={{ padding: "10px", borderRadius: 10, border: "none", background: accent, color: "#111", fontWeight: 700, fontSize: 15 }}>{state === "sending" ? "Sending…" : "Send"}</button>
      {state && state !== "sending" && <div role="status" style={{ fontSize: 13 }}>{state === "sent" ? "Thanks! Added to the list." : state}</div>}
    </form>
  );
}

export default function BioPage() {
  const { slug, d } = usePublic(false);
  if (!d) return <div style={pubStyle()} />;
  if (d.error) return <div style={pubStyle()}><p style={{ textAlign: "center", marginTop: 80 }}>{d.error}</p></div>;
  return (
    <div style={pubStyle(d)}>
      <Head><title>{`@${d.handle} · reviews`}</title><meta name="robots" content="noindex" /></Head>
      <main style={{ maxWidth: 480, margin: "0 auto" }}>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: 28, margin: "0 0 4px" }}>@{d.handle}</h1>
        {d.niche && <div style={{ opacity: 0.8, marginBottom: 4 }}>{d.niche}</div>}
        {d.bio && <p style={{ opacity: 0.9, lineHeight: 1.5, marginTop: 8 }}>{d.bio}</p>}
        <div style={{ display: "grid", gap: 8, margin: "16px 0" }}>
          {d.handle && <a href={`https://instagram.com/${d.handle}`} target="_blank" rel="noopener noreferrer" style={{ ...box, marginBottom: 0, color: "#fff", textDecoration: "none", textAlign: "center", fontWeight: 700, border: `2px solid ${d.accent}` }}>Follow on Instagram</a>}
          {d.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow" style={{ ...box, marginBottom: 0, color: "#fff", textDecoration: "none", textAlign: "center", fontWeight: 600 }}>{l.label}</a>)}
          {d.kitOn && <Link href={`/c/${slug}/kit`} style={{ ...box, marginBottom: 0, color: d.accent, textDecoration: "none", textAlign: "center", fontWeight: 600 }}>For brands: media kit →</Link>}
        </div>
        <Ask slug={slug} accent={d.accent} />
        <h2 style={{ fontSize: 18, margin: "20px 0 10px" }}>Latest reviews</h2>
        {d.posts.length === 0 && <div style={{ opacity: 0.7 }}>Nothing here yet.</div>}
        {d.posts.map((p, i) => {
          const v = VERDICTS[p.verdict];
          return (
            <article key={i} style={box}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{p.title}</b>{p.score ? <span style={{ color: d.accent, fontWeight: 800 }}>{p.score}/10</span> : null}</div>
              {v && <div style={{ fontSize: 13, color: v.color, fontWeight: 700, marginTop: 2 }}>{v.emoji} {v.en}</div>}
              {p.oneLine && <p style={{ margin: "6px 0 0", opacity: 0.9, fontSize: 14 }}>{p.oneLine}</p>}
              {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 6, color: d.accent, fontSize: 13 }}>See the post ↗</a>}
            </article>
          );
        })}
      </main>
    </div>
  );
}
