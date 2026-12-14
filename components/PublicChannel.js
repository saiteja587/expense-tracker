// Shared bits of the public channel pages (/c/<address> and its media kit).
import { useEffect, useState } from "react";
import { useRouter } from "next/router";

export const pubStyle = (d) => ({ minHeight: "100vh", background: d?.bg || "#14161F", color: "#fff", padding: "32px 18px 60px", fontFamily: "system-ui, 'Segoe UI', Roboto, 'Noto Sans Telugu', sans-serif" });
export const box = { background: "rgba(255,255,255,.08)", borderRadius: 16, padding: 14, marginBottom: 12 };

export function usePublic(kit) {
  const router = useRouter();
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!slug) return;
    fetch(`/api/channel?slug=${encodeURIComponent(slug)}${kit ? "&kit=1" : ""}`).then(async (r) => { const j = await r.json().catch(() => ({})); setD(r.ok ? j : { error: j.error || "Page not found" }); }).catch(() => setD({ error: "Couldn't load the page" }));
  }, [slug, kit]);
  return { slug, d };
}

