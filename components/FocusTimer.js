// Focus timer (25 minutes) and the 5-minute start. The end time is kept on
// the phone, so locking it or reloading the page doesn't lose the session.
import { useEffect, useRef, useState } from "react";
import { showToast } from "../lib/toast";
import { vibrate } from "../lib/haptics";

const KEY = "focus_timer_v1";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const write = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* ignore */ } };

export default function FocusTimer({ life, goals, today }) {
  const [run, setRun] = useState(null);
  const [now, setNow] = useState(0);
  const [what, setWhat] = useState("");
  const [goal, setGoal] = useState("");
  const saving = useRef(false);
  useEffect(() => { setRun(read()); setNow(Date.now()); }, []);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [run]);
  const left = run ? Math.max(0, Math.ceil((run.end - now) / 1000)) : 0;

  function start(minutes) {
    const r = { end: Date.now() + minutes * 60000, minutes, what: what.trim(), goal, date: today };
    write(r);
    setNow(Date.now());
    setRun(r);
  }
  async function finish(r) {
    if (saving.current) return;
    saving.current = true;
    try {
      await life.save({ kind: "focus", date: r.date, data: { minutes: r.minutes, what: r.what, goal: r.goal } });
      write(null);
      setRun(null);
      const g = goals.find((x) => x.title === r.goal);
      if (g) await life.save({ kind: "goal", id: g.id, date: g.date || null, data: { ...g.raw, current: (g.current || 0) + 1 } });
      vibrate([60, 40, 60]);
      showToast(`${r.minutes} minutes done${g ? ` · +1 on ${g.title}` : ""}`, "⏱️");
      if (r.minutes === 5) setWhat(r.what);
    } catch (e) { showToast(`${e.message}. Tap Save session to try again.`, "⚠️"); } finally { saving.current = false; }
  }
  useEffect(() => { if (run && now >= run.end && !run.tried) { setRun({ ...run, tried: true }); finish(run); } }, [now, run]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section aria-label="Focus timer" className="card" style={{ borderRadius: 18, padding: 16, marginBottom: 16 }}>
      <div className="lora" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>Focus timer</div>
      {run ? (
        <div style={{ textAlign: "center" }}>
          {run.what && <div style={{ fontSize: 14 }}>{run.what}</div>}
          <div className="lora tabnum" role="timer" style={{ fontSize: 52, fontWeight: 700 }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</div>
          {left > 0
            ? <button type="button" className="btn btn-secondary" onClick={() => { if (window.confirm("Stop? This session won't count.")) { write(null); setRun(null); } }}>Stop</button>
            : <button type="button" className="btn btn-primary" onClick={() => finish(run)}>Save session</button>}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          <input aria-label="Focus on" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="What are you working on? (optional)" maxLength={80} />
          {goals.length > 0 && <select aria-label="Counts towards" value={goal} onChange={(e) => setGoal(e.target.value)}><option value="">Doesn&apos;t count towards a goal</option>{goals.map((g) => <option key={g.id} value={g.title}>+1 on {g.title}</option>)}</select>}
          <button type="button" className="btn btn-primary" onClick={() => start(25)}>Focus for 25 minutes</button>
          <button type="button" className="btn btn-secondary" onClick={() => start(5)}>Just start: 5 minutes</button>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Keep this page open to hear the buzz. If you leave, it&apos;s saved when you come back.</div>
        </div>
      )}
    </section>
  );
}
