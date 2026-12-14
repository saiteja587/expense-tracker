// Motivation: today, rewards, progress, together and focus. The maths is in
// lib/motivation.js.
import { useEffect, useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { useLife } from "../lib/useLife";
import { useLedger } from "../lib/useLedger";
import { apiGet, apiPost } from "../lib/api";
import { coins, COIN_RULES, garden, skipJar, thenVsNow, records, whatHelps, weekStart } from "../lib/motivation";
import { addDays } from "../lib/ledger";
import { fileToCompressedDataUrl } from "../lib/receiptImage";
import { fmt, todayISO } from "../lib/format";
import { showToast } from "../lib/toast";
import { celebrate } from "../lib/celebrate";
import MotivationToday from "../components/MotivationToday";
import MotivationTogether from "../components/MotivationTogether";
import FocusTimer from "../components/FocusTimer";
import LifePhoto from "../components/LifePhoto";
import PageHeader, { Loading, pageStyle } from "../components/PageHeader";

const card = { borderRadius: 18, padding: 16, marginBottom: 16 };
const H = ({ children, sub }) => <div style={{ marginBottom: 10 }}><div className="lora" style={{ fontSize: 16, fontWeight: 600 }}>{children}</div>{sub && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{sub}</div>}</div>;
const TABS = [["today", "☀️ Today"], ["rewards", "🪙 Rewards"], ["progress", "📈 Progress"], ["together", "🤝 Together"], ["focus", "⏱️ Focus"]];
const KINDS = ["habit", "habit_log", "day_log", "task3", "why", "letter", "comeback", "reward", "redeem", "skip", "win", "promise", "focus", "week_focus", "goal"];
const GOAL_FIELDS = ["title", "type", "target", "start", "current", "unit", "accountId", "habitId", "done", "began"];
const nice = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const fail = (e) => showToast(e.message, "⚠️");
const Del = ({ label, onClick }) => <button type="button" className="icon-btn danger" aria-label={label} onClick={onClick}><Trash2 size={15} /></button>;
const row = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "6px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 };
async function readPhoto(e, set) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try { set(await fileToCompressedDataUrl(file, { maxDimension: 1000, quality: 0.6 })); } catch (err) { fail(err); }
}

function Whys({ life }) {
  const [f, setF] = useState(null);
  const goals = life.of("goal");
  return (
    <section aria-label="Why" className="card" style={card}>
      <H sub="Shown here, on Pause, and on Home when you go over today's budget.">Why I&apos;m doing this</H>
      {life.of("why").map((w) => (
        <div key={w.id} style={{ ...row, alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>{w.hasPhoto && <LifePhoto id={w.id} alt={w.reason} />}<div style={{ fontSize: 14 }}>{w.reason}</div>{w.goal && <div style={{ fontSize: 12, color: "var(--muted)" }}>🎯 {w.goal}</div>}</div>
          <Del label={`Remove why: ${w.reason}`} onClick={() => life.remove(w.id, "Remove this?")} />
        </div>
      ))}
      {f ? (
        <form style={{ display: "grid", gap: 8, marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "why", data: { reason: f.reason, goal: f.goal }, photo: f.photo }); setF(null); } catch (err) { fail(err); } }}>
          <textarea aria-label="My reason" rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. A house for my parents" maxLength={300} />
          {goals.length > 0 && <select aria-label="For goal" value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })}><option value="">No particular goal</option>{goals.map((g) => <option key={g.id}>{g.title}</option>)}</select>}
          <label className="chip" style={{ justifySelf: "start" }}>{f.photo ? "Photo added ✓" : "📷 Photo"}<input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => readPhoto(e, (photo) => setF((x) => ({ ...x, photo })))} /></label>
          <button type="submit" className="btn btn-primary" disabled={!f.reason.trim()}>Save</button>
        </form>
      ) : <button type="button" className="chip" onClick={() => setF({ reason: "", goal: "" })}>Add a reason</button>}
    </section>
  );
}

function Nudges() {
  const [p, setP] = useState(null);
  useEffect(() => { apiGet("nudge-prefs").then(setP).catch(() => {}); }, []);
  if (!p) return null;
  async function set(k) {
    const next = { ...p, [k]: !p[k] };
    setP(next);
    try { await apiPost({ type: "nudge-prefs", ...next }); } catch (e) { setP(p); fail(e); }
  }
  return (
    <section aria-label="Nudges" className="card" style={card}>
      <H sub="Both need notifications turned on in Settings.">Nudges</H>
      {[["morning", "Morning note", "Around 7 AM: your goal, best streak and a line from your week"], ["missTwice", "Never miss twice", "Around 9 PM, only if you missed a habit yesterday and it's still open"]].map(([k, t, d]) => (
        <label key={k} style={{ ...row, cursor: "pointer" }}><span>{t}<span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{d}</span></span><input type="checkbox" checked={!!p[k]} onChange={() => set(k)} style={{ width: 20, height: 20 }} /></label>
      ))}
    </section>
  );
}

function Rewards({ life, data, today }) {
  const [f, setF] = useState(null);
  const [skip, setSkip] = useState(null);
  const [busy, setBusy] = useState(false);
  const c = coins({ habitLogs: life.of("habit_log"), tasks: life.of("task3"), sugarDays: data.challengeDays || {}, skips: life.of("skip"), focus: life.of("focus"), comebacks: life.of("comeback"), promises: life.of("promise"), redeems: life.of("redeem"), todayIso: today });
  const good = [...life.of("habit_log").map((l) => l.date), ...life.of("task3").filter((t) => t.done).map((t) => t.date), ...life.of("focus").map((x) => x.date), ...Object.entries(data.challengeDays || {}).filter(([, v]) => v === true).map(([d]) => d)];
  const g = garden(good, today);
  const skips = life.of("skip");
  const jar = skipJar(skips);
  const goals = life.of("goal").filter((x) => !x.done);
  async function redeem(r) {
    if (busy || !window.confirm(`Spend ${r.cost} coins on ${r.name}?`)) return;
    setBusy(true);
    try { await life.save({ kind: "redeem", date: today, data: { name: r.name, cost: r.cost } }); celebrate({ title: r.name, message: "You earned it. Enjoy.", emoji: "🎁" }); } catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function moved() {
    if (!window.confirm(`Have you really moved ${fmt(jar.unmoved)} into savings?`)) return;
    setBusy(true);
    try { for (const s of skips.filter((x) => !x.moved)) await life.save({ kind: "skip", id: s.id, date: s.date, data: { what: s.what, amount: s.amount, goal: s.goal, moved: true } }); } catch (e) { fail(e); } finally { setBusy(false); }
  }
  return (
    <>
      <section aria-label="Garden" className="card" style={{ ...card, textAlign: "center" }}>
        <div style={{ fontSize: 64, lineHeight: 1.1, filter: g.resting ? "grayscale(.7)" : "none" }} aria-hidden="true">{g.emoji}</div>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{g.resting ? "Resting. One good thing today wakes it up." : `Your garden: ${g.name}`}</div>
        <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{g.total} good day{g.total === 1 ? "" : "s"} · {g.toNext} more for {g.next}</div>
        {g.trees > 0 && <div style={{ fontSize: 22 }} aria-label={`${g.trees} trees grown`}>{"🌳".repeat(Math.min(12, g.trees))}</div>}
      </section>
      <section aria-label="Coins" className="card" style={card}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><H sub={`${c.earned} earned · ${c.spent} spent`}>Reward shop</H><div className="lora tabnum" style={{ fontSize: 26, fontWeight: 700 }}>🪙 {c.balance}</div></div>
        {life.of("reward").sort((a, b) => a.cost - b.cost).map((r) => (
          <div key={r.id} style={row}><span>{r.name}</span><span style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button type="button" className="chip" disabled={busy || c.balance < r.cost} onClick={() => redeem(r)}>{c.balance >= r.cost ? `Get it · ${r.cost}` : `${r.cost - c.balance} to go`}</button>
            <Del label={`Remove reward ${r.name}`} onClick={() => life.remove(r.id, `Remove ${r.name}?`)} /></span></div>
        ))}
        {f ? (
          <form style={{ display: "flex", gap: 8, marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "reward", data: f }); setF(null); } catch (err) { fail(err); } }}>
            <input aria-label="Reward" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Movie night" />
            <input aria-label="Coins" type="number" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} placeholder="Coins" style={{ width: 90 }} />
            <button type="submit" className="btn btn-primary" disabled={!f.name.trim() || !(f.cost > 0)}>Add</button>
          </form>
        ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ name: "", cost: "50" })}>Add a reward</button>}
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 10 }}>{COIN_RULES.map(([, n, t]) => `${n} for ${t}`).join(" · ")}</div>
      </section>
      <section aria-label="Skip jar" className="card" style={card}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><H sub="Tap when you resist buying something.">I skipped it</H><div className="lora tabnum" style={{ fontSize: 22, fontWeight: 700 }}>{fmt(jar.total)}</div></div>
        {skip ? (
          <form style={{ display: "grid", gap: 8 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "skip", date: today, data: skip }); setSkip(null); showToast(`${fmt(Number(skip.amount))} not spent`, "🎉"); } catch (err) { fail(err); } }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input aria-label="What I skipped" value={skip.what} onChange={(e) => setSkip({ ...skip, what: e.target.value })} placeholder="What did you skip?" />
              <input aria-label="Amount skipped" type="number" inputMode="decimal" value={skip.amount} onChange={(e) => setSkip({ ...skip, amount: e.target.value })} placeholder="₹" style={{ width: 100 }} />
            </div>
            {goals.length > 0 && <select aria-label="Skip goes towards" value={skip.goal} onChange={(e) => setSkip({ ...skip, goal: e.target.value })}><option value="">No particular goal</option>{goals.map((x) => <option key={x.id}>{x.title}</option>)}</select>}
            <button type="submit" className="btn btn-primary" disabled={!skip.what.trim() || !(skip.amount > 0)}>Add to jar</button>
          </form>
        ) : <button type="button" className="btn btn-primary btn-block" onClick={() => setSkip({ what: "", amount: "", goal: "" })}>I skipped something</button>}
        {jar.unmoved > 0 && <div style={{ fontSize: 13, marginTop: 10 }}>{fmt(jar.unmoved)} not yet moved to savings. <button type="button" className="chip" disabled={busy} onClick={moved}>I&apos;ve moved it</button></div>}
        {skips.slice(0, 8).map((s) => <div key={s.id} style={row}><span>{s.what}<span style={{ color: "var(--muted)" }}> · {nice(s.date)}{s.goal ? ` · ${s.goal}` : ""}{s.moved ? " · moved" : ""}</span></span><span>{fmt(s.amount || 0)} <Del label={`Remove ${s.what}`} onClick={() => life.remove(s.id)} /></span></div>)}
      </section>
    </>
  );
}

function Progress({ life, data, derived, today }) {
  const [win, setWin] = useState(null);
  const [letter, setLetter] = useState(null);
  const [open, setOpen] = useState(null);
  const [shown, setShown] = useState(6);
  const all = useMemo(() => ({ items: derived.items, habits: life.of("habit"), habitLogs: life.of("habit_log"), sugarDays: data.challengeDays || {}, dayLogs: life.of("day_log"), todayIso: today }), [life, data, derived, today]);
  const tv = useMemo(() => thenVsNow(all), [all]);
  const rec = useMemo(() => records(all), [all]);
  const helps = useMemo(() => whatHelps(all), [all]);
  const show = (r, v) => (v == null ? "—" : r.key === "spend" ? fmt(v) : v.toLocaleString("en-IN"));
  const tone = (r, v) => (v == null || !r.better || r.now === v ? "var(--ink)" : (r.now - v) * r.better > 0 ? "var(--success)" : "var(--warn)");
  return (
    <>
      <section aria-label="Then vs now" className="card" style={card}>
        <H sub="This month so far, against the same days before.">Then vs now</H>
        {tv.length === 0 ? <div style={{ fontSize: 13, color: "var(--muted)" }}>Needs at least 3 months of history.</div> : (
          <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
            <thead><tr style={{ color: "var(--muted)", textAlign: "right" }}><th style={{ textAlign: "left", fontWeight: 400 }}></th><th style={{ fontWeight: 400 }}>1 year ago</th><th style={{ fontWeight: 400 }}>3 months ago</th><th style={{ fontWeight: 400 }}>Now</th></tr></thead>
            <tbody>{tv.map((r) => <tr key={r.key} className="tabnum" style={{ textAlign: "right" }}><td style={{ textAlign: "left", padding: "4px 0" }}>{r.label}</td><td>{show(r, r.m12)}</td><td>{show(r, r.m3)}</td><td style={{ fontWeight: 700, color: tone(r, r.m3 ?? r.m12) }}>{show(r, r.now)}</td></tr>)}</tbody>
          </table>
        )}
      </section>
      {rec.length > 0 && <section aria-label="Personal records" className="card" style={card}><H>Personal records</H>{rec.map((r) => <div key={r.label} style={row}><span>{r.emoji} {r.label}{r.when ? <span style={{ color: "var(--muted)", fontSize: 12 }}> · {nice(r.when)}</span> : null}</span><b>{r.value}</b></div>)}</section>}
      <section aria-label="What helps you" className="card" style={card}>
        <H sub="What goes together in your own days. It doesn't prove one causes the other.">What helps you</H>
        {helps.length === 0 ? <div style={{ fontSize: 13, color: "var(--muted)" }}>Nothing clear yet. It needs a few weeks of sleep, mood, steps or habits.</div> : helps.map((h) => <div key={h.key} style={row}><span>{h.text}</span><span style={{ fontSize: 11.5, color: "var(--muted)", whiteSpace: "nowrap" }}>{h.days} days</span></div>)}
      </section>
      <section aria-label="Proud wall" className="card" style={card}>
        <H sub="For a low day.">Proud wall</H>
        {win ? (
          <form style={{ display: "grid", gap: 8, marginBottom: 10 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "win", date: today, data: { text: win.text }, photo: win.photo }); setWin(null); } catch (err) { fail(err); } }}>
            <input aria-label="My win" value={win.text} onChange={(e) => setWin({ ...win, text: e.target.value })} placeholder="What are you proud of?" maxLength={200} />
            <label className="chip" style={{ justifySelf: "start" }}>{win.photo ? "Photo added ✓" : "📷 Photo"}<input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => readPhoto(e, (photo) => setWin((x) => ({ ...x, photo })))} /></label>
            <button type="submit" className="btn btn-primary" disabled={!win.text.trim()}>Add</button>
          </form>
        ) : <button type="button" className="chip" onClick={() => setWin({ text: "" })}>Add a win</button>}
        {life.of("win").slice(0, shown).map((w) => <div key={w.id} style={{ ...row, alignItems: "flex-start" }}><div style={{ flex: 1 }}>{w.hasPhoto && <LifePhoto id={w.id} alt={w.text} />}{w.text}<div style={{ fontSize: 12, color: "var(--muted)" }}>{nice(w.date)}</div></div><Del label={`Remove win ${w.text}`} onClick={() => life.remove(w.id, "Remove this win?")} /></div>)}
        {life.of("win").length > shown && <button type="button" className="chip" onClick={() => setShown(shown + 10)}>Show more</button>}
      </section>
      <section aria-label="Letters" className="card" style={card}>
        <H sub="Stays closed until the day you choose.">Letter to future you</H>
        {letter ? (
          <form style={{ display: "grid", gap: 8, marginBottom: 10 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "letter", date: letter.date, data: { title: letter.title, text: letter.text } }); setLetter(null); showToast("Sealed", "💌"); } catch (err) { fail(err); } }}>
            <input aria-label="Letter title" value={letter.title} onChange={(e) => setLetter({ ...letter, title: e.target.value })} placeholder="Title (you can see this)" maxLength={60} />
            <textarea aria-label="Letter" rows={5} value={letter.text} onChange={(e) => setLetter({ ...letter, text: e.target.value })} placeholder="Dear me…" maxLength={3000} />
            <label style={{ display: "grid", gap: 3 }}><span className="field-label">Open on</span><input type="date" min={addDays(today, 1)} value={letter.date} onChange={(e) => setLetter({ ...letter, date: e.target.value })} /></label>
            <button type="submit" className="btn btn-primary" disabled={!letter.text.trim() || !(letter.date > today)}>Seal it</button>
          </form>
        ) : <button type="button" className="chip" onClick={() => setLetter({ title: "", text: "", date: "" })}>Write a letter</button>}
        {life.of("letter").map((l) => <div key={l.id} style={row}><div style={{ flex: 1 }}>{l.date > today ? "🔒" : "💌"} {l.title || "Letter"}<span style={{ color: "var(--muted)" }}> · {l.date > today ? "opens" : "opened"} {nice(l.date)}</span>{l.date <= today && (open === l.id ? <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{l.text}</div> : <button type="button" className="chip" style={{ marginLeft: 8 }} onClick={() => setOpen(l.id)}>Read</button>)}</div><Del label={`Remove letter ${l.title || ""}`} onClick={() => life.remove(l.id, "Delete this letter for good?")} /></div>)}
      </section>
    </>
  );
}

function Focus({ life, today }) {
  const week = weekStart(today);
  const saved = life.of("week_focus").find((w) => w.date === week);
  // Sunday's reset is for the week that starts tomorrow.
  const sunday = new Date(today + "T00:00:00").getDay() === 0;
  const target = sunday ? addDays(week, 7) : week;
  const existing = life.of("week_focus").find((w) => w.date === target);
  const [f, setF] = useState(null);
  const goals = life.of("goal").filter((g) => g.type === "custom" && !g.done).map((g) => ({ id: g.id, title: g.title, date: g.date, current: g.current, raw: Object.fromEntries(GOAL_FIELDS.filter((k) => g[k] !== undefined && g[k] !== "").map((k) => [k, g[k]])) }));
  const sessions = life.of("focus");
  const mins = sessions.filter((s) => s.date >= week).reduce((t, s) => t + (s.minutes || 0), 0);
  return (
    <>
      <FocusTimer life={life} goals={goals} today={today} />
      {sessions.length > 0 && <div className="card" style={card}><H sub={`${mins} minutes this week · ${sessions.length} sessions in all`}>Sessions</H>{sessions.slice(0, 5).map((s) => <div key={s.id} style={row}><span>{s.what || "Focus"}<span style={{ color: "var(--muted)" }}> · {nice(s.date)}</span></span><span>{s.minutes} min</span></div>)}</div>}
      <section aria-label="Sunday reset" className="card" style={card}>
        <H sub={`For the week of ${nice(target)}`}>Sunday reset</H>
        {sunday && saved?.focus && <div style={{ fontSize: 13, marginBottom: 8 }}>Last week&apos;s focus was <b>{saved.focus}</b>.</div>}
        {existing && !f ? <><div style={{ fontSize: 15, fontWeight: 600 }}>🧭 {existing.focus}</div>{existing.went && <div style={{ fontSize: 13 }}>Went well: {existing.went}</div>}{existing.change && <div style={{ fontSize: 13 }}>To change: {existing.change}</div>}<button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ went: existing.went || "", change: existing.change || "", focus: existing.focus })}>Edit</button></> : f ? (
          <form style={{ display: "grid", gap: 8 }} onSubmit={async (e) => { e.preventDefault(); try { await life.save({ kind: "week_focus", id: existing?.id, date: target, data: f }); setF(null); } catch (err) { fail(err); } }}>
            <input aria-label="What went well" value={f.went} onChange={(e) => setF({ ...f, went: e.target.value })} placeholder="What went well?" maxLength={300} />
            <input aria-label="What to change" value={f.change} onChange={(e) => setF({ ...f, change: e.target.value })} placeholder="What would you change?" maxLength={300} />
            <input aria-label="One focus" value={f.focus} onChange={(e) => setF({ ...f, focus: e.target.value })} placeholder="The one focus for the week" maxLength={120} />
            <button type="submit" className="btn btn-primary" disabled={!f.focus.trim()}>Save</button>
          </form>
        ) : <button type="button" className="btn btn-primary" onClick={() => setF({ went: "", change: "", focus: "" })}>Start</button>}
      </section>
    </>
  );
}

export default function MotivationPage() {
  const life = useLife(KINDS);
  const { data, derived } = useLedger();
  const today = todayISO();
  const [tab, setTab] = useState("today");
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (TABS.some(([k]) => k === t)) setTab(t);
  }, []);
  function change(k) {
    setTab(k);
    // Today's card keeps its own copy of the data; pick up what it changed.
    life.reload();
  }
  if (!life.loaded || !data || !derived) return <Loading />;
  const habits = life.of("habit").filter((h) => !h.archived);
  return (
    <div className="page-container" style={pageStyle}>
      <PageHeader icon={<Sparkles size={22} color="var(--accent-solid)" />} title="Motivation" sub="Small wins, rewards and a fresh start when you need one." />
      <div className="h-scroll" data-no-tab-swipe="1" role="tablist" aria-label="Motivation" style={{ gap: 6, marginBottom: 16 }}>
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`chip${tab === k ? " active" : ""}`} style={{ flexShrink: 0 }} onClick={() => change(k)}>{l}</button>)}
      </div>
      {tab === "today" && <><MotivationToday data={data} derived={derived} today={today} /><Whys life={life} /><Nudges /></>}
      {tab === "rewards" && <Rewards life={life} data={data} today={today} />}
      {tab === "progress" && <Progress life={life} data={data} derived={derived} today={today} />}
      {tab === "together" && <MotivationTogether life={life} habits={habits} today={today} />}
      {tab === "focus" && <Focus life={life} today={today} />}
    </div>
  );
}
