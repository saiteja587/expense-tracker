// Motivation → Together: buddies, team challenges and promises with a stake.
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiGet, apiPost, apiDelete } from "../lib/api";
import { mapLife } from "../lib/life";
import { streakWithFreeze } from "../lib/motivation";
import { fmt, todayISO } from "../lib/format";
import { showToast } from "../lib/toast";
import { notifyLedgerChanged } from "../lib/useLedger";

const card = { borderRadius: 18, padding: 16, marginBottom: 16 };
const H = ({ children, sub }) => <div style={{ marginBottom: 10 }}><div className="lora" style={{ fontSize: 16, fontWeight: 600 }}>{children}</div>{sub && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{sub}</div>}</div>;
const nice = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function Buddies({ habits, today }) {
  const [r, setR] = useState(null);
  const [f, setF] = useState(null);
  const load = () => apiGet("buddies").then(setR).catch((e) => showToast(e.message, "⚠️"));
  useEffect(() => { load(); }, []);
  async function act(fn, ok) { try { await fn(); if (ok) showToast(ok, "🤝"); await load(); return true; } catch (e) { showToast(e.message, "⚠️"); return false; } }
  if (!r) return null;
  return (
    <section aria-label="Buddies" className="card" style={card}>
      <H sub="They see only the streaks you pick, and hear if you miss two days.">Accountability buddy</H>
      {r.mine.map((b) => (
        <div key={b.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, padding: "4px 0" }}>
          <span><b>{b.name}</b> {b.accepted ? "can see" : "hasn't accepted yet:"} {habits.filter((h) => b.habits.includes(h.id)).map((h) => h.name).join(", ")}</span>
          <button type="button" className="icon-btn danger" aria-label={`Stop sharing with ${b.name}`} onClick={() => act(() => apiDelete("buddy", b.id))}><Trash2 size={15} /></button>
        </div>
      ))}
      {r.watching.map((w) => {
        const items = w.rows.map(mapLife);
        return (
          <div key={w.id} style={{ padding: "8px 0", borderTop: "1px solid var(--line)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <b style={{ fontSize: 14 }}>{w.name}{w.accepted ? "" : " wants you as a buddy"}</b>
              <span style={{ display: "flex", gap: 6 }}>
                {w.accepted ? <button type="button" className="chip" onClick={() => act(() => apiPost({ type: "buddy-cheer", id: w.id }), `Cheered ${w.name}`)}>👏 Cheer</button> : <button type="button" className="chip active" onClick={() => act(() => apiPost({ type: "buddy-accept", id: w.id }))}>Accept</button>}
                <button type="button" className="chip" onClick={() => act(() => apiDelete("buddy", w.id))}>{w.accepted ? "Leave" : "Ignore"}</button>
              </span>
            </div>
            {items.filter((x) => x.kind === "habit").map((h) => <div key={h.id} style={{ fontSize: 13 }}>{h.emoji} {h.name}: {streakWithFreeze(items.filter((l) => l.kind === "habit_log" && l.refId === h.id).map((l) => l.date), today).streak}-day streak</div>)}
          </div>
        );
      })}
      {f ? (
        <form style={{ display: "grid", gap: 8, marginTop: 10 }} onSubmit={async (e) => { e.preventDefault(); if (await act(() => apiPost({ type: "buddy", name: f.name, habits: f.habits }), "Invite sent")) setF(null); }}>
          <input aria-label="Buddy's name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="The name they sign in with" />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{habits.map((h) => { const on = f.habits.includes(h.id); return <button key={h.id} type="button" aria-pressed={on} className={`chip${on ? " active" : ""}`} onClick={() => setF({ ...f, habits: on ? f.habits.filter((x) => x !== h.id) : [...f.habits, h.id] })}>{h.emoji} {h.name}</button>; })}</div>
          <button type="submit" className="btn btn-primary" disabled={!f.name.trim() || !f.habits.length}>Invite</button>
        </form>
      ) : habits.length ? <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ name: "", habits: [] })}>Add a buddy</button> : <div style={{ fontSize: 13, color: "var(--muted)" }}>Add a habit first, then you can share it.</div>}
    </section>
  );
}

function Teams({ today }) {
  const [r, setR] = useState(null);
  const [f, setF] = useState(null);
  const load = () => apiGet("teams").then(setR).catch((e) => showToast(e.message, "⚠️"));
  useEffect(() => { load(); }, []);
  async function act(fn) { try { await fn(); await load(); return true; } catch (e) { showToast(e.message, "⚠️"); return false; } }
  if (!r) return null;
  return (
    <section aria-label="Team challenges" className="card" style={card}>
      <H sub="One target, reached together.">Team challenges</H>
      {r.teams.map((t) => {
        const done = t.members.reduce((s, m) => s + m.done, 0);
        const over = t.end < today;
        return (
          <div key={t.id} style={{ padding: "8px 0", borderTop: "1px solid var(--line)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b style={{ fontSize: 14 }}>{t.title}{done >= t.target ? " 🎉" : ""}</b><button type="button" className="icon-btn danger" aria-label={`${t.owner_id === r.me ? "Delete" : "Leave"} ${t.title}`} onClick={() => window.confirm(t.owner_id === r.me ? `Delete "${t.title}" for everyone?` : `Leave "${t.title}"?`) && act(() => apiDelete("team", t.id))}><Trash2 size={15} /></button></div>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{done} of {t.target} {t.unit} · {over ? "ended" : "until"} {nice(t.end)}</div>
            <div style={{ height: 8, borderRadius: 5, background: "var(--line)", overflow: "hidden", margin: "6px 0" }}><div style={{ height: "100%", width: `${Math.min(100, (done / t.target) * 100)}%`, background: "var(--success)" }} /></div>
            <div style={{ fontSize: 12.5 }}>{t.members.map((m) => `${m.user_id === r.me ? "You" : m.name} ${m.joined ? m.done : "(invited)"}`).join(" · ")}</div>
            {!t.joined ? <button type="button" className="chip active" style={{ marginTop: 6 }} onClick={() => act(() => apiPost({ type: "team-join", id: t.id }))}>Join</button> : !over && (
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                <button type="button" className="chip" onClick={() => { const v = window.prompt(`How many ${t.unit || "did you do"}?`, "1"); if (v) act(() => apiPost({ type: "team-log", id: t.id, amount: v })); }}>＋ Add mine</button>
                {t.members.find((m) => m.user_id === r.me)?.done > 0 && <button type="button" className="chip" onClick={() => act(() => apiPost({ type: "team-undo", id: t.id }))}>Undo</button>}
              </div>
            )}
          </div>
        );
      })}
      {f ? (
        <form style={{ display: "grid", gap: 8, marginTop: 10 }} onSubmit={async (e) => { e.preventDefault(); if (await act(() => apiPost({ type: "team", ...f, members: f.members.split(",") }))) setF(null); }}>
          <input aria-label="Challenge" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Walk 200 km together" />
          <div style={{ display: "flex", gap: 8 }}>
            <input aria-label="Team target" type="number" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="Target" />
            <input aria-label="Unit" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="km, pages…" />
            <input aria-label="Days" type="number" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} placeholder="Days" />
          </div>
          <input aria-label="Friends" value={f.members} onChange={(e) => setF({ ...f, members: e.target.value })} placeholder="Friends' sign-in names, comma-separated" />
          <button type="submit" className="btn btn-primary">Start</button>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ title: "", target: "", unit: "", days: "30", members: "" })}>New challenge</button>}
    </section>
  );
}

function Promises({ life, today }) {
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(null);
  const all = life.of("promise");
  const save = (p, status) => life.save({ kind: "promise", id: p.id, date: p.date, data: { what: p.what, person: p.person, amount: p.amount, status } });
  async function settle(p, status) {
    if (status === "broken" && !window.confirm(p.amount > 0 ? `Add ${fmt(p.amount)} you owe ${p.person} to Who owes what?` : "Mark it as missed?")) return;
    setBusy(p.id);
    try {
      await save(p, status);
      if (status === "broken" && p.amount > 0) {
        try {
          await apiPost({ type: "ious", personName: p.person, amount: p.amount, direction: "i_owe", note: `Promise: ${p.what}` });
          notifyLedgerChanged();
        } catch (e) { await save(p, "open"); throw e; }
      }
    } catch (e) { showToast(e.message, "⚠️"); } finally { setBusy(null); }
  }
  return (
    <section aria-label="Promises" className="card" style={card}>
      <H sub="Miss it, and the amount is added to what you owe them.">Promise with a stake</H>
      {all.map((p) => (
        <div key={p.id} style={{ padding: "6px 0", borderTop: "1px solid var(--line)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13.5 }}><span>{p.status === "kept" ? "✅ " : p.status === "broken" ? "❌ " : ""}{p.what}<span style={{ color: "var(--muted)" }}> · by {nice(p.date)} · {fmt(p.amount || 0)} to {p.person}</span></span><button type="button" className="icon-btn danger" aria-label={`Remove promise ${p.what}`} onClick={() => life.remove(p.id, "Remove this promise?")}><Trash2 size={15} /></button></div>
          {p.status === "open" && <div style={{ display: "flex", gap: 6, marginTop: 4 }}><button type="button" className="chip" disabled={busy === p.id} onClick={() => settle(p, "kept")}>I kept it</button><button type="button" className="chip" disabled={busy === p.id} onClick={() => settle(p, "broken")}>I missed it</button>{p.date < today && <span style={{ fontSize: 12, color: "var(--warn)" }}>The day has passed</span>}</div>}
        </div>
      ))}
      {f ? (
        <form style={{ display: "grid", gap: 8, marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "promise", date: f.date, data: { ...f, status: "open" } }); setF(null); } catch (err) { showToast(err.message, "⚠️"); } }}>
          <input aria-label="Promise" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} placeholder="I promise to…" />
          <div style={{ display: "flex", gap: 8 }}>
            <input aria-label="Promise to" value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} placeholder="Friend" />
            <input aria-label="Stake" type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="₹" />
          </div>
          <label style={{ display: "grid", gap: 3 }}><span className="field-label">By</span><input type="date" min={todayISO()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <button type="submit" className="btn btn-primary" disabled={!f.what.trim() || !f.person.trim() || !f.date || !(f.amount > 0)}>Promise</button>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ what: "", person: "", amount: "100", date: "" })}>Make a promise</button>}
    </section>
  );
}

export default function MotivationTogether({ life, habits, today }) {
  return <><Buddies habits={habits} today={today} /><Teams today={today} /><Promises life={life} today={today} /></>;
}
