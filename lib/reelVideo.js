// Turns card slides into a short 9:16 video on the phone (browser only):
// slow zoom on each slide, a short fade between them. Recorded with
// MediaRecorder as MP4 where the browser can (Instagram needs MP4), else WebM.
// Timing comes from reelFrame in lib/channelMore.js.
import { reelFrame, reelSeconds } from "./channelMore";

const W = 720, H = 1280, FPS = 30;
export const REEL_MAX_BYTES = 4_000_000; // what the app can hand to Instagram in one go

export function reelMime() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported?.(m)) || "";
}
export const canMakeReel = () => typeof document !== "undefined" && !!reelMime() && !!HTMLCanvasElement.prototype.captureStream;

// Draws one slide filling the 9:16 frame: 4:5 cards sit in the middle over a
// blurred, darkened copy of themselves.
function paint(ctx, src, zoom, alpha, bg) {
  ctx.globalAlpha = alpha;
  const tall = src.height / src.width > 1.6;
  if (!tall) {
    ctx.save(); ctx.filter = "blur(30px) brightness(.5)";
    const s = Math.max(W / src.width, H / src.height) * 1.1;
    ctx.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s);
    ctx.restore();
    if (!ctx.filter || ctx.filter === "none") { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
  }
  const s = (tall ? Math.max(W / src.width, H / src.height) : W / src.width) * zoom;
  const w = src.width * s, h = src.height * s;
  ctx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

// canvases: drawn slides. Resolves { blob, mime, seconds }.
export function makeReel(canvases, { per = 2.5, bg = "#14161F", onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const mime = reelMime();
    if (!mime || !canvases.length) return reject(new Error("This browser can't make videos"));
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    const stream = c.captureStream(FPS);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1_800_000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    rec.onerror = (e) => reject(e.error || new Error("Recording failed"));
    rec.onstop = () => resolve({ blob: new Blob(chunks, { type: mime.split(";")[0] }), mime: mime.split(";")[0], seconds: reelSeconds(canvases.length, per) });
    const total = reelSeconds(canvases.length, per);
    let start = null;
    const frame = (now) => {
      if (start == null) start = now;
      const t = (now - start) / 1000;
      const f = reelFrame(t, canvases.length, per);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      paint(ctx, canvases[f.index], f.zoom, 1, bg);
      if (f.next != null) paint(ctx, canvases[f.next], 1, f.mix, bg);
      onProgress?.(Math.min(1, t / total));
      if (f.done) { setTimeout(() => rec.state !== "inactive" && rec.stop(), 150); return; }
      requestAnimationFrame(frame);
    };
    rec.start(500);
    requestAnimationFrame(frame);
  });
}

export const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
  r.onerror = () => reject(new Error("Couldn't read the video"));
  r.readAsDataURL(blob);
});
