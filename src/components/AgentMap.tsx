// Ajanın harita sonuçları: Leaflet (projeye gömülü, BSD-2) + OpenStreetMap karoları (© OpenStreetMap contributors).
import { useEffect, useRef, useState } from "react";

declare global { interface Window { L?: any } }
let loading: Promise<any> | null = null;
function loadLeaflet(): Promise<any> {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;
  loading = new Promise((res, rej) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/vendor/leaflet/leaflet.css";
    document.head.appendChild(css);
    const s = document.createElement("script");
    s.src = "/vendor/leaflet/leaflet.js";
    s.onload = () => res(window.L);
    s.onerror = () => { loading = null; rej(new Error("leaflet")); };
    document.head.appendChild(s);
  });
  return loading;
}

export type MapData = { markers?: { lat: number; lon: number; label?: string }[]; route?: [number, number][] };

export function AgentMap({ data }: { data: MapData }) {
  const el = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let map: any;
    let dead = false;
    loadLeaflet().then((L) => {
      if (dead || !el.current) return;
      map = L.map(el.current, { zoomControl: true, scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
      const pts: [number, number][] = [];
      if (data.route?.length) { L.polyline(data.route, { color: "#2F7BFF", weight: 5, opacity: 0.85 }).addTo(map); pts.push(...data.route); }
      const ms = data.markers || [];
      ms.forEach((m, i) => {
        const ll: [number, number] = [m.lat, m.lon];
        pts.push(ll);
        L.circleMarker(ll, { radius: 8, color: "#fff", weight: 2, fillColor: data.route && i === 0 ? "#1F9D55" : "#E5484D", fillOpacity: 1 })
          .addTo(map).bindTooltip(String(m.label || ""), { permanent: ms.length <= 6, direction: "top", offset: [0, -8] });
      });
      if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30] });
      else if (pts.length === 1) map.setView(pts[0], 15);
      else map.setView([39, 35], 5);
    }).catch(() => setErr(true));
    return () => { dead = true; if (map) map.remove(); };
  }, [data]);
  return err
    ? <div className="rounded-2xl border border-stone-300 p-4 text-[14px] text-stone-500 dark:border-[#3a3b3e]">Harita yüklenemedi.</div>
    : <div ref={el} className="h-[280px] w-full max-w-md overflow-hidden rounded-2xl border border-stone-300 dark:border-[#3a3b3e]" />;
}
