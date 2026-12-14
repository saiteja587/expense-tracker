// Drawing for the non-review formats (lib/channel.js decides the slides).
// Called from drawSlide in lib/reviewCanvas.js with its helpers.
import { VERDICTS, scoreText, label } from "./reviewCards";
import { defaultHeading } from "./channel";

export const FORMAT_KINDS = new Set(["vs", "listcover", "item", "yearcover", "yearstats", "poll", "predict", "quote", "rate"]);

export function drawFormat(ctx, slide, { review: p, brand, size, W, H, pad, top, bottom, inner, font, wrap, pill }) {
  const lang = brand.cardLang === "te" ? "te" : "en";
  const white = () => { ctx.fillStyle = "#fff"; };
  const muted = () => { ctx.fillStyle = "rgba(255,255,255,.75)"; };
  const accent = () => { ctx.fillStyle = brand.accent; };
  const heading = p.heading || defaultHeading(p, lang);
  const big = size === "story";
  const room = H - bottom - 80;
  let y = top;
  const text = (s, weight, px, max, lh, maxLines = 3, x = pad) => {
    font(weight, px);
    for (const l of wrap(ctx, s, max, maxLines)) { if (y + lh > room) break; ctx.fillText(l, x, y + px); y += lh; }
  };

  if (slide.kind === "vs") {
    accent(); text("VS", 800, 60, inner, 70, 1);
    const half = (title, verdict, score) => {
      const v = VERDICTS[verdict] || VERDICTS.theatre;
      white(); text(title || "—", 800, big ? 80 : 70, inner, big ? 90 : 80, 2);
      if (score > 0) { accent(); text(scoreText(score), 800, 64, inner, 76, 1); }
      pill(ctx, pad, y + 6, `${v.emoji} ${v[lang]}`, v.color, "#fff", 30); y += 90;
    };
    y += 20; half(p.title, p.verdict, p.score);
    ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(pad, y, inner, 3); y += 50;
    half(p.title2, p.verdict2, p.score2);
    if (p.oneLine?.trim()) { white(); y += 20; text(p.oneLine.trim(), 600, 42, inner, 56, 3); }
  } else if (slide.kind === "listcover") {
    white(); text(heading, 800, big ? 96 : 84, inner, big ? 106 : 94, 3); y += 30;
    for (const [i, it] of slide.items.entries()) {
      if (y > room - 60) break;
      accent(); font(800, 46); const n = p.format === "list" ? `${i + 1}` : "•"; ctx.fillText(n, pad, y + 46);
      white(); const x = pad + 80;
      font(700, 44); for (const l of wrap(ctx, `${it.title}${it.score != null ? `  ${scoreText(it.score)}` : ""}`, inner - 80, 1)) { ctx.fillText(l, x, y + 46); y += 56; }
      if (it.note) { muted(); font(500, 32); for (const l of wrap(ctx, it.note, inner - 80, big ? 2 : 1)) { ctx.fillText(l, x, y + 32); y += 42; } }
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
  }
  return y;
}
export { label };
