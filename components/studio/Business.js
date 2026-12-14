// Studio → Business: channel income and costs by financial year, brand deals
// and the rate card.
import { useState } from "react";
import { Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { MONEY_KINDS, DEAL_STATUS, channelMoney, dealsSummary } from "../../lib/channel";
import { financialYear } from "../../lib/money";
import { COLLAB_STATUS } from "../../lib/channelMore";
import { fmt, todayISO } from "../../lib/format";
import { card, fail, H, Field, Chips } from "./Editor";
import { showToast } from "../../lib/toast";

const row = { display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderTop: "1px solid var(--line)", fontSize: 13.5 };
const INCOME = ["sponsorship", "promotion", "free_ticket", "affiliate", "other"], COSTS = ["ticket", "gear", "software", "other"];

function Money({ life }) {
  const today = todayISO();
  const [off, setOff] = useState(0);
  const [f, setF] = useState(null);
  const fy = financialYear(today, off);
  const all = life.of("chan_money");
  const m = channelMoney(all, fy);
  const list = all.filter((e) => e.date >= fy.start && e.date <= fy.end).sort((a, b) => b.date.localeCompare(a.date));
  async function save(e) {
    e.preventDefault();
    try { await life.save({ kind: "chan_money", date: f.date, data: { type: f.type, amount: f.amount, what: f.what, category: f.category } }); setF(null); } catch (err) { fail(err); }
  }
  return (
    <section className="card" style={card} aria-label="Channel money">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button type="button" className="icon-btn" aria-label="Previous year" onClick={() => setOff(off - 1)}><ChevronLeft size={18} /></button>
        <H>Channel money · {fy.label}</H>
        <button type="button" className="icon-btn" aria-label="Next year" disabled={off >= 0} onClick={() => setOff(off + 1)}><ChevronRight size={18} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, textAlign: "center" }}>
        {[["Income", m.income, "var(--success)"], ["Costs", m.costs, "var(--danger)"], ["Profit", m.profit, m.profit >= 0 ? "var(--success)" : "var(--danger)"]].map(([l, v, c]) => <div key={l}><div className="lora tabnum" style={{ fontSize: 20, fontWeight: 700, color: c }}>{fmt(v)}</div><div style={{ fontSize: 11.5, color: "var(--muted)" }}>{l}</div></div>)}
      </div>
      {f ? (
        <form onSubmit={save} style={{ display: "grid", gap: 8, marginTop: 10 }}>
          <Chips label="Money type" options={{ income: "💰 Income", cost: "🧾 Cost" }} value={f.type} onChange={(type) => setF({ ...f, type, category: type === "income" ? "sponsorship" : "ticket" })} />
          <select aria-label="Kind" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{(f.type === "income" ? INCOME : COSTS).map((k) => <option key={k} value={k}>{MONEY_KINDS[k]}</option>)}</select>
          <div style={{ display: "flex", gap: 8 }}>
            <input aria-label="What" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} placeholder={f.type === "income" ? "e.g. Brand X post" : "e.g. Mic"} maxLength={120} />
            <input aria-label="Amount" type="number" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="₹" style={{ width: 110 }} />
          </div>
          <input aria-label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          {f.category === "free_ticket" && <div style={{ fontSize: 12, color: "var(--muted)" }}>Free tickets and screenings can count as income in kind; enter what they&apos;re worth.</div>}
          <div style={{ display: "flex", gap: 8 }}><button type="button" className="btn btn-secondary" onClick={() => setF(null)}>Cancel</button><button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!f.what.trim() || !(f.amount > 0)}>Save</button></div>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 10 }} onClick={() => setF({ type: "income", category: "sponsorship", what: "", amount: "", date: today })}>Add income or cost</button>}
      {list.map((e) => <div key={e.id} style={row}><span style={{ flex: 1 }}>{e.what}<span style={{ color: "var(--muted)" }}> · {MONEY_KINDS[e.category] || ""} · {e.date}</span></span><b style={{ color: e.type === "income" ? "var(--success)" : "inherit" }}>{e.type === "income" ? "+" : "−"}{fmt(e.amount)}</b><button type="button" className="icon-btn danger" aria-label={`Remove ${e.what}`} onClick={() => life.remove(e.id, "Remove this entry?")}><Trash2 size={15} /></button></div>)}
      <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 8 }}>Kept apart from your personal spending. The yearly total also shows on the Tax page. Not tax advice: channel income is usually taxable, so share this with your CA.</div>
    </section>
  );
}

function Deals({ life }) {
  const today = todayISO();
  const [f, setF] = useState(null);
  const deals = life.of("deal");
  const sum = dealsSummary(deals, today);
  async function save(e) {
    e.preventDefault();
    const data = { brand: f.brand, contact: f.contact, what: f.what, amount: f.amount, status: f.status, dueOn: f.dueOn, paidOn: f.status === "paid" ? f.paidOn || today : f.paidOn, note: f.note };
    try {
      await life.save({ kind: "deal", id: f.id, date: f.date || today, data });
      // A deal marked paid is channel income too (once).
      if (f.status === "paid" && f.wasStatus !== "paid" && f.amount > 0 && window.confirm(`Add ${fmt(f.amount)} from ${f.brand} to channel income?`)) {
        await life.save({ kind: "chan_money", date: data.paidOn, data: { type: "income", category: "sponsorship", what: `${f.brand}${f.what ? `: ${f.what}` : ""}`, amount: f.amount } });
      }
      setF(null);
    } catch (err) { fail(err); }
  }
  return (
    <section className="card" style={card} aria-label="Brand deals">
      <H sub={`${fmt(sum.owed)} waiting to be paid · ${fmt(sum.pipeline)} agreed`}>Brands &amp; PR</H>
      {sum.overdue.length > 0 && <div style={{ fontSize: 13, color: "var(--danger)", marginBottom: 6 }}>Overdue: {sum.overdue.map((d) => d.brand).join(", ")}</div>}
      {deals.map((d) => (
        <div key={d.id} style={row}>
          <span style={{ flex: 1 }}><b>{d.brand}</b>{d.what ? ` · ${d.what}` : ""}<span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{DEAL_STATUS[d.status] || "Talking"}{d.amount ? ` · ${fmt(d.amount)}` : ""}{d.dueOn ? ` · due ${d.dueOn}` : ""}{d.contact ? ` · ${d.contact}` : ""}</span></span>
          <button type="button" className="chip" onClick={() => setF({ ...d, wasStatus: d.status })}>Edit</button>
          <button type="button" className="icon-btn danger" aria-label={`Remove ${d.brand}`} onClick={() => life.remove(d.id, `Remove ${d.brand}?`)}><Trash2 size={15} /></button>
        </div>
      ))}
      {f ? (
        <form onSubmit={save} style={{ display: "grid", gap: 8, marginTop: 10 }}>
          <div style={{ display: "flex", gap: 8 }}><input aria-label="Brand" value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} placeholder="Brand / PR agency" maxLength={80} /><input aria-label="Deal amount" type="number" value={f.amount ?? ""} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="₹" style={{ width: 110 }} /></div>
          <input aria-label="Contact" value={f.contact || ""} onChange={(e) => setF({ ...f, contact: e.target.value })} placeholder="Contact person, phone or email" maxLength={120} />
          <input aria-label="What was agreed" value={f.what || ""} onChange={(e) => setF({ ...f, what: e.target.value })} placeholder="What was agreed (1 post + 2 stories…)" maxLength={200} />
          <Chips label="Deal status" options={DEAL_STATUS} value={f.status} onChange={(status) => setF({ ...f, status })} />
          <Field label="Payment due"><input type="date" value={f.dueOn || ""} onChange={(e) => setF({ ...f, dueOn: e.target.value })} /></Field>
          <input aria-label="Deal note" value={f.note || ""} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Notes (usage rights, deadlines…)" maxLength={300} />
          <div style={{ display: "flex", gap: 8 }}><button type="button" className="btn btn-secondary" onClick={() => setF(null)}>Cancel</button><button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!f.brand.trim()}>Save</button></div>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ brand: "", status: "lead", amount: "" })}>Add a brand</button>}
    </section>
  );
}

// Other creators: who you'd like to work with, and joint post ideas.
function Collabs({ life }) {
  const [f, setF] = useState(null);
  const list = life.of("collab").sort((a, b) => Object.keys(COLLAB_STATUS).indexOf(a.status || "idea") - Object.keys(COLLAB_STATUS).indexOf(b.status || "idea"));
  async function save(e) {
    e.preventDefault();
    try { await life.save({ kind: "collab", id: f.id, data: { handle: f.handle.replace(/^@/, ""), name: f.name, status: f.status, idea: f.idea, planOn: f.planOn, link: f.link } }); setF(null); } catch (err) { fail(err); }
  }
  return (
    <section className="card" style={card} aria-label="Collabs">
      <H sub="Creators you've worked with or want to, and what you'd post together.">Collabs</H>
      {list.map((c) => (
        <div key={c.id} style={row}>
          <button type="button" onClick={() => setF({ handle: "", name: "", idea: "", planOn: "", link: "", status: "idea", ...c })} style={{ flex: 1, textAlign: "left", background: "none", border: "none", padding: 0, color: "inherit", cursor: "pointer", fontSize: 13.5 }}>
            <b>@{c.handle}</b>{c.name ? ` · ${c.name}` : ""} <span style={{ color: "var(--muted)" }}>· {COLLAB_STATUS[c.status || "idea"]}{c.planOn ? ` · ${c.planOn}` : ""}</span>
            {c.idea && <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>{c.idea}</div>}
          </button>
          <a className="chip" href={`https://instagram.com/${c.handle}`} target="_blank" rel="noopener noreferrer">Open</a>
          <button type="button" className="icon-btn danger" aria-label={`Remove collab ${c.handle}`} onClick={() => life.remove(c.id, "Remove this collab?")}><Trash2 size={15} /></button>
        </div>
      ))}
      {f ? (
        <form onSubmit={save} style={{ display: "grid", gap: 8, marginTop: 8 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <Field label="Handle"><input aria-label="Creator handle" value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value.replace(/\s/g, "") })} placeholder="@creator" maxLength={40} /></Field>
            <Field label="Name"><input aria-label="Creator name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></Field>
          </div>
          <Chips label="Collab status" options={COLLAB_STATUS} value={f.status} onChange={(status) => setF({ ...f, status })} />
          <Field label="Idea"><textarea aria-label="Collab idea" rows={2} value={f.idea} onChange={(e) => setF({ ...f, idea: e.target.value })} placeholder="e.g. Same film, two verdicts, posted together" maxLength={300} /></Field>
          <div style={{ display: "flex", gap: 8 }}>
            <Field label="Post on"><input type="date" aria-label="Collab date" value={f.planOn || ""} onChange={(e) => setF({ ...f, planOn: e.target.value })} /></Field>
            <Field label="Link"><input aria-label="Collab link" value={f.link || ""} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="Post link" maxLength={300} /></Field>
          </div>
          <div style={{ display: "flex", gap: 8 }}><button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!f.handle.replace(/^@/, "").trim()}>Save</button><button type="button" className="btn btn-secondary" onClick={() => setF(null)}>Cancel</button></div>
          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>Posting together? Use Instagram&apos;s Collab invite so the post shows on both profiles.</div>
        </form>
      ) : <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setF({ handle: "", name: "", idea: "", planOn: "", link: "", status: "idea" })}>Add a creator</button>}
    </section>
  );
}

export default function Business({ life, onNew, brand }) {
  const slug = brand?.slug;
  return (
    <>
      <Money life={life} />
      <Deals life={life} />
      <Collabs life={life} />
      <section className="card" style={card} aria-label="Media kit">
        <H sub="A page for brands with your followers, reach, engagement, top posts and audience, kept up to date from your stats.">Live media kit</H>
        {brand?.kitOn && slug ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="btn btn-secondary" href={`/c/${slug}/kit`} target="_blank" rel="noopener noreferrer">Open</a>
            <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/c/${slug}/kit`).then(() => showToast("Link copied", "🔗"), () => {})}>Copy link</button>
          </div>
        ) : <div style={{ fontSize: 13, color: "var(--muted)" }}>Turn it on under Brand → Public pages.</div>}
      </section>
      <section className="card" style={card} aria-label="Rate card">
        <H sub="Followers, reach and engagement from your stats; prices and contact from Brand.">Rate card</H>
        <button type="button" className="btn btn-primary" onClick={() => onNew({ format: "rate", size: "feed", style: "text" })}>Make my rate card</button>
      </section>
    </>
  );
}
