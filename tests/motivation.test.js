import { describe, it, expect, vi, beforeAll } from "vitest";
import { createFakeNeon } from "./helpers/pgliteNeon";
import {
  dailyScore, streakWithFreeze, needsComeback, comebackProgress, atRisk, coins, garden, treatLock, goalDate, goalRate,
  thenVsNow, records, whatHelps, skipJar, morningNote,
} from "../lib/motivation";
import { addDays } from "../lib/ledger";

const fake = createFakeNeon();
vi.mock("@neondatabase/serverless", () => ({ neon: () => fake }));
const pushes = [];
vi.mock("../lib/push", () => ({ sendToUser: async (uid, p) => { pushes.push({ uid, ...p }); return { sent: 1 }; } }));

const today = "2026-11-24"; // a Tuesday
const run = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));
const logs = (id, dates) => dates.map((date) => ({ refId: id, date }));

describe("daily score", () => {
  it("counts only what's tracked", () => {
    expect(dailyScore({ date: today })).toBe(null);
    expect(dailyScore({ date: today, items: [{ date: today, amount: 100 }], perDay: 200 }).score).toBe(100);
    const r = dailyScore({ date: today, items: [{ date: today, amount: 300 }], perDay: 200, tasks: [{ date: today, done: true }, { date: today }] });
    expect(r.score).toBe(50); // (30×0.5 + 20×0.5) / 50
  });
  it("ignores transfers and upcoming bills", () => {
    expect(dailyScore({ date: today, perDay: 100, items: [{ date: today, amount: 900, isTransfer: true }, { date: today, amount: 900, isRecurringPending: true }] }).score).toBe(100);
  });
});

describe("streaks", () => {
  it("a freeze earned in 7 days covers one miss, not two", () => {
    const week = run("2026-11-01", 7);
    expect(streakWithFreeze(week, "2026-11-07")).toMatchObject({ streak: 7, freezes: 1 });
    expect(streakWithFreeze([...week, "2026-11-09"], "2026-11-09")).toMatchObject({ streak: 8, freezes: 0, frozen: ["2026-11-08"] });
    expect(streakWithFreeze([...week, "2026-11-10"], "2026-11-10")).toMatchObject({ streak: 1, best: 7 });
  });
  it("today is still open, and at most two freezes are kept", () => {
    const month = run("2026-10-01", 28);
    expect(streakWithFreeze(month, "2026-10-29")).toMatchObject({ streak: 28, freezes: 2, frozen: [] });
    expect(streakWithFreeze([], today).streak).toBe(0);
  });
  it("comeback after two missed days of something that was going", () => {
    const h = { id: 1 };
    expect(needsComeback(h, logs(1, run("2026-11-18", 4)), today)).toEqual({ best: 4, away: 2 });
    expect(needsComeback(h, logs(1, run("2026-11-19", 4)), today)).toBe(null); // only yesterday missed
    expect(needsComeback(h, logs(1, ["2026-11-01"]), today)).toBe(null);
    const p = { refId: 1, date: "2026-11-22" };
    expect(comebackProgress(p, logs(1, run("2026-11-22", 3)), today)).toMatchObject({ done: 3, complete: true });
    expect(comebackProgress(p, logs(1, ["2026-11-22"]), "2026-11-25")).toMatchObject({ failed: true });
  });
  it("never miss twice: missed yesterday, open today, done lately", () => {
    const h = [{ id: 1, name: "A" }, { id: 2, name: "B" }, { id: 3, name: "C", perWeek: 3 }];
    const l = [...logs(1, ["2026-11-22"]), ...logs(2, ["2026-11-22", "2026-11-23"]), ...logs(3, ["2026-11-22"])];
    expect(atRisk(h, l, today).map((x) => x.name)).toEqual(["A"]);
  });
});

describe("rewards", () => {
  it("coins: earned from logs, minus what was spent", () => {
    const c = coins({ habitLogs: logs(1, [today, today, "2026-11-23"]), tasks: [{ date: today, done: true }, { date: "2026-11-23", done: true }, { date: "2026-11-23" }], sugarDays: { [today]: true, "2026-11-23": false }, skips: [{}], focus: [{ minutes: 25 }, { minutes: 1 }], promises: [{ status: "kept" }, { status: "broken" }], redeems: [{ cost: 7 }], todayIso: today });
    expect(c).toMatchObject({ earned: 2 * 2 + 5 + 3 + 3 + 2 + 10, spent: 7, balance: 20 });
  });
  it("garden grows, makes trees, and rests", () => {
    expect(garden([], today)).toMatchObject({ emoji: "🌰", total: 0, resting: false });
    expect(garden(run("2026-10-01", 34), today)).toMatchObject({ trees: 1, emoji: "🌿", resting: true });
    expect(garden([today, today], today)).toMatchObject({ total: 1, emoji: "🌱", toNext: 3, resting: false });
  });
  it("treat lock counts from the day it was added; a deleted habit unlocks", () => {
    const w = { date: "2026-11-20", unlockHabit: "walk", unlockDays: 3 };
    expect(treatLock(w, [{ id: 1, name: "Walk" }], logs(1, ["2026-11-01", "2026-11-20", "2026-11-21"]))).toMatchObject({ done: 2, left: 1, open: false });
    expect(treatLock(w, [], [])).toBe(null);
  });
  it("skip jar", () => {
    expect(skipJar([{ amount: 100, goal: "Trip" }, { amount: 50, goal: "Trip", moved: true }])).toEqual({ total: 150, unmoved: 100, count: 2, byGoal: { Trip: 150 } });
  });
});

describe("goal dates", () => {
  it("pace, faster pace, wrong direction", () => {
    const r = goalDate({ current: 1000, target: 2000, rate: 50, todayIso: today, extra: 50 });
    expect(r).toEqual({ at: { days: 20, date: "2026-12-14" }, faster: { days: 10, date: "2026-12-04" } });
    expect(goalDate({ current: 80, target: 72, rate: 0.1, todayIso: today }).at).toBe(null);
    expect(goalDate({ current: 80, target: 72, rate: -0.1, todayIso: today }).at.days).toBe(80);
  });
  it("rate by goal type", () => {
    expect(goalRate({ type: "savings" }, { todayIso: today, balanceOn: (g, d) => (d === today ? 7000 : 1000) })).toBe(100);
    expect(goalRate({ type: "savings" }, { todayIso: today, balanceOn: null })).toBe(0);
    expect(goalRate({ type: "weight" }, { todayIso: today, weights: [{ date: "2026-11-01", weight: 80 }, { date: "2026-11-21", weight: 78 }] })).toBe(-0.1);
    expect(goalRate({ type: "custom", current: 12, began: 2, createdAt: "2026-11-14T00:00:00Z" }, { todayIso: today })).toBe(1);
  });
});

describe("progress", () => {
  it("then vs now compares the same days of the month", () => {
    const items = [{ date: "2026-11-10", amount: 100 }, { date: "2026-08-10", amount: 300 }, { date: "2026-08-29", amount: 999 }];
    expect(thenVsNow({ items, todayIso: today })).toEqual([{ key: "spend", label: "Spent", better: -1, now: 100, m3: 300, m12: null }]);
  });
  it("records: only whole weeks after the first", () => {
    const items = [{ date: "2026-11-04", amount: 5 }, { date: "2026-11-10", amount: 500 }, { date: "2026-11-17", amount: 300 }, { date: "2026-11-23", amount: 1 }];
    const r = records({ items, habits: [{ id: 1, name: "Walk" }], habitLogs: logs(1, run("2026-11-01", 3)), dayLogs: [{ date: "2026-11-02", steps: 9000 }], todayIso: today });
    expect(r.find((x) => x.label === "Lowest-spend week")).toMatchObject({ value: "₹300", when: "2026-11-16" });
    expect(r.map((x) => x.value)).toContain("3 days");
    expect(r.map((x) => x.value)).toContain("9,000");
  });
  it("what helps: needs 7 days of each and a clear gap", () => {
    const days = run("2026-11-01", 16);
    const dayLogs = days.map((date, i) => ({ date, sleepHours: i % 2 ? 8 : 5, mood: i % 2 ? 5 : 2 }));
    const items = days.map((date, i) => ({ date, amount: i % 2 ? 100 : 200 }));
    const r = whatHelps({ items, dayLogs, todayIso: today });
    expect(r.map((x) => x.text)).toContain("You spend 50% less on days after 7+ hours of sleep.");
    expect(r.map((x) => x.key)).toContain("sleep-mood");
    expect(whatHelps({ items: items.slice(0, 8), dayLogs: dayLogs.slice(0, 8), todayIso: today })).toEqual([]);
  });
  it("morning note", () => {
    expect(morningNote({ todayIso: today })).toBe(null);
    expect(morningNote({ goal: { title: "Trip" }, habits: [{ id: 1, name: "Walk" }], habitLogs: logs(1, run("2026-11-21", 3)), todayIso: today }).body).toBe("🎯 Trip · 🔥 3 days of Walk · 3 check-ins in the last week.");
  });
});

describe("API: people", () => {
  let handler, db, cron;
  function browser() {
    const jar = {};
    async function call(method, { query = {}, body } = {}) {
      const out = {};
      const res = {
        setHeader(k, v) { if (k === "Set-Cookie") { const [n, ...r] = v.split(";")[0].split("="); jar[n] = r.join("="); } },
        status(c) { out.status = c; return this; }, json(b) { out.body = JSON.parse(JSON.stringify(b)); return this; },
      };
      await handler({ method, query, body, headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") } }, res);
      return out;
    }
    return { get: (type, q = {}) => call("GET", { query: { type, ...q } }), post: (body) => call("POST", { body }), del: (type, id) => call("DELETE", { query: { type, id: String(id) } }) };
  }
  let me, ravi, priya, habit, secret;
  const real = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  beforeAll(async () => {
    db = await import("../lib/db");
    ({ default: handler } = await import("../pages/api/data"));
    cron = await import("../pages/api/cron-daily-notifications");
    [me, ravi, priya] = [browser(), browser(), browser()];
    await me.post({ type: "set-pin", pin: "1234" });
    for (const [b, name, pin] of [[ravi, "Ravi", "1111"], [priya, "Priya", "2222"]]) {
      const code = (await me.post({ type: "invite" })).body.invite.code;
      await b.post({ type: "join", code, name, pin });
    }
    habit = (await me.post({ type: "life", kind: "habit", data: { name: "Walk", tiny: "2 min" } })).body.item;
    secret = (await me.post({ type: "life", kind: "habit", data: { name: "Private" } })).body.item;
  });

  it("a buddy sees nothing until accepting, then only the shared habit", async () => {
    expect((await me.post({ type: "buddy", name: "Nobody", habits: [habit.id] })).status).toBe(400);
    expect((await me.post({ type: "buddy", name: "Ravi", habits: [99999] })).status).toBe(400);
    const r = await me.post({ type: "buddy", name: "Ravi", habits: [habit.id] });
    expect(r.status).toBe(201);
    let w = (await ravi.get("buddies")).body.watching[0];
    expect(w).toMatchObject({ accepted: false, rows: [] });
    expect((await priya.post({ type: "buddy-accept", id: w.id })).status).toBe(404);
    expect((await ravi.post({ type: "buddy-accept", id: w.id })).status).toBe(200);
    w = (await ravi.get("buddies")).body.watching[0];
    expect(w.rows.map((x) => JSON.parse(x.data).name)).toEqual(["Walk"]);
    expect(JSON.stringify(w)).not.toContain("Private");
    expect((await priya.get("buddies")).body.watching).toEqual([]);
    expect(secret.id).toBeTruthy();
  });
  it("the buddy is told once, on the second miss", async () => {
    await me.post({ type: "habit-toggle", habitId: habit.id, date: addDays(real, -3), on: true });
    const uid = (await db.listUsers())[0].id;
    pushes.length = 0;
    await cron.motivationNotes(uid, real, async () => {});
    await cron.motivationNotes(uid, real, async () => {});
    expect(pushes.filter((p) => p.title.includes("could use a nudge")).length).toBe(1);
    const id = (await ravi.get("buddies")).body.watching[0].id;
    await priya.del("buddy", id);
    expect((await ravi.get("buddies")).body.watching.length).toBe(1);
    await ravi.del("buddy", id);
    expect((await me.get("buddies")).body.mine).toEqual([]);
  });
  it("team challenge: join first, outsiders can't log, totals add up", async () => {
    expect((await me.post({ type: "team", title: "Walk", target: 100, days: 10, members: [] })).status).toBe(400);
    const id = (await me.post({ type: "team", title: "Walk", unit: "km", target: 100, days: 10, members: ["ravi"] })).body.id;
    expect((await ravi.post({ type: "team-log", id, amount: 5 })).status).toBe(400);
    await ravi.post({ type: "team-join", id });
    expect((await ravi.post({ type: "team-log", id, amount: 5 })).status).toBe(201);
    expect((await me.post({ type: "team-log", id, amount: 7.5 })).status).toBe(201);
    expect((await me.post({ type: "team-log", id, amount: -1 })).status).toBe(400);
    expect((await priya.post({ type: "team-log", id, amount: 5 })).status).toBe(400);
    expect((await priya.post({ type: "team-join", id })).status).toBe(404);
    const t = (await me.get("teams")).body.teams[0];
    expect(t.members.map((m) => m.done)).toEqual([7.5, 5]);
    await me.post({ type: "team-undo", id });
    expect((await ravi.get("teams")).body.teams[0].members.reduce((s, m) => s + m.done, 0)).toBe(5);
    await ravi.del("team", id);
    expect((await me.get("teams")).body.teams[0].members.length).toBe(1);
    await me.del("team", id);
    expect((await me.get("teams")).body.teams).toEqual([]);
  });
  it("letters are closed until their day; nudges start off", async () => {
    await me.post({ type: "life", kind: "letter", date: addDays(real, 5), data: { title: "T", text: "hidden words" } });
    await me.post({ type: "life", kind: "letter", date: real, data: { title: "Now", text: "open words" } });
    const r = JSON.stringify((await me.get("life", { kinds: "letter" })).body);
    expect(r).not.toContain("hidden words");
    expect(r).toContain("open words");
    const sent = [];
    await cron.motivationNotes((await db.listUsers())[0].id, real, async (p) => sent.push(p.title));
    expect(sent).toEqual(["💌 A letter from past you"]);
    expect((await me.get("nudge-prefs")).body).toEqual({ morning: false, missTwice: false });
    await me.post({ type: "nudge-prefs", morning: true });
    expect((await me.get("nudge-prefs")).body).toEqual({ morning: true, missTwice: false });
  });
});
