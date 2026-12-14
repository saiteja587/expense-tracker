// Today's 3 tasks and the daily score. Used on Home (compact) and on the
// Motivation page.
import { useMemo, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useLife } from "../lib/useLife";
import { dailyScore, weekStart } from "../lib/motivation";
import { todayBudget } from "../lib/ledger";
import { showToast } from "../lib/toast";
import { celebrate } from "../lib/celebrate";

const KINDS = ["task3", "habit", "habit_log", "day_log", "week_focus"];

export default function MotivationToday({ data, derived, today, compact = false }) {
  const life = useLife(KINDS);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const tasks = useMemo(() => life.of("task3").filter((t) => t.date === today).sort((a, b) => a.id - b.id), [life, today]);
  const score = useMemo(() => {
    if (!life.loaded || !data || !derived) return null;
    const b = todayBudget({ items: derived.items, balance: derived.spendable, todayIso: today, hasMoney: derived.hasMoney });
    return dailyScore({ date: today, items: derived.items, perDay: derived.hasMoney ? b.perDay : null, habits: life.of("habit"), habitLogs: life.of("habit_log"), sugarDays: data.challengeDays || {}, dayLog: life.of("day_log").find((l) => l.date === today) || null, tasks });
  }, [life, data, derived, today, tasks]);
  if (!life.loaded) return null;
  const sunday = new Date(today + "T00:00:00").getDay() === 0;
  const thisWeek = weekStart(today);
  const focus = life.of("week_focus").find((w) => w.date === thisWeek);

  async function add(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    try { await life.save({ kind: "task3", date: today, data: { text, done: false } }); setText(""); } catch (err) { showToast(err.message, "⚠️"); } finally { setBusy(false); }
  }
  async function toggle(t) {
    if (busy) return;
    setBusy(true);
    try {
      await life.save({ kind: "task3", id: t.id, date: t.date, data: { text: t.text, done: !t.done } });
      if (!t.done && tasks.length === 3 && tasks.filter((x) => x.done).length === 2) celebrate({ title: "All 3 done", message: "That's today's three finished.", emoji: "✅" });
    } catch (err) { showToast(err.message, "⚠️"); } finally { setBusy(false); }
  }

  return (
    <section aria-label="Today's 3" className="card" style={{ borderRadius: 18, padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <div className="lora" style={{ fontSize: 16, fontWeight: 600 }}>{compact ? <Link href="/motivation" style={{ color: "inherit", textDecoration: "none" }}>Today&apos;s 3 ›</Link> : "Today's 3"}</div>
          {focus?.focus && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>This week: {focus.focus}</div>}
        </div>
        {score && (
          <div style={{ textAlign: "right" }} title={score.parts.map((p) => `${p.label} ${Math.round(p.value * 100)}%`).join(" · ")}>
            <div className="lora tabnum" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1, color: score.score >= 70 ? "var(--success)" : score.score >= 40 ? "var(--warn)" : "var(--text-2)" }}>{score.score}</div>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>score so far</div>
          </div>
        )}
      </div>
      {tasks.map((t) => (
        <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0" }}>
          <label style={{ display: "flex", gap: 10, alignItems: "center", flex: 1, fontSize: 14, textDecoration: t.done ? "line-through" : "none", color: t.done ? "var(--muted)" : "inherit" }}>
            <input type="checkbox" checked={!!t.done} onChange={() => toggle(t)} style={{ width: 20, height: 20 }} /> {t.text}
          </label>
          {!compact && <button type="button" className="icon-btn danger" aria-label={`Remove ${t.text}`} onClick={() => life.remove(t.id)}><Trash2 size={15} /></button>}
        </div>
      ))}
      {tasks.length < 3 && (
        <form onSubmit={add} style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input aria-label="New task" value={text} onChange={(e) => setText(e.target.value)} placeholder={tasks.length ? "One more" : "What matters most today?"} maxLength={100} />
          <button type="submit" className="btn btn-secondary" disabled={busy || !text.trim()}>Add</button>
        </form>
      )}
      {!compact && score && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>{score.parts.map((p) => <span key={p.key} className="chip" style={{ cursor: "default", fontSize: 12, minHeight: 28 }}>{p.label} {Math.round(p.value * 100)}%</span>)}</div>}
      {!compact && !score && <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 8 }}>Your score appears once you track something today: spending, habits, sugar, sleep or water.</div>}
      {compact && sunday && <Link href="/motivation?tab=focus" style={{ display: "block", fontSize: 13, marginTop: 10 }}>🧭 Do your Sunday reset</Link>}
    </section>
  );
}
