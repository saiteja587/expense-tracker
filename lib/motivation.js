// Motivation: daily score, streaks with freezes, comebacks, coins, garden,
// goal dates, then-vs-now, records, what helps you, and the morning note.
// Pure functions (tests/motivation.test.js).
import { addDays } from "./ledger";
import { sleepHoursFrom } from "./life";

const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400000);
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
const total = (xs) => xs.reduce((s, x) => s + x, 0);
const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const weekStart = (iso) => addDays(iso, -((new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7)); // Monday
const real = (x) => !x.isRecurringPending && !x.isTransfer;
const sleepOf = (l) => l.sleepHours || (l.bed && l.wake ? sleepHoursFrom(l.bed, l.wake) : 0);
export const spendByDay = (items, todayIso) => {
  const out = {};
  for (const x of items) if (real(x) && x.date <= todayIso) out[x.date] = (out[x.date] || 0) + x.amount;
  return out;
};

// ---- Daily score ----------------------------------------------------------------
// Only the parts you track count, and they are weighed against each other, so
// someone who doesn't log sleep isn't marked down for it.
export function dailyScore({ date, items = [], perDay = null, habits = [], habitLogs = [], sugarDays = {}, dayLog = null, tasks = [] }) {
  const parts = [];
  const add = (key, label, weight, value) => parts.push({ key, label, weight, value: Math.max(0, Math.min(1, value)) });
  if (perDay > 0) {
    const spent = total(items.filter((x) => real(x) && x.date === date).map((x) => x.amount));
    add("money", "Spending", 30, spent <= perDay ? 1 : 1 - (spent - perDay) / perDay);
  }
  const active = habits.filter((h) => !h.archived && (!h.createdAt || String(h.createdAt).slice(0, 10) <= date));
  if (active.length) add("habits", "Habits", 25, active.filter((h) => habitLogs.some((l) => l.refId === h.id && l.date === date)).length / active.length);
  const mine = tasks.filter((t) => t.date === date);
  if (mine.length) add("tasks", "Today's 3", 20, mine.filter((t) => t.done).length / mine.length);
  if (sugarDays[date] !== undefined) add("sugar", "No sugar", 15, sugarDays[date] ? 1 : 0);
  if (dayLog && sleepOf(dayLog) > 0) add("sleep", "Sleep", 15, sleepOf(dayLog) / 7);
  if (dayLog?.water > 0) add("water", "Water", 10, dayLog.water / 8);
  if (!parts.length) return null;
  return { score: Math.round((total(parts.map((p) => p.weight * p.value)) / total(parts.map((p) => p.weight))) * 100), parts };
}

// ---- Streak with freezes ----------------------------------------------------------
// Every 7 good days earn a freeze (at most 2 saved). A missed day uses one
// automatically. Worked out from the check-ins each time; nothing is stored.
export function streakWithFreeze(dates, todayIso) {
  const done = new Set(dates.filter((d) => d <= todayIso));
  const first = [...done].sort()[0];
  let streak = 0, best = 0, bank = 0, towards = 0;
  const frozen = [];
  if (first) {
    for (let d = first; d <= todayIso; d = addDays(d, 1)) {
      if (done.has(d)) {
        streak++;
        best = Math.max(best, streak);
        if (++towards === 7) { towards = 0; bank = Math.min(2, bank + 1); }
      } else if (d === todayIso) break; // today is still open
      else if (bank > 0 && streak > 0) { bank--; frozen.push(d); } else { streak = 0; towards = 0; }
    }
  }
  return { streak, best, freezes: bank, nextFreezeIn: 7 - towards, frozen };
}

// ---- After a miss -------------------------------------------------------------------
const logDates = (h, logs) => logs.filter((l) => l.refId === h.id).map((l) => l.date);
// A habit you had going (3+ days) and haven't done for two days or more.
export function needsComeback(habit, logs, todayIso) {
  const dates = logDates(habit, logs).filter((d) => d <= todayIso).sort();
  const last = dates[dates.length - 1];
  if (!last || daysBetween(last, todayIso) < 3) return null; // yesterday and the day before both missed
  const { best } = streakWithFreeze(dates, last);
  return best >= 3 ? { best, away: daysBetween(last, todayIso) - 1 } : null;
}
export function comebackProgress(plan, logs, todayIso) {
  const days = [0, 1, 2].map((i) => { const date = addDays(plan.date, i); return { date, done: logs.some((l) => l.refId === plan.refId && l.date === date), future: date > todayIso }; });
  const done = days.filter((d) => d.done).length;
  const over = todayIso > days[2].date;
  return { days, done, complete: done === 3, over, failed: over && done < 3 };
}
// Daily habits done the day before yesterday or earlier that week, missed
// yesterday, and still open today: the day that decides it.
export function atRisk(habits, logs, todayIso) {
  const y = addDays(todayIso, -1);
  return habits.filter((h) => {
    if (h.archived || (h.perWeek || 7) < 6) return false;
    const d = new Set(logDates(h, logs));
    return !d.has(todayIso) && !d.has(y) && [2, 3, 4, 5, 6, 7].some((n) => d.has(addDays(todayIso, -n)));
  });
}

// ---- Coins --------------------------------------------------------------------------------
export const COIN_RULES = [["habit", 2, "a habit check-in"], ["tasks", 5, "finishing all of today's tasks"], ["sugar", 3, "a sugar-free day"], ["skip", 3, "skipping a purchase"], ["focus", 2, "a focus session"], ["comeback", 10, "a finished comeback"], ["promise", 10, "a kept promise"]];
const worth = (k) => COIN_RULES.find((r) => r[0] === k)[1];
export function coins({ habitLogs = [], tasks = [], sugarDays = {}, skips = [], focus = [], comebacks = [], promises = [], redeems = [], todayIso }) {
  const byDay = {};
  for (const t of tasks) (byDay[t.date] = byDay[t.date] || []).push(t);
  const counts = {
    habit: new Set(habitLogs.filter((l) => l.date <= todayIso).map((l) => `${l.refId}|${l.date}`)).size,
    tasks: Object.entries(byDay).filter(([d, ts]) => d <= todayIso && ts.every((t) => t.done)).length,
    sugar: Object.entries(sugarDays).filter(([d, v]) => d <= todayIso && v === true).length,
    skip: skips.length,
    focus: focus.filter((f) => f.minutes >= 5).length,
    comeback: comebacks.filter((c) => comebackProgress(c, habitLogs, todayIso).complete).length,
    promise: promises.filter((p) => p.status === "kept").length,
  };
  const earned = total(Object.entries(counts).map(([k, n]) => n * worth(k)));
  const spent = total(redeems.map((r) => r.cost || 0));
  return { earned, spent, balance: earned - spent, counts };
}

// ---- Garden -----------------------------------------------------------------------------------
const STAGES = [[0, "🌰", "a seed"], [1, "🌱", "a sprout"], [4, "🌿", "leaves"], [10, "🪴", "a young plant"], [18, "🌸", "in bloom"], [30, "🌳", "a tree"]];
// goodDays: dates with anything good done. Every 30 finish a tree and start again.
export function garden(goodDays, todayIso) {
  const days = [...new Set(goodDays)].filter((d) => d <= todayIso).sort();
  const n = days.length;
  const trees = Math.floor(n / 30);
  const at = n - trees * 30;
  const stage = [...STAGES].reverse().find(([need]) => at >= need);
  const next = STAGES.find(([need]) => need > at);
  const last = days[n - 1];
  return { total: n, trees, emoji: stage[1], name: stage[2], toNext: next[0] - at, next: next[2], resting: !!last && daysBetween(last, todayIso) >= 2 };
}

// ---- Treat unlocks ----------------------------------------------------------------------------
// A wish locked behind a habit: so many check-ins since the wish was added.
export function treatLock(wish, habits, logs) {
  if (!wish.unlockHabit || !(wish.unlockDays > 0)) return null;
  const h = habits.find((x) => x.name.toLowerCase() === wish.unlockHabit.toLowerCase());
  if (!h) return null; // the habit is gone: don't hold the treat hostage
  const done = logDates(h, logs).filter((d) => d >= wish.date).length;
  return { habit: h.name, done: Math.min(done, wish.unlockDays), need: wish.unlockDays, left: Math.max(0, wish.unlockDays - done), open: done >= wish.unlockDays };
}

// ---- Goal dates --------------------------------------------------------------------------------
// rate: how much the number moves per day lately (can be negative for weight).
export function goalDate({ current, target, rate, todayIso, extra = 0 }) {
  const gap = target - current;
  if (!gap) return null;
  const toward = (r) => (gap > 0 ? r > 0 : r < 0);
  const eta = (r) => { if (!toward(r)) return null; const days = Math.ceil(gap / r); return days > 3650 ? null : { days, date: addDays(todayIso, days) }; };
  return { at: eta(rate), faster: extra ? eta(rate + extra) : null };
}
// The daily rate for a goal from the last 60 days of its own data.
export function goalRate(goal, { todayIso, balanceOn, weights = [], habitLogs = [] }) {
  const since = addDays(todayIso, -60);
  if (goal.type === "savings") return balanceOn ? (balanceOn(goal, todayIso) - balanceOn(goal, since)) / 60 : 0;
  if (goal.type === "weight") {
    const w = weights.filter((x) => x.weight > 0 && x.date >= since && x.date <= todayIso).sort((a, b) => a.date.localeCompare(b.date));
    const span = w.length > 1 ? daysBetween(w[0].date, w[w.length - 1].date) : 0;
    return span >= 7 ? (w[w.length - 1].weight - w[0].weight) / span : 0;
  }
  const made = String(goal.createdAt || todayIso).slice(0, 10);
  if (goal.type === "habit") {
    const from = made > since ? made : since;
    return habitLogs.filter((l) => l.refId === goal.habitId && l.date >= from && l.date <= todayIso).length / (daysBetween(from, todayIso) + 1);
  }
  const days = daysBetween(made, todayIso);
  return days >= 3 ? ((goal.current || 0) - (goal.began || 0)) / days : 0;
}

// ---- Then vs now --------------------------------------------------------------------------------
function monthBack(iso, n) {
  let y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)) - n;
  while (m < 1) { m += 12; y--; }
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(Math.min(Number(iso.slice(8)), last)).padStart(2, "0")}`;
}
// This month so far against the same days 3 and 12 months ago.
export function thenVsNow({ items = [], habitLogs = [], sugarDays = {}, dayLogs = [], todayIso }) {
  const range = (end) => {
    const from = `${end.slice(0, 7)}-01`;
    const inR = (d) => d >= from && d <= end;
    const logs = dayLogs.filter((l) => inR(l.date));
    const spendItems = items.filter((x) => real(x) && inR(x.date));
    const some = (xs) => (xs.length ? Math.round(avg(xs) * 10) / 10 : null);
    const sugar = Object.entries(sugarDays).filter(([d]) => inR(d));
    const checkins = habitLogs.filter((l) => inR(l.date)).length;
    return {
      spend: spendItems.length ? Math.round(total(spendItems.map((x) => x.amount))) : null,
      habits: checkins || null, sugarFree: sugar.length ? sugar.filter(([, v]) => v === true).length : null,
      sleep: some(logs.map(sleepOf).filter((x) => x > 0)), steps: some(logs.map((l) => l.steps || 0).filter((x) => x > 0)), weight: some(logs.map((l) => l.weight || 0).filter((x) => x > 0)),
    };
  };
  const now = range(todayIso), m3 = range(monthBack(todayIso, 3)), m12 = range(monthBack(todayIso, 12));
  // better: -1 lower is better, 1 higher is better, 0 neither
  return [["spend", "Spent", -1], ["habits", "Habit check-ins", 1], ["sugarFree", "Sugar-free days", 1], ["sleep", "Sleep (hours)", 1], ["steps", "Steps a day", 1], ["weight", "Weight (kg)", 0]]
    .map(([key, label, better]) => ({ key, label, better, now: now[key], m3: m3[key], m12: m12[key] })).filter((r) => r.now != null && (r.m3 != null || r.m12 != null));
}

// ---- Personal records ------------------------------------------------------------------------------
export function records({ items = [], habits = [], habitLogs = [], sugarDays = {}, dayLogs = [], todayIso }) {
  const out = [];
  const byDay = spendByDay(items, todayIso);
  const days = Object.keys(byDay).sort();
  if (days.length) {
    // Whole weeks only, after the first logged week, with something logged.
    const weeks = {};
    for (const d of days) weeks[weekStart(d)] = (weeks[weekStart(d)] || 0) + byDay[d];
    const full = Object.entries(weeks).filter(([w]) => w >= days[0] && addDays(w, 6) < todayIso).sort((a, b) => a[1] - b[1])[0];
    if (full) out.push({ emoji: "💰", label: "Lowest-spend week", value: rupees(full[1]), when: full[0] });
    let run = 0, best = 0, end = null;
    for (let d = days[0]; d < todayIso; d = addDays(d, 1)) { run = byDay[d] ? 0 : run + 1; if (run > best) { best = run; end = d; } }
    if (best > 0) out.push({ emoji: "🌱", label: "Most no-spend days in a row", value: String(best), when: end });
  }
  const top = habits.map((h) => ({ h, best: streakWithFreeze(logDates(h, habitLogs), todayIso).best })).sort((a, b) => b.best - a.best)[0];
  if (top?.best > 0) out.push({ emoji: "🔥", label: `Longest streak: ${top.h.name}`, value: `${top.best} day${top.best > 1 ? "s" : ""}` });
  let sRun = 0, sBest = 0, prev = null;
  for (const d of Object.keys(sugarDays).filter((x) => sugarDays[x] === true && x <= todayIso).sort()) { sRun = prev && addDays(prev, 1) === d ? sRun + 1 : 1; sBest = Math.max(sBest, sRun); prev = d; }
  if (sBest) out.push({ emoji: "🍬", label: "Longest sugar-free run", value: `${sBest} day${sBest > 1 ? "s" : ""}` });
  const steps = dayLogs.filter((l) => l.steps > 0).sort((a, b) => b.steps - a.steps)[0];
  if (steps) out.push({ emoji: "👟", label: "Most steps in a day", value: steps.steps.toLocaleString("en-IN"), when: steps.date });
  return out;
}

// ---- What helps you -----------------------------------------------------------------------------------
// Days that had something against days that didn't. At least 7 of each and a
// clear gap. It shows what goes together, not what causes what.
export function whatHelps({ items = [], habits = [], habitLogs = [], sugarDays = {}, dayLogs = [], todayIso }) {
  const spend = spendByDay(items, todayIso);
  const firstSpend = Object.keys(spend).sort()[0];
  const out = [];
  const compare = (name, withDays, withoutDays, valueOf, describe, minGap) => {
    const a = withDays.map(valueOf).filter((v) => v != null), b = withoutDays.map(valueOf).filter((v) => v != null);
    if (a.length < 7 || b.length < 7 || !avg(b)) return;
    const gap = (avg(a) - avg(b)) / avg(b);
    if (Math.abs(gap) < minGap) return;
    out.push({ key: name, gap, text: describe(avg(a), avg(b)), days: a.length + b.length });
  };
  const spendOn = (d) => (firstSpend && d >= firstSpend && d < todayIso ? spend[d] || 0 : null);
  const moodOf = (d) => dayLogs.find((l) => l.date === d)?.mood || null;
  const pastLogs = dayLogs.filter((l) => l.date < todayIso);
  const slept = pastLogs.filter((l) => sleepOf(l) > 0);
  const split = (logs, test) => [logs.filter(test).map((l) => l.date), logs.filter((l) => !test(l)).map((l) => l.date)];
  const [well, badly] = split(slept, (l) => sleepOf(l) >= 7);
  const pctText = (x, y) => `${Math.abs(Math.round(((x - y) / y) * 100))}% ${x < y ? "less" : "more"}`;
  compare("sleep-spend", well, badly, spendOn, (x, y) => `You spend ${pctText(x, y)} on days after 7+ hours of sleep.`, 0.15);
  compare("sleep-mood", well, badly, moodOf, (x, y) => `Your mood is ${x > y ? "better" : "lower"} on days after 7+ hours of sleep.`, 0.1);
  const [active, still] = split(pastLogs.filter((l) => l.steps > 0), (l) => l.steps >= 8000);
  compare("steps-mood", active, still, moodOf, (x, y) => `Your mood is ${x > y ? "better" : "lower"} on 8,000+ step days.`, 0.1);
  const sugar = Object.entries(sugarDays).filter(([d]) => d < todayIso);
  compare("sugar-mood", sugar.filter(([, v]) => v === true).map(([d]) => d), sugar.filter(([, v]) => v !== true).map(([d]) => d), moodOf, (x, y) => `Your mood is ${x > y ? "better" : "lower"} on sugar-free days.`, 0.1);
  for (const h of habits.filter((x) => !x.archived)) {
    const done = new Set(logDates(h, habitLogs));
    const start = [...done].sort()[0];
    if (!start) continue;
    const all = [];
    for (let d = start; d < todayIso; d = addDays(d, 1)) all.push(d);
    const yes = all.filter((d) => done.has(d)), no = all.filter((d) => !done.has(d));
    compare(`habit-mood-${h.id}`, yes, no, moodOf, (x, y) => `Your mood is ${x > y ? "better" : "lower"} on days you do “${h.name}”.`, 0.1);
    compare(`habit-spend-${h.id}`, yes, no, spendOn, (x, y) => `You spend ${pctText(x, y)} on days you do “${h.name}”.`, 0.15);
  }
  return out.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 5);
}

// ---- Skip jar ----------------------------------------------------------------------------------------
export function skipJar(skips) {
  const byGoal = {};
  for (const s of skips) if (s.goal) byGoal[s.goal] = (byGoal[s.goal] || 0) + (s.amount || 0);
  return { total: total(skips.map((s) => s.amount || 0)), unmoved: total(skips.filter((s) => !s.moved).map((s) => s.amount || 0)), count: skips.length, byGoal };
}

// ---- Morning note --------------------------------------------------------------------------------------
export function morningNote({ goal = null, habits = [], habitLogs = [], whys = [], skips = [], todayIso }) {
  const bits = [];
  if (goal) bits.push(`🎯 ${goal.title}`);
  const top = habits.filter((h) => !h.archived).map((h) => ({ h, s: streakWithFreeze(logDates(h, habitLogs), todayIso).streak })).sort((a, b) => b.s - a.s)[0];
  if (top?.s > 1) bits.push(`🔥 ${top.s} days of ${top.h.name}`);
  const weekAgo = addDays(todayIso, -7);
  const saved = total(skips.filter((s) => s.date >= weekAgo).map((s) => s.amount || 0));
  const checkins = habitLogs.filter((l) => l.date >= weekAgo && l.date < todayIso).length;
  const why = whys[0]?.reason;
  const line = saved > 0 ? `You skipped ${rupees(saved)} of spending this week.` : checkins > 0 ? `${checkins} check-in${checkins > 1 ? "s" : ""} in the last week.` : why ? `Why: ${why}` : "";
  if (line) bits.push(line);
  return bits.length ? { title: "☀️ Good morning", body: bits.join(" · ") } : null;
}
export { weekStart };
