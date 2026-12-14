// One of your own reasons, shown at the moments it helps (Pause, over budget).
import { useLife } from "../lib/useLife";
import LifePhoto from "./LifePhoto";

export default function WhyCard({ today }) {
  const life = useLife(["why"]);
  const whys = life.of("why");
  if (!whys.length) return null;
  const w = whys[Number(today.slice(8)) % whys.length]; // a different one each day
  return (
    <section aria-label="Your why" className="card" style={{ borderRadius: 18, padding: 16, marginBottom: 16, textAlign: "left" }}>
      {w.hasPhoto && <LifePhoto id={w.id} alt={w.reason} />}
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Remember why</div>
      <div className="lora" style={{ fontSize: 16, fontWeight: 600 }}>{w.reason}</div>
      {w.goal && <div style={{ fontSize: 12.5, color: "var(--muted)" }}>🎯 {w.goal}</div>}
    </section>
  );
}
