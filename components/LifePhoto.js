// A photo saved with a life item, loaded when it's shown.
import { useEffect, useState } from "react";
import { apiGet } from "../lib/api";

export default function LifePhoto({ id, alt = "", maxHeight = 220 }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let live = true;
    apiGet("life-photo", { id }).then((r) => live && setSrc(r.photo)).catch(() => {});
    return () => { live = false; };
  }, [id]);
  if (!src) return null;
  return <img src={src} alt={alt} style={{ maxWidth: "100%", maxHeight, borderRadius: 12, display: "block", marginBottom: 6 }} />;
}
