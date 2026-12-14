// Editor add-ons: fields for the newer formats, hooks, hashtag sets, captions
// for other apps, Reels made from the cards, and scheduled auto-posting.
import { useEffect, useRef, useState } from "react";
import { apiGet, apiPost } from "../../lib/api";
import { mapLife } from "../../lib/life";
import { VERDICTS } from "../../lib/reviewCards";
import { BREAKDOWN, parseBreakdown, breakdownString, hookIdeas, CROSS, crossPost, expectFromPosts } from "../../lib/channelMore";
import { makeReel, canMakeReel, blobToBase64, REEL_MAX_BYTES } from "../../lib/reelVideo";
import { localHHMM } from "../../lib/dates";
import { todayISO } from "../../lib/format";
import { showToast } from "../../lib/toast";
import { fail, Field, Group, Chips } from "./Editor";

const num = (v) => (v === "" ? "" : Math.min(10, Math.max(0, parseFloat(v) || 0)));
const verdictOptions = Object.fromEntries(Object.entries(VERDICTS).map(([k, v]) => [k, `${v.emoji} ${v.en}`]));
const copy = (t, what = "Copied") => navigator.clipboard?.writeText(t).then(() => showToast(what, "📋"), () => showToast("Select the text and copy it", "⚠️"));

// ---- Scores ------------------------------------------------------------------------------
export function Breakdown({ r, setR, halves = true }) {
  const vals = Object.fromEntries(parseBreakdown(r.breakdown).map((b) => [b.key, b.score]));
  const setPart = (k, v) => setR((x) => ({ ...x, breakdown: breakdownString({ ...Object.fromEntries(parseBreakdown(x.breakdown).map((b) => [b.key, b.score])), [k]: v }) }));
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8 }}>
        {BREAKDOWN.map(([k, en]) => <Field key={k} label={`${en} /10`}><input aria-label={`${en} score`} type="number" step="0.5" min="0" max="10" value={vals[k] ?? ""} onChange={(e) => setPart(k, num(e.target.value))} /></Field>)}
      </div>
      {halves && (
        <div style={{ display: "flex", gap: 8 }}>
          <Field label="First half /10"><input aria-label="First half" type="number" step="0.5" value={r.half1 ?? ""} onChange={(e) => setR((x) => ({ ...x, half1: num(e.target.value) }))} /></Field>
          <Field label="Second half /10"><input aria-label="Second half" type="number" step="0.5" value={r.half2 ?? ""} onChange={(e) => setR((x) => ({ ...x, half2: num(e.target.value) }))} /></Field>
        </div>
      )}
    </div>
  );
}

// Review extras: score breakdown, halves and a spoiler slide.
export function ReviewExtras({ r, setR }) {
  const [open, setOpen] = useState(!!(r.breakdown || r.half1 || r.spoiler));
  if (!open) return <button type="button" className="chip" style={{ justifySelf: "start" }} onClick={() => setOpen(true)}>+ Score breakdown, halves, spoiler slide</button>;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div className="field-label">Score breakdown (carousel adds a slide)</div>
      <Breakdown r={r} setR={setR} />
      <Field label="Spoiler (carousel: last slides, behind a warning)"><textarea aria-label="Spoiler" rows={2} value={r.spoiler || ""} onChange={(e) => setR((x) => ({ ...x, spoiler: e.target.value }))} maxLength={400} placeholder="Leave empty for no spoiler slide" /></Field>
    </div>
  );
}

// ---- Fields for the newer formats ---------------------------------------------------------
export function MoreFormatFields({ fmt, r, setR, pickMovie, posts }) {
  const set = (k) => (v) => setR((x) => ({ ...x, [k]: v }));
  const [shows, setShows] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (fmt === "series") apiGet("tv-shows").then((d) => setShows(d.shows || [])).catch(() => {}); }, [fmt]);
  const film = (label = "Film") => <Field label={label}><input list="studio-movies" aria-label={label} value={r.title || ""} onChange={(e) => pickMovie(e.target.value)} maxLength={120} /></Field>;
  const heading = (ph) => <Field label="Heading"><input aria-label="Heading" value={r.heading || ""} onChange={(e) => set("heading")(e.target.value)} placeholder={ph || "Leave empty for the default"} maxLength={80} /></Field>;
  const items = (label, rows = 6) => <Field label={label}><textarea aria-label="Items" rows={rows} value={r.items || ""} onChange={(e) => set("items")(e.target.value)} maxLength={1500} /></Field>;
  const oneLine = (label = "One line") => <Field label={label}><input aria-label={label} value={r.oneLine || ""} onChange={(e) => set("oneLine")(e.target.value)} maxLength={140} /></Field>;
  async function fetchItems(type, params, empty) {
    setBusy(true);
    try {
      const d = await apiGet(type, params);
      if (!d.items) return showToast(empty, "🤷");
      setR((x) => ({ ...x, items: d.items, ...(d.person ? { person: d.person } : {}) }));
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  switch (fmt) {
    case "breakdown": return (<>
      {film()}
      <Field label="Overall /10"><input aria-label="Overall score" type="number" step="0.5" value={r.score ?? ""} onChange={(e) => set("score")(num(e.target.value))} style={{ width: 100 }} /></Field>
      <Breakdown r={r} setR={setR} />
      {oneLine()}
    </>);
    case "interval": return (<>
      {film()}
      <Field label="First half /10"><input aria-label="First half" type="number" step="0.5" value={r.half1 ?? ""} onChange={(e) => set("half1")(num(e.target.value))} style={{ width: 100 }} /></Field>
      {oneLine("Interval thoughts")}
      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>Post this as a Story at the interval. After the film, tap below to start the full review with the first-half score filled in.</div>
    </>);
    case "pairs": return (<>
      {heading()}
      {items("One per line: Film you liked | Film to watch | why (optional)")}
      <button type="button" className="chip" style={{ justifySelf: "start" }} disabled={busy} onClick={() => fetchItems("pair-ideas", {}, "Rate a few films 4★ or more first")}>{busy ? "Finding…" : "Suggest from films I loved"}</button>
    </>);
    case "person": return (<>
      <Field label="Director or actor"><input aria-label="Director or actor" value={r.person || ""} onChange={(e) => set("person")(e.target.value)} placeholder="e.g. S. S. Rajamouli" maxLength={80} /></Field>
      {heading()}
      {items("One per line, best first: Title | note | score")}
      <button type="button" className="chip" style={{ justifySelf: "start" }} disabled={busy || !r.person?.trim()} onClick={() => fetchItems("person-ranking", { name: r.person.trim() }, "None of their films are in your diary")}>{busy ? "Looking…" : "Fill from my diary"}</button>
    </>);
    case "expect": return (<>
      {heading()}
      {items("One per line: Title | expected /10 | got /10")}
      <button type="button" className="chip" style={{ justifySelf: "start" }} onClick={() => { const t = expectFromPosts(posts); if (!t) showToast("Make a few Prediction posts with both scores first", "🤷"); else set("items")(t); }}>Fill from my predictions</button>
    </>);
    case "series": return (<>
      <datalist id="studio-shows">{shows.map((s) => <option key={s.id} value={s.title} />)}</datalist>
      <Field label="Series"><input list="studio-shows" aria-label="Series" value={r.title || ""} onChange={(e) => { const t = e.target.value; const s = shows.find((x) => x.title === t); setR((x) => ({ ...x, title: t, ...(s ? { season: x.season || `Season ${s.season}`, where: x.where || s.platform || "", score: x.score || (s.rating ? (s.rating <= 5 ? s.rating * 2 : s.rating) : "") } : {}) })); }} maxLength={120} /></Field>
      <div style={{ display: "flex", gap: 8 }}>
        <Field label="Season"><input aria-label="Season" value={r.season || ""} onChange={(e) => set("season")(e.target.value)} placeholder="Season 2" maxLength={30} /></Field>
        <Field label="Score /10"><input aria-label="Series score" type="number" step="0.5" value={r.score ?? ""} onChange={(e) => set("score")(num(e.target.value))} /></Field>
      </div>
      <Chips label="Verdict" options={verdictOptions} value={r.verdict} onChange={set("verdict")} />
      <Field label="Best episode"><input aria-label="Best episode" value={r.bestEp || ""} onChange={(e) => set("bestEp")(e.target.value)} placeholder="Ep 5 – The Heist" maxLength={120} /></Field>
      <Field label="Where to watch"><input aria-label="Where to watch" value={r.where || ""} onChange={(e) => set("where")(e.target.value)} maxLength={80} /></Field>
      {oneLine()}
    </>);
    case "countdown": return (<>
      {film()}
      <Field label="Release date"><input type="date" aria-label="Release date" value={r.releaseOn || ""} onChange={(e) => set("releaseOn")(e.target.value)} /></Field>
      <div style={{ fontSize: 12.5, color: "var(--muted)" }}>The number of days is worked out when the card is made. Make a fresh one each day you post it.</div>
    </>);
    default: return null;
  }
}

// ---- Poster picker: TMDB's posters and stills for the film, or your own image --------------
export function PosterPicker({ title, tmdbId, tv, value, onPick, onUpload, ownSrc }) {
  const [opts, setOpts] = useState(null);
  const [kind, setKind] = useState("posters");
  useEffect(() => {
    if (!title?.trim() && !tmdbId) { setOpts({ posters: [], backdrops: [] }); return; }
    let live = true;
    setOpts(null);
    const t = setTimeout(() => apiGet("poster-options", { id: tmdbId ? String(tmdbId) : "", title: title || "", tv: tv ? "1" : "" })
      .then((d) => live && setOpts(d), () => live && setOpts({ posters: [], backdrops: [], error: true })), 500);
    return () => { live = false; clearTimeout(t); };
  }, [title, tmdbId, tv]);
  const list = opts?.[kind] || [];
  const tile = (selected) => ({ flexShrink: 0, padding: 0, border: selected ? "3px solid var(--accent-solid)" : "3px solid transparent", borderRadius: 10, background: "none", cursor: "pointer", overflow: "hidden" });
  return (
    <div style={{ display: "grid", gap: 8 }} aria-label="Choose a poster">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span className="field-label">Choose the image</span>
        <Chips label="Poster kind" options={{ posters: `Posters${opts ? ` (${opts.posters.length})` : ""}`, backdrops: `Stills${opts ? ` (${opts.backdrops.length})` : ""}` }} value={kind} onChange={setKind} />
      </div>
      <div className="h-scroll" data-no-tab-swipe="1" style={{ gap: 8, paddingBottom: 4 }}>
        <label style={{ ...tile(value === "own"), width: kind === "posters" ? 84 : 150, height: 126, display: "grid", placeItems: "center", background: "var(--surface-2)", fontSize: 12, textAlign: "center", color: "var(--text-2)" }}>
          {ownSrc ? <img src={ownSrc} alt="Your image" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span>⬆️<br />Upload<br />my own</span>}
          <input type="file" accept="image/*" aria-label="Upload my own poster" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onUpload(f); }} />
        </label>
        {list.map((p) => (
          <button key={p.url} type="button" aria-label={`Use this ${kind === "posters" ? "poster" : "still"}${p.lang ? ` (${p.lang})` : ""}`} aria-pressed={value === p.url} style={tile(value === p.url)} onClick={() => onPick(p.url)}>
            <img src={p.thumb} alt="" loading="lazy" style={{ display: "block", height: 120, width: kind === "posters" ? 80 : 213, objectFit: "cover" }} />
          </button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>
        {!opts ? "Looking for posters…" : opts.error ? "Couldn't load posters right now." : !opts.posters.length && !opts.backdrops.length ? `No posters found for "${title || ""}" on TMDB. Check the spelling (pick it from your diary list), or upload your own.` : "Tap one to use it. Telugu posters are shown first when TMDB has them."}
      </div>
    </div>
  );
}

// ---- Hook (caption's first line) ------------------------------------------------------------
export function HookField({ r, setR, lang }) {
  const ideas = r.title ? hookIdeas(r, lang === "te" ? "te" : "en") : [];
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <Field label="Opening line (hook)"><input aria-label="Hook" value={r.hook || ""} onChange={(e) => setR((x) => ({ ...x, hook: e.target.value }))} placeholder="Leave empty for the usual first line" maxLength={150} /></Field>
      {ideas.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{ideas.map((h) => <button key={h} type="button" className={`chip${r.hook === h ? " active" : ""}`} style={{ fontSize: 12 }} onClick={() => setR((x) => ({ ...x, hook: h }))}>{h}</button>)}</div>}
      <div style={{ fontSize: 11.5, color: "var(--muted)" }}>Stats → What works compares hook types (question, number, score first…).</div>
    </div>
  );
}

// ---- Hashtag sets -------------------------------------------------------------------------------
export function TagSetPicker({ sets, value, onChange }) {
  if (!sets.length) return <div style={{ fontSize: 12, color: "var(--muted)" }}>Save hashtag sets under Brand to swap them in here.</div>;
  return <Group label="Hashtags"><Chips label="Hashtag set" options={{ "": "Default", ...Object.fromEntries(sets.map((s) => [s.name, `#${s.name}`])) }} value={value || ""} onChange={onChange} /></Group>;
}

// ---- Other apps ---------------------------------------------------------------------------------
export function CrossPost({ text, handle, link }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Copy for:</span>
      {Object.entries(CROSS).map(([k, l]) => <button key={k} type="button" className="chip" onClick={() => copy(crossPost(text, k, { handle, link }), `Copied for ${l}`)}>{l}</button>)}
    </div>
  );
}

// ---- Uploads to the app for Instagram to fetch ----------------------------------------------------
export async function uploadCanvases(canvases, keep = false) {
  const tokens = [];
  for (const c of canvases.slice(0, 10)) tokens.push((await apiPost({ type: "ig-image", data: c.toDataURL("image/jpeg", 0.9), keep })).token);
  return tokens;
}
export async function uploadVideo(blob, keep = false) {
  const b64 = await blobToBase64(blob);
  const size = 2_800_000; // a multiple of 4, so the pieces join back exactly
  const { token } = await apiPost({ type: "ig-image", mime: "video/mp4", data: b64.slice(0, size), keep });
  for (let i = size; i < b64.length; i += size) await apiPost({ type: "ig-image-append", token, data: b64.slice(i, i + size) });
  return token;
}
const postable = (reel) => reel && reel.mime === "video/mp4" && reel.blob.size <= REEL_MAX_BYTES;

// ---- Reel ------------------------------------------------------------------------------------------
export function ReelMaker({ canvases, brand, ig, posted, onReel, reel, onPosted, caption }) {
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState("");
  const [url, setUrl] = useState(null);
  const [per, setPer] = useState(2.5);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  if (!canMakeReel()) return <div style={{ fontSize: 12.5, color: "var(--muted)" }}>This browser can&apos;t make videos. Try Chrome or Safari on your phone.</div>;
  async function make() {
    setBusy("make"); setProgress(0);
    try {
      const out = await makeReel(canvases.current, { per, bg: brand.bg, onProgress: setProgress });
      setUrl(URL.createObjectURL(out.blob));
      onReel(out);
    } catch (e) { fail(e); } finally { setBusy(""); setProgress(null); }
  }
  async function share() {
    const ext = reel.mime === "video/mp4" ? "mp4" : "webm";
    const file = new File([reel.blob], `reel.${ext}`, { type: reel.mime });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: caption }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = url; a.download = file.name; a.click();
    copy(caption, "Video saved · caption copied");
  }
  async function postNow() {
    if (!window.confirm(`Post this Reel to @${ig.username} now?`)) return;
    setBusy("post");
    try {
      const token = await uploadVideo(reel.blob);
      let r = await apiPost({ type: "ig-publish", kind: "reel", tokens: [token], caption });
      for (let i = 0; r.pending && i < 45; i++) { await new Promise((ok) => setTimeout(ok, 4000)); r = await apiPost({ type: "ig-publish-check", container: r.pending, tokens: [token] }); }
      if (r.pending) throw new Error("Instagram is still processing the video. Check your profile in a few minutes.");
      await onPosted(r);
      showToast("Reel posted", "🎉");
    } catch (e) { fail(e); } finally { setBusy(""); }
  }
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Chips label="Seconds per slide" options={{ 2: "Fast", 2.5: "Normal", 3.5: "Slow" }} value={String(per)} onChange={(v) => setPer(Number(v))} />
        <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={make}>{busy === "make" ? `Making… ${Math.round((progress || 0) * 100)}%` : reel ? "Make it again" : "🎞️ Make a Reel"}</button>
      </div>
      {url && <video src={url} controls playsInline style={{ width: 180, borderRadius: 10 }} aria-label="Reel preview" />}
      {reel && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={share}>Share video</button>
          {ig?.connected && !posted && postable(reel) && <button type="button" className="btn btn-primary" disabled={!!busy} onClick={postNow}>{busy === "post" ? "Posting… (videos take a minute)" : "Post as Reel now"}</button>}
        </div>
      )}
      {reel && reel.mime !== "video/mp4" && <div style={{ fontSize: 12, color: "var(--warn)" }}>This browser made a WebM video. Instagram wants MP4, so share it to an editor app first, or use a newer Chrome.</div>}
      {reel && reel.mime === "video/mp4" && reel.blob.size > REEL_MAX_BYTES && <div style={{ fontSize: 12, color: "var(--muted)" }}>Too big for the app to post ({(reel.blob.size / 1e6).toFixed(1)} MB). Share it instead, or use fewer slides.</div>}
      <div style={{ fontSize: 11.5, color: "var(--muted)" }}>No music is added; pick a sound in Instagram (Reels with audio reach more people).</div>
    </div>
  );
}

// ---- Scheduled auto-posting ---------------------------------------------------------------------
export function Schedule({ r, setR, save, canvases, reel, caption, ig, life }) {
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState(r.igKind === "reel" ? "reel" : "");
  const auto = useRef(r.size === "story" ? "story" : canvases.current.length > 1 ? "carousel" : "feed");
  auto.current = r.size === "story" ? "story" : canvases.current.length > 1 ? "carousel" : "feed";
  if (!ig?.connected || r.posted) return null;
  async function schedule() {
    if (!r.planOn) return showToast("Pick the day first", "📅");
    if (r.planOn < todayISO() || (r.planOn === todayISO() && r.planTime && r.planTime < localHHMM())) return showToast("Pick a time in the future", "📅");
    setBusy(true);
    try {
      const item = await save();
      const k = kind === "reel" ? "reel" : auto.current;
      const tokens = k === "reel" ? [await uploadVideo(reel.blob, true)] : await uploadCanvases(canvases.current, true);
      const d = await apiPost({ type: "ig-schedule", id: item?.id || r.id, tokens, kind: k, caption, planOn: r.planOn, planTime: r.planTime || "" });
      const m = mapLife(d.item);
      setR((x) => ({ ...x, autoPost: true, igKind: m.igKind, igTokens: m.igTokens, captionText: m.captionText, autoError: "" }));
      await life.reload();
      showToast(`Will post ${r.planOn}${r.planTime ? ` at ${r.planTime}` : " at 18:00"}`, "⏰");
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function cancel() {
    setBusy(true);
    try { await apiPost({ type: "ig-unschedule", id: r.id }); setR((x) => ({ ...x, autoPost: false, igTokens: "", igContainer: "" })); await life.reload(); showToast("Auto-post cancelled", "🛑"); } catch (e) { fail(e); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: "grid", gap: 8, borderTop: "1px solid var(--line)", paddingTop: 8 }}>
      <Field label="Post at (India time)"><input type="time" aria-label="Post at" value={r.planTime || ""} onChange={(e) => setR((x) => ({ ...x, planTime: e.target.value }))} style={{ width: 130 }} /></Field>
      {postable(reel) && <Chips label="Post as" options={{ "": "Images", reel: "Reel" }} value={kind} onChange={setKind} />}
      {r.autoPost ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontSize: 13.5, color: "var(--success)" }}>⏰ Will post {r.planOn}{r.planTime ? ` at ${r.planTime}` : " at 18:00"} as a {r.igKind || "post"}.</span>
          <button type="button" className="chip" disabled={busy} onClick={schedule}>Update with these cards</button>
          <button type="button" className="chip" disabled={busy} onClick={cancel}>Cancel</button>
        </div>
      ) : <button type="button" className="btn btn-secondary" disabled={busy || !r.planOn} onClick={schedule}>{busy ? "Saving…" : "⏰ Auto-post at this time"}</button>}
      {r.autoError && <div style={{ fontSize: 12.5, color: "var(--danger)" }}>Last try failed: {r.autoError}</div>}
      <div style={{ fontSize: 11.5, color: "var(--muted)" }}>Posts go out on the first scheduler run after the time (set up /api/cron-ig on cron-job.org; see README). The cards are saved as they look now: edit, then tap Update.</div>
    </div>
  );
}
