// Draws review cards on a canvas (browser only). Layout and wording come from
// lib/reviewCards.js. Every card keeps text inside a safe area so Instagram's
// profile bar and buttons don't cover it.
import { SIZES, FONTS, VERDICTS, label, lines, scoreText, factLine } from "./reviewCards";
import { FORMAT_KINDS, drawFormat } from "./formatCanvas";
import { paidLabel } from "./channel";

export function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
function wrap(ctx, text, maxWidth, maxLines) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > maxWidth && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
  }
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, "") + "…"; }
  return out;
}
function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}
function shade(hex, f) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return hex;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}
function pill(ctx, x, y, text, bg, fg, size) {
  ctx.font = `700 ${size}px ${ctx.__font}`;
  const w = ctx.measureText(text).width + size * 1.2, h = size * 1.7;
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, h / 2) : ctx.rect(x, y, w, h); ctx.fill();
  ctx.fillStyle = fg; ctx.textBaseline = "middle"; ctx.fillText(text, x + size * 0.6, y + h / 2); ctx.textBaseline = "alphabetic";
  return w;
}

const SINGLE = new Set(["breakdown", "interval", "series", "countdown", "predict", "poll", "quote"]);
const key = (t) => String(t || "").toLowerCase().trim();
// The poster that belongs behind a slide in the "full poster" style.
function fullPosterFor(slide, imgs) {
  const item = (t) => imgs.items?.get(key(t)) || null;
  if (slide.kind === "cover" || slide.kind === "end" || SINGLE.has(slide.kind)) return imgs.poster || null;
  if (slide.kind === "item") return item(slide.item.title);
  if (slide.kind === "pair") return item(slide.pair.watch);
  if (slide.kind === "listcover") return item(slide.items?.[0]?.title) || imgs.firstItem || null;
  if (slide.kind === "pairs") return item(slide.pairs?.[0]?.watch) || imgs.firstItem || null;
  return null;
}

// imgs: { photo, poster, poster2, items: Map(title → image), press } (already loaded). Returns a canvas.
export function drawSlide(slide, { review, facts, brand, style, size, imgs = {}, creditText = "", index = 0, count = 1 }) {
  const { w: W, h: H } = SIZES[size];
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.__font = FONTS[brand.font] || FONTS.serif;
  const font = (weight, px) => { ctx.font = `${weight} ${px}px ${ctx.__font}`; };
  const lang = brand.cardLang === "te" ? "te" : "en";
  const v = VERDICTS[review.verdict] || VERDICTS.theatre;
  const pad = 84, top = size === "story" ? 230 : 96, bottom = size === "story" ? 300 : 110; // safe area
  const inner = W - pad * 2;

  // Background: brand colour, your photo, a press image or the poster (darkened for text).
  const bgImg = style === "photo" ? imgs.photo : style === "press" ? imgs.press : style === "fullposter" ? fullPosterFor(slide, imgs) : null;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade(brand.bg, 1.25)); g.addColorStop(1, shade(brand.bg, 0.7));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const darken = (strong) => {
    const o = ctx.createLinearGradient(0, 0, 0, H);
    o.addColorStop(0, `rgba(0,0,0,${strong ? 0.5 : 0.35})`); o.addColorStop(0.45, `rgba(0,0,0,${strong ? 0.68 : 0.55})`); o.addColorStop(1, "rgba(0,0,0,.9)");
    ctx.fillStyle = o; ctx.fillRect(0, 0, W, H);
  };
  if (style === "fullposter" && slide.kind === "vs" && (imgs.poster || imgs.poster2)) {
    // Two films: one poster on each half.
    if (imgs.poster) cover(ctx, imgs.poster, 0, 0, W, H / 2);
    if (imgs.poster2) cover(ctx, imgs.poster2, 0, H / 2, W, H / 2);
    darken(true);
  } else if (bgImg && (style === "fullposter" || slide.kind === "cover" || slide.kind === "end")) {
    cover(ctx, bgImg, 0, 0, W, H);
    darken(style === "fullposter");
  }
  const isReview = !review.format || review.format === "review";
  ctx.fillStyle = isReview || review.format === "vs" ? v.color : brand.accent; ctx.fillRect(0, 0, W, 14); // colour along the top
  ctx.fillStyle = "#fff";
  // Paid posts say so first (ASCI).
  const paid = paidLabel(review);
  if (paid && index === 0) { font(700, 30); ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillText(paid.replace(/^#ad · /, "Ad · "), pad, top - 30); ctx.fillStyle = "#fff"; }

  let y = top;
  if (FORMAT_KINDS.has(slide.kind)) {
    y = drawFormat(ctx, slide, { review, brand, size, W, H, pad, top, bottom, inner, font, wrap, pill, cover, style, imgs });
  } else if (slide.kind === "cover") {
    // Poster layouts: beside the text (default), big across the top, or framed in the middle.
    const layout = style === "poster" && imgs.poster ? (review.posterLayout || "side") : null;
    if (layout === "side") {
      const pw = size === "story" ? 360 : 300, ph = pw * 1.5;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 30;
      cover(ctx, imgs.poster, W - pad - pw, y, pw, ph); ctx.restore();
    } else if (layout === "top") {
      const ph = Math.round(H * (size === "story" ? 0.5 : 0.46));
      cover(ctx, imgs.poster, 0, 0, W, ph);
      const f = ctx.createLinearGradient(0, ph * 0.55, 0, ph);
      f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, shade(brand.bg, 1.05));
      ctx.fillStyle = f; ctx.fillRect(0, 0, W, ph + 2); ctx.fillStyle = "#fff";
      y = ph - 70;
    } else if (layout === "framed") {
      const pw = size === "story" ? 470 : 330, ph = pw * 1.5, x = (W - pw) / 2;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 40;
      ctx.fillStyle = "#fff"; ctx.fillRect(x - 12, y - 12, pw + 24, ph + 24); ctx.restore();
      cover(ctx, imgs.poster, x, y, pw, ph); ctx.fillStyle = "#fff";
      y += ph + 50;
    }
    const compact = layout === "top" || layout === "framed";
    const textW = layout === "side" ? inner - (size === "story" ? 400 : 340) : inner;
    pill(ctx, pad, y, `${v.emoji} ${v[lang]}`, v.color, "#fff", 34);
    y += compact ? 90 : 110;
    font(800, compact ? (size === "story" ? 92 : 76) : size === "story" ? 104 : 92);
    for (const l of wrap(ctx, review.title, textW, compact ? 2 : 3)) { ctx.fillText(l, pad, y + 70); y += compact ? (size === "story" ? 100 : 84) : size === "story" ? 112 : 100; }
    const fl = factLine(facts);
    if (fl) { font(500, 32); ctx.fillStyle = "rgba(255,255,255,.75)"; for (const l of wrap(ctx, fl, textW, 2)) { ctx.fillText(l, pad, y + 40); y += 44; } ctx.fillStyle = "#fff"; }
    y = Math.max(y + (compact ? 20 : 40), layout === "side" ? top + (size === "story" ? 600 : 500) : 0);
    if (review.score > 0) {
      const big = compact ? 110 : 150;
      font(800, big); ctx.fillStyle = brand.accent; ctx.fillText(scoreText(review.score).split("/")[0], pad, y + big * 0.87);
      const sw = ctx.measureText(scoreText(review.score).split("/")[0]).width;
      font(600, compact ? 40 : 52); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillText("/10", pad + sw + 10, y + big * 0.87);
      ctx.fillStyle = "#fff"; y += compact ? 130 : 180;
    }
    if (review.oneLine?.trim()) {
      font(600, compact ? 40 : 46);
      const room = H - bottom - 60;
      for (const l of wrap(ctx, `“${review.oneLine.trim()}”`, inner, compact ? 2 : size === "story" ? 5 : 3)) { if (y + 62 > room) break; ctx.fillText(l, pad, y + 46); y += compact ? 54 : 62; }
      y += 20;
    }
    // A single card also lists a couple of pros and cons, if there's room.
    if (size !== "carousel" && !compact) {
      font(500, 36);
      const room = H - bottom - 120;
      for (const [mark, list] of [["✅", lines(review.likes)], ["❌", lines(review.dislikes)]]) {
        for (const item of list.slice(0, 2)) {
          const ls = wrap(ctx, `${mark} ${item}`, inner, 2);
          if (y + ls.length * 48 > room) break;
          for (const l of ls) { ctx.fillText(l, pad, y + 40); y += 48; }
          y += 6;
        }
      }
    }
  } else if (slide.kind === "list" || slide.kind === "text") {
    font(800, 72); ctx.fillStyle = slide.key === "dislikes" ? "#FF8A7A" : slide.key === "likes" ? "#7BE0A0" : brand.accent;
    ctx.fillText(label(lang, slide.key), pad, y + 80); ctx.fillStyle = "#fff"; y += 170;
    font(500, 50);
    const items = slide.kind === "list" ? slide.items : [slide.text];
    for (const item of items.slice(0, 6)) {
      const ls = wrap(ctx, slide.kind === "list" ? `• ${item}` : item, inner, 4);
      if (y + ls.length * 66 > H - bottom - 120) break;
      for (const l of ls) { ctx.fillText(l, pad, y + 50); y += 66; }
      y += 24;
    }
  } else if (slide.kind === "end") {
    y = H / 2 - 200;
    if (isReview) { pill(ctx, pad, y, `${v.emoji} ${v[lang]}`, v.color, "#fff", 40); y += 140; }
    font(800, 80);
    for (const l of wrap(ctx, review.heading || review.title || "", inner, 2)) { ctx.fillText(l, pad, y + 60); y += 92; }
    if (review.where?.trim()) { font(500, 42); ctx.fillText(`📍 ${review.where.trim()}`, pad, y + 60); y += 80; }
    if (brand.handle) { font(700, 44); ctx.fillStyle = brand.accent; ctx.fillText(label(lang, "follow"), pad, y + 90); ctx.fillStyle = "#fff"; }
  }

  // Footer: handle, spoiler badge, slide number, credits.
  const fy = H - bottom;
  font(700, 34);
  if (brand.handle) { ctx.fillStyle = brand.accent; ctx.fillText(`@${brand.handle.replace(/^@/, "")}`, pad, fy); }
  ctx.fillStyle = "rgba(255,255,255,.8)";
  if (review.spoilerFree) { font(600, 28); const t = `🛡 ${label(lang, "spoiler")}`; ctx.fillText(t, W - pad - ctx.measureText(t).width, fy); }
  if (count > 1) { font(600, 28); const t = `${index + 1}/${count}`; ctx.fillText(t, W / 2 - ctx.measureText(t).width / 2, fy); }
  if (creditText) { font(400, 22); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillText(creditText, pad, fy + 44); }
  return c;
}

export const canvasBlob = (c) => new Promise((resolve, reject) => {
  try { c.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the image"))), "image/jpeg", 0.92); } catch (e) { reject(e); }
});

// Several images at once where the phone allows it; otherwise download each.
export async function shareImages(blobs, baseName, text) {
  const files = blobs.map((b, i) => new File([b], `${baseName}${blobs.length > 1 ? `-${i + 1}` : ""}.jpg`, { type: "image/jpeg" }));
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files, text }); return "shared"; } catch (e) { if (e?.name === "AbortError") return "cancelled"; }
  }
  for (const f of files) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return "downloaded";
}
