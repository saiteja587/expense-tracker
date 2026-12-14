// A card image Instagram can fetch while publishing. Public by necessity
// (Instagram's servers can't sign in), so each link is an unguessable token,
// lives an hour at most, and is deleted once the post is published.
import { getIgImage } from "../../lib/db";

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  const t = String(req.query.t || "");
  if (!/^[a-f0-9]{48}$/.test(t)) return res.status(404).end();
  const row = await getIgImage(t).catch(() => null);
  if (!row) return res.status(404).end();
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", "private, no-store");
  return res.status(200).send(Buffer.from(row.data, "base64"));
}
