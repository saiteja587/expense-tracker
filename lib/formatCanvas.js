// Drawing for the non-review formats (lib/channel.js decides the slides).
// Called from drawSlide in lib/reviewCanvas.js with its helpers.
import { VERDICTS, scoreText, label } from "./reviewCards";
import { defaultHeading } from "./channel";
import { parseBreakdown, daysLeft, countdownText } from "./channelMore";

export const FORMAT_KINDS = new Set(["vs", "listcover", "item", "yearcover", "yearstats", "poll", "predict", "quote", "rate",
  "breakdown", "interval", "pairs", "pair", "expect", "series", "countdown", "spoilerwarn", "spoiler"]);

export function drawFormat(ctx, slide, { review: p, brand, size, W, H, pad, top, bottom, inner, font, wrap, pill, cover, style = "text", imgs = {} }) {
  const lang = brand.cardLang === "te" ? "te" : "en";
  const white = () => { ctx.fillStyle = "#fff"; };
  const muted = () => { ctx.fillStyle = "rgba(255,255,255,.75)"; };
  const accent = () => { ctx.fillStyle = brand.accent; };
  const heading = p.heading || defaultHeading(p, lang);
  const big = size === "story";
  const room = H - bottom - 80;
  let y = top;
  // Small posters ("Poster" style): text beside a poster wraps narrower.
  const small = style === "poster" && !!cover;
  const itemImg = (t) => imgs.items?.get(String(t || "").toLowerCase().trim()) || null;
  let pBottom = 0, pW = 0;
  const sidePoster = (img) => {
    if (!small || !img) return;
    const h = big ? 480 : 400, w = h / 1.5;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 30; cover(ctx, img, pad + inner - w, y, w, h); ctx.restore();
    pBottom = y + h; pW = w + 36;
  };
  const text = (s, weight, px, max, lh, maxLines = 3, x = pad) => {
    font(weight, px);
    const m = y < pBottom ? Math.min(max, inner - pW - (x - pad)) : max;
    for (const l of wrap(ctx, s, m, maxLines)) { if (y + lh > room) break; ctx.fillText(l, x, y + px); y += lh; }
  };
  if (["breakdown", "interval", "series", "countdown", "predict", "poll", "quote"].includes(slide.kind)) sidePoster(imgs.poster);
  if (slide.kind === "item") sidePoster(itemImg(slide.item.title));
  if (slide.kind === "pair") sidePoster(itemImg(slide.pair.watch));

  if (slide.kind === "vs") {
    accent(); text("VS", 800, 60, inner, 70, 1);
    const half = (title, verdict, score, img) => {
      const v = VERDICTS[verdict] || VERDICTS.theatre;
      const start = y;
      if (small && img) { const h = big ? 330 : 270, w = h / 1.5; cover(ctx, img, pad + inner - w, y, w, h); pBottom = y + h; pW = w + 36; }
      white(); text(title || "—", 800, big ? 80 : 70, inner, big ? 90 : 80, 2);
      if (score > 0) { accent(); text(scoreText(score), 800, 64, inner, 76, 1); }
      pill(ctx, pad, y + 6, `${v.emoji} ${v[lang]}`, v.color, "#fff", 30); y += 90;
      if (small && img) y = Math.max(y, pBottom + 20);
      pBottom = 0; return start;
    };
    y += 20; half(p.title, p.verdict, p.score, imgs.poster);
    ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(pad, y, inner, 3); y += 50;
    half(p.title2, p.verdict2, p.score2, imgs.poster2);
    if (p.oneLine?.trim()) { white(); y += 20; text(p.oneLine.trim(), 600, 42, inner, 56, 3); }
  } else if (slide.kind === "listcover") {
    white(); text(heading, 800, big ? 96 : 84, inner, big ? 106 : 94, 3); y += 30;
    for (const [i, it] of slide.items.entries()) {
      if (y > room - 60) break;
      accent(); font(800, 46); const n = ["list", "person"].includes(p.format) ? `${i + 1}` : "•"; ctx.fillText(n, pad, y + 46);
      // A small poster thumbnail per row in the "Poster" style.
      const thumb = small ? itemImg(it.title) : null, rowTop = y;
      if (thumb) cover(ctx, thumb, pad + 80, y + 4, 64, 96);
      white(); const x = pad + 80 + (thumb ? 84 : 0), w = inner - 80 - (thumb ? 84 : 0);
      font(700, 44); for (const l of wrap(ctx, `${it.title}${it.score != null ? `  ${scoreText(it.score)}` : ""}`, w, 1)) { ctx.fillText(l, x, y + 46); y += 56; }
      if (it.note) { muted(); font(500, 32); for (const l of wrap(ctx, it.note, w, big ? 2 : 1)) { ctx.fillText(l, x, y + 32); y += 42; } }
      if (thumb) y = Math.max(y, rowTop + 104);
      y += 18;
    }
    if (!slide.items.length) { muted(); text(lang === "te" ? "స్వైప్ చేయండి →" : "Swipe →", 600, 44, inner, 60, 1); }
  } else if (slide.kind === "item") {
    if (slide.rank) { accent(); font(800, 220); ctx.fillText(`#${slide.rank}`, pad, y + 200); y += 260; }
    white(); text(slide.item.title, 800, 88, inner, 98, 3);
    if (slide.item.score != null) { accent(); text(scoreText(slide.item.score), 800, 70, inner, 90, 1); }
    if (slide.item.note) { white(); y += 10; text(slide.item.note, 500, 48, inner, 64, 6); }
  } else if (slide.kind === "yearcover" || slide.kind === "yearstats") {
    const stats = p.stats || [];
    if (slide.kind === "yearcover") {
      white(); text(p.heading || (lang === "te" ? "నా సినిమా సంవత్సరం" : "My year in movies"), 800, 84, inner, 94, 2);
      const lead = stats[0];
      if (lead) { accent(); font(800, 260); ctx.fillText(String(lead.value), pad, y + 240); y += 280; white(); text(lead.label, 600, 48, inner, 60, 1); }
    }
    if (slide.kind === "yearstats" || slide.withStats) {
      y += 30;
      for (const s of stats.slice(slide.kind === "yearstats" ? 0 : 1)) {
        if (y > room - 80) break;
        muted(); text(s.label, 500, 34, inner, 44, 1); white(); text(String(s.value), 800, 56, inner, 72, 1); y += 8;
      }
    }
  } else if (slide.kind === "poll") {
    white(); text(p.title || "", 800, 96, inner, 106, 3); y += 20;
    accent(); text(heading, 800, 72, inner, 84, 2);
    // Room for Instagram's poll sticker.
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.setLineDash([18, 14]); ctx.lineWidth = 4;
    const bh = 300; ctx.strokeRect(pad, y + 40, inner, bh); ctx.setLineDash([]);
    muted(); font(500, 32); ctx.fillText(lang === "te" ? "ఇక్కడ పోల్ స్టిక్కర్ పెట్టండి" : "Put the poll sticker here", pad + 30, y + 40 + bh / 2 + 10);
    y += bh + 80;
  } else if (slide.kind === "predict") {
    white(); text(p.title || "", 800, 90, inner, 100, 3); y += 30;
    const rowOf = (lbl, v, color) => { muted(); text(lbl, 600, 38, inner, 50, 1); ctx.fillStyle = color; text(scoreText(v) || "—", 800, 130, inner, 150, 1); };
    rowOf(lang === "te" ? "ట్రైలర్ చూసి అనుకున్నది" : "Expected from the trailer", p.predicted, "rgba(255,255,255,.85)");
    rowOf(lang === "te" ? "సినిమా చూశాక" : "After watching", p.score, brand.accent);
    if (p.oneLine?.trim()) { white(); text(p.oneLine.trim(), 600, 44, inner, 58, 3); }
  } else if (slide.kind === "quote") {
    accent(); font(800, 220); ctx.fillText("“", pad - 10, y + 180); y += 170;
    white(); text(p.quote || "", 700, big ? 72 : 64, inner, big ? 90 : 80, big ? 7 : 5); y += 30;
    muted(); text(`— ${[p.speaker, p.title].filter(Boolean).join(", ")}`, 500, 40, inner, 52, 2);
  } else if (slide.kind === "rate") {
    white(); text(lang === "te" ? "మాతో కలిసి పని చేయండి" : "Work with me", 800, 84, inner, 96, 2);
    accent(); text(`@${(brand.handle || "").replace(/^@/, "")}`, 700, 46, inner, 60, 1);
    if (brand.niche) { muted(); text(brand.niche, 500, 36, inner, 48, 2); }
    y += 30;
    for (const [lbl, v] of [["Followers", p.rateFacts?.followers], ["Average reach", p.rateFacts?.avgReach], ["Engagement rate", p.rateFacts?.engagementRate != null ? `${p.rateFacts.engagementRate}%` : null]]) {
      if (v == null) continue;
      muted(); text(lbl, 500, 32, inner, 42, 1); white(); text(typeof v === "number" ? v.toLocaleString("en-IN") : v, 800, 60, inner, 76, 1);
    }
    y += 20;
    for (const l of String(brand.rates || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 6)) { white(); text(`• ${l}`, 500, 38, inner, 52, 2); }
    if (brand.email) { y += 20; accent(); text(brand.email, 600, 36, inner, 48, 1); }
  } else if (slide.kind === "breakdown") {
    white(); text(p.title || "", 800, big ? 88 : 78, inner, big ? 98 : 88, 2);
    if (p.score > 0) { accent(); text(`${scoreText(p.score)}`, 800, 64, inner, 80, 1); }
    y += 20;
    const rows = parseBreakdown(p.breakdown).map((b) => [b[lang], b.score]);
    if (p.half1 > 0) rows.push([lang === "te" ? "ఫస్ట్ హాఫ్" : "First half", p.half1]);
    if (p.half2 > 0) rows.push([lang === "te" ? "సెకండ్ హాఫ్" : "Second half", p.half2]);
    for (const [lbl, v] of rows) {
      if (y > room - 90) break;
      font(600, 38); white(); ctx.fillText(lbl, pad, y + 38);
      const t = scoreText(v); const tw = ctx.measureText(t).width; ctx.fillText(t, pad + inner - tw, y + 38);
      y += 56;
      ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(pad, y, inner, 18);
      accent(); ctx.fillRect(pad, y, inner * Math.min(1, v / 10), 18);
      y += 50;
    }
    if (slide.kind === "breakdown" && p.format === "breakdown" && p.oneLine?.trim()) { white(); text(p.oneLine.trim(), 600, 42, inner, 56, 3); }
  } else if (slide.kind === "interval") {
    accent(); text(lang === "te" ? "ఇంటర్వెల్" : "INTERVAL", 800, 64, inner, 80, 1);
    white(); text(p.title || "", 800, big ? 100 : 88, inner, big ? 110 : 98, 3); y += 20;
    if (p.half1 > 0) { muted(); text(lang === "te" ? "ఫస్ట్ హాఫ్" : "First half", 600, 40, inner, 52, 1); accent(); text(scoreText(p.half1), 800, 150, inner, 170, 1); }
    if (p.oneLine?.trim()) { white(); text(p.oneLine.trim(), 600, 46, inner, 60, big ? 6 : 4); }
    y += 20; muted(); text(lang === "te" ? "పూర్తి రివ్యూ త్వరలో…" : "Full review after the second half…", 500, 36, inner, 48, 1);
  } else if (slide.kind === "pairs") {
    white(); text(heading, 800, big ? 92 : 80, inner, big ? 102 : 90, 3); y += 30;
    for (const x of slide.pairs) {
      if (y > room - 100) break;
      muted(); text(lang === "te" ? `${x.liked} నచ్చితే` : `Liked ${x.liked}?`, 500, 36, inner, 46, 1);
      accent(); text(`→ ${x.watch}`, 800, 50, inner, 64, 2); y += 16;
    }
    if (!slide.pairs.length) { muted(); text(lang === "te" ? "స్వైప్ చేయండి →" : "Swipe →", 600, 44, inner, 60, 1); }
  } else if (slide.kind === "pair") {
    muted(); text(lang === "te" ? "ఇది నచ్చితే" : "If you liked", 600, 44, inner, 58, 1);
    white(); text(slide.pair.liked, 800, 80, inner, 92, 3); y += 40;
    muted(); text(lang === "te" ? "ఇది చూడండి" : "watch", 600, 44, inner, 58, 1);
    accent(); text(slide.pair.watch, 800, 96, inner, 108, 3);
    if (slide.pair.why) { white(); y += 20; text(slide.pair.why, 500, 44, inner, 58, 4); }
  } else if (slide.kind === "expect") {
    white(); text(heading, 800, big ? 88 : 78, inner, big ? 98 : 88, 2); y += 30;
    for (const x of slide.rows) {
      if (y > room - 100) break;
      white(); text(x.title, 700, 44, inner, 56, 1);
      const down = x.expected != null && x.got != null && x.got < x.expected;
      font(800, 52); muted(); const a = scoreText(x.expected) || "—"; ctx.fillText(a, pad, y + 52);
      const aw = ctx.measureText(`${a}  →  `).width; ctx.fillText("→", pad + ctx.measureText(`${a}  `).width, y + 52);
      ctx.fillStyle = down ? "#FF8A7A" : "#7BE0A0"; ctx.fillText(scoreText(x.got) || "—", pad + aw, y + 52);
      y += 84;
    }
  } else if (slide.kind === "series") {
    const v = VERDICTS[p.verdict] || VERDICTS.stream;
    pill(ctx, pad, y, `${v.emoji} ${v[lang]}`, v.color, "#fff", 32); y += 100;
    white(); text(p.title || "", 800, big ? 100 : 88, inner, big ? 110 : 98, 3);
    if (p.season) { muted(); text(p.season, 600, 44, inner, 58, 1); }
    if (p.score > 0) { accent(); text(scoreText(p.score), 800, 120, inner, 140, 1); }
    if (p.bestEp) { muted(); text(lang === "te" ? "బెస్ట్ ఎపిసోడ్" : "Best episode", 500, 34, inner, 44, 1); white(); text(p.bestEp, 700, 46, inner, 60, 2); y += 10; }
    if (p.oneLine?.trim()) { white(); text(`“${p.oneLine.trim()}”`, 600, 44, inner, 58, 3); }
  } else if (slide.kind === "countdown") {
    const n = daysLeft(p.releaseOn, p.today || new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10));
    white(); text(p.title || "", 800, big ? 96 : 84, inner, big ? 106 : 94, 3); y += 40;
    if (n != null && n > 1) { accent(); font(800, 300); ctx.fillText(String(n), pad, y + 270); y += 300; white(); text(lang === "te" ? "రోజుల్లో" : "DAYS TO GO", 800, 64, inner, 80, 1); }
    else { accent(); text(countdownText(n, lang), 800, 140, inner, 160, 2); }
    if (p.releaseOn) { y += 20; muted(); text(new Date(p.releaseOn + "T00:00:00").toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long" }), 600, 42, inner, 56, 1); }
  } else if (slide.kind === "spoilerwarn") {
    y = H / 2 - 260;
    ctx.fillStyle = "#FF8A7A"; text("⚠️", 800, 160, inner, 190, 1);
    white(); text(lang === "te" ? "స్పాయిలర్లు ముందున్నాయి" : "Spoilers ahead", 800, 96, inner, 108, 2);
    muted(); text(lang === "te" ? "సినిమా చూడకపోతే ఇక్కడే ఆగండి." : "Haven't watched it? Stop here.", 600, 46, inner, 60, 2);
  } else if (slide.kind === "spoiler") {
    ctx.fillStyle = "#FF8A7A"; text(lang === "te" ? "స్పాయిలర్" : "SPOILER", 800, 60, inner, 80, 1); y += 20;
    white(); text(slide.text, 500, 48, inner, 64, big ? 14 : 10);
  }
  return y;
}
export { label };
