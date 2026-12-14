// Studio → Community: reply templates and a fair giveaway draw.
import { useState } from "react";
import { Trash2 } from "lucide-react";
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

export default function Community({ life }) {
  return <><Replies life={life} /><Giveaway /></>;
}
