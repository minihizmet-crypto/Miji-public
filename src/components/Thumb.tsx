// Galeri kartlarının küçük resmi: görünür olunca üretilir (aynı anda en fazla 2), cihazda önbelleğe alınır.
import { useEffect, useRef, useState } from "react";
import { getBlob, putBlob } from "@/lib/blobStore";

let active = 0;
const waiters: (() => void)[] = [];
const acquire = () => new Promise<void>((res) => { if (active < 2) { active++; res(); } else waiters.push(() => { active++; res(); }); });
const release = () => { active--; waiters.shift()?.(); };

export function Thumb({ id, prompt, className = "" }: { id: string; prompt: string; className?: string }) {
  const [url, setUrl] = useState("");
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } }, { rootMargin: "240px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let dead = false;
    let obj = "";
    (async () => {
      const key = `thumb-v1-${id}`;
      const cached = await getBlob(key);
      if (cached) { obj = URL.createObjectURL(cached); if (!dead) setUrl(obj); return; }
      const src = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ", high quality, vivid, no text, no letters")}?width=448&height=336&seed=7&nologo=true&model=flux`;
      await acquire();
      try {
        const r = await fetch(src, { signal: AbortSignal.timeout(45000) });
        if (!r.ok || !(r.headers.get("content-type") || "").startsWith("image/")) throw new Error("x");
        const b = await r.blob();
        await putBlob(key, b);
        obj = URL.createObjectURL(b);
        if (!dead) setUrl(obj);
      } catch {
        if (!dead) setUrl(src); // CORS/ağ sorunu: doğrudan <img> ile dene (önbelleksiz)
      } finally {
        release();
      }
    })();
    return () => { dead = true; if (obj) URL.revokeObjectURL(obj); };
  }, [visible, id, prompt]);

  return (
    <div ref={ref} className={className}>
      {url && <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ animation: "mini-fade .4s ease-out" }} onError={() => setUrl("")} />}
    </div>
  );
}
