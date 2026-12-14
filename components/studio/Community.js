// Studio → Community: reply templates and a fair giveaway draw.
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiGet, apiPost } from "../../lib/api";
import { entrants, draw } from "../../lib/channel";
import { showToast } from "../../lib/toast";
import { card, fail, H, Chips } from "./Editor";

const STARTERS = [
  ["en", "Thanks for watching! Which part did you like most?"],
  ["en", "Fair point. I felt the second half made up for it. Did you see it in a theatre?"],
  ["en", "Added to my list! I'll review it soon."],
  ["te", "థాంక్స్! మీకు ఏ సీన్ బాగా నచ్చింది?"],
  ["te", "మంచి పాయింట్. త్వరలో దీని రివ్యూ పెడతాను."],
];
// Fair randomness from the phone's crypto source.
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

function Replies({ life }) {
  const [f, setF] = useState(null);
  const replies = life.of("reply");
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => showToast("Copied", "📋"), () => showToast("Select and copy it", "⚠️"));
  return (
    <section className="card" style={card} aria-label="Reply templates">
      <H sub="Tap to copy, then paste in Instagram and make it personal.">Comment replies</H>
      {replies.map((x) => (
        <div key={x.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", borderTop: "1px solid var(--line)" }}>
          <button type="button" onClick={() => copy(x.text)} style={{ flex: 1, textAlign: "left", background: "none", border: "none", padding: 0, fontSize: 13.5, cursor: "pointer", color: "inherit" }}>{x.text}</button>
          <button type="button" className="icon-btn danger" aria-label="Remove reply" onClick={() => life.remove(x.id)}><Trash2 size={15} /></button>
        </div>
      ))}
      {replies.length === 0 && <button type="button" className="chip" onClick={async () => { try { for (const [lang, text] of STARTERS) await life.save({ kind: "reply", data: { lang, text } }); } catch (e) { fail(e); } }}>Add some to start with</button>}
      {f ? (
        <form style={{ display: "grid", gap: 8, marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "reply", data: f }); setF(null); } catch (err) { fail(err); } }}>
          <Chips label="Reply language" options={{ en: "English", te: "తెలుగు" }} value={f.lang} onChange={(lang) => setF({ ...f, lang })} />
          <textarea aria-label="Reply" rows={2} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} maxLength={500} />
          <button type="submit" className="btn btn-primary" disabled={!f.text.trim()}>Save</button>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8, marginLeft: 6 }} onClick={() => setF({ lang: "en", text: "" })}>New reply</button>}
    </section>
  );
}

function Giveaway() {
  const [text, setText] = useState("");
  const [skip, setSkip] = useState("");
  const [count, setCount] = useState(1);
  const [winners, setWinners] = useState(null);
  const people = entrants(text, skip.split(/[\s,]+/).filter(Boolean));
  return (
    <section className="card" style={card} aria-label="Giveaway">
      <H sub="Paste the comments or names. Each person counts once.">Giveaway draw</H>
      <textarea aria-label="Entries" rows={6} value={text} onChange={(e) => { setText(e.target.value); setWinners(null); }} placeholder={"@ravi_k nice!\n@priya.m count me in\n…"} />
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <input aria-label="Leave out" value={skip} onChange={(e) => setSkip(e.target.value)} placeholder="Leave out (your own handle, past winners)" />
        <input aria-label="Winners" type="number" min="1" max="20" value={count} onChange={(e) => setCount(Math.min(20, Math.max(1, parseInt(e.target.value, 10) || 1)))} style={{ width: 80 }} />
      </div>
      <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 8 }} disabled={!people.length} onClick={() => setWinners(draw(people, count, rand))}>Draw from {people.length} {people.length === 1 ? "person" : "people"}</button>
      {winners && <div role="status" style={{ marginTop: 10, fontSize: 15 }}>🎉 {winners.map((w) => <b key={w} style={{ marginRight: 8 }}>@{w.replace(/^@/, "")}</b>)}<div style={{ fontSize: 12, color: "var(--muted)" }}>Drawn {new Date().toLocaleString("en-IN")}. Take a screenshot for proof.</div></div>}
      <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 8 }}>Instagram&apos;s rules: say it isn&apos;t run by Instagram, and post the terms (who can enter, dates, prize).</div>
    </section>
  );
}

// Comments on your latest posts, answered from here (needs the comments permission).
function Inbox({ life, ig }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  const [text, setText] = useState("");
  const [onlyNew, setOnlyNew] = useState(true);
  const load = () => { setError(""); apiGet("ig-comments").then((d) => setList(d.comments || []), (e) => { setError(e.message); setList([]); }); };
  useEffect(() => { if (ig?.connected) load(); }, [ig?.connected]);
  if (!ig?.connected) return null;
  const shown = (list || []).filter((c) => !onlyNew || !c.answered);
  async function send(c) {
    try { await apiPost({ type: "ig-reply", id: c.id, message: text }); setList((xs) => xs.map((x) => (x.id === c.id ? { ...x, answered: true, replies: [...x.replies, { text, username: ig.username }] } : x))); setOpen(null); setText(""); showToast("Replied", "💬"); } catch (e) { fail(e); }
  }
  return (
    <section className="card" style={card} aria-label="Comments inbox">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <H sub="Your last 8 posts.">Comments</H>
        <button type="button" className="chip" onClick={load}>Refresh</button>
      </div>
      <label style={{ display: "flex", gap: 8, fontSize: 13 }}><input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} /> Only ones I haven&apos;t answered</label>
      {list === null && <div style={{ fontSize: 13, color: "var(--muted)" }}>Loading…</div>}
      {error && <div style={{ fontSize: 13, color: "var(--danger)" }}>{error}. The token needs the instagram_business_manage_comments permission.</div>}
      {list && !error && shown.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>All caught up ✓</div>}
      {shown.slice(0, 30).map((c) => (
        <div key={c.id} style={{ padding: "8px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 }}>
          <div><b>@{c.username}</b> {c.text}</div>
          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>on {c.post.title || "a post"} · {new Date(c.timestamp).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{c.answered ? " · answered" : ""}</div>
          {open === c.id ? (
            <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
              <textarea aria-label={`Reply to ${c.username}`} rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{life.of("reply").slice(0, 6).map((x) => <button key={x.id} type="button" className="chip" style={{ fontSize: 11.5 }} onClick={() => setText(`@${c.username} ${x.text}`)}>{x.text.slice(0, 28)}{x.text.length > 28 ? "…" : ""}</button>)}</div>
              <div style={{ display: "flex", gap: 6 }}><button type="button" className="btn btn-primary" disabled={!text.trim()} onClick={() => send(c)}>Reply</button><button type="button" className="btn btn-secondary" onClick={() => setOpen(null)}>Cancel</button></div>
            </div>
          ) : <button type="button" className="chip" style={{ marginTop: 4 }} onClick={() => { setOpen(c.id); setText(`@${c.username} `); }}>Reply</button>}
        </div>
      ))}
    </section>
  );
}

export default function Community({ life, ig }) {
  return <><Inbox life={life} ig={ig} /><Replies life={life} /><Giveaway /></>;
}
