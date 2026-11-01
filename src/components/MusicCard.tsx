// Sohbetteki müzik mesajı: üretilirken hareketli gradyan, bitince kapak + oynatıcı (Gemini tarzı).
import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, Share2 } from "lucide-react";
import { getBlob } from "@/lib/blobStore";

export type MusicInfo = { status: "generating" | "done" | "failed"; title?: string; style?: string; coverUrl?: string; audioKey?: string; error?: string };

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function MusicCard({ music }: { music: MusicInfo }) {
  const [src, setSrc] = useState<string>("");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [missing, setMissing] = useState(false);
  const ref = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    let url = "";
    let dead = false;
    if (music.status === "done" && music.audioKey) {
      getBlob(music.audioKey).then((b) => {
        if (dead) return;
        if (!b) { setMissing(true); return; }
        url = URL.createObjectURL(b);
        setSrc(url);
      });
    }
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [music.status, music.audioKey]);

  if (music.status === "generating") {
    return (
      <div className="relative overflow-hidden rounded-3xl p-6" style={{ background: "linear-gradient(120deg,#b8f0b0,#e9a8ee,#f6b6b6,#a8d8f6)", backgroundSize: "300% 300%", animation: "mini-grad 6s ease-in-out infinite" }}>
        <div className="flex items-center gap-3 text-[18px] text-stone-900">
          <span className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-stone-900" style={{ animation: "mini-dot 1.2s ease-in-out infinite", animationDelay: `${i * 0.18}s` }} />)}</span>
          Parçanız oluşturuluyor…
        </div>
        <div className="mt-2 text-[14px] text-stone-700">Bu 1–2 dakika sürebilir. Sohbetten ayrılma.</div>
      </div>
    );
  }
  if (music.status === "failed") return <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-[15px] text-red-700">⚠ {music.error || "Müzik üretilemedi."}</div>;

  const toggle = () => { const a = ref.current; if (!a) return; a.paused ? a.play() : a.pause(); };
  const download = () => { if (!src) return; const a = document.createElement("a"); a.href = src; a.download = `${music.title || "parca"}.mp3`; a.click(); };
  const share = async () => {
    try {
      const b = await (await fetch(src)).blob();
      const f = new File([b], `${music.title || "parca"}.mp3`, { type: "audio/mpeg" });
      if ((navigator as any).canShare?.({ files: [f] })) await (navigator as any).share({ files: [f], title: music.title });
      else download();
    } catch { download(); }
  };

  return (
    <div className="w-full max-w-md">
      <div className="relative aspect-square w-full overflow-hidden rounded-[32px] bg-stone-800" style={music.coverUrl ? { backgroundImage: `url(${music.coverUrl})`, backgroundSize: "cover", backgroundPosition: "center" } : { background: "linear-gradient(135deg,#6a3df0,#f06fa0)" }}>
        <button onClick={share} className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white" aria-label="Paylaş"><Share2 size={20} /></button>
        <button onClick={toggle} disabled={!src} className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-stone-900 disabled:opacity-40" aria-label={playing ? "Duraklat" : "Oynat"}>
          {playing ? <Pause size={34} fill="currentColor" /> : <Play size={34} fill="currentColor" className="ml-1" />}
        </button>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[18px] font-medium">{music.title || "Yeni parça"}</div>
          <input type="range" min={0} max={dur || 1} step={0.1} value={t} onChange={(e) => { if (ref.current) ref.current.currentTime = Number(e.target.value); }} className="mt-1 h-1.5 w-full accent-stone-900 dark:accent-white" disabled={!src} />
          <div className="mt-0.5 flex justify-between text-[12px] text-stone-500"><span>{mmss(t)}</span><span>{dur ? mmss(dur) : ""}</span></div>
        </div>
        <button onClick={download} disabled={!src} className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 disabled:opacity-40 dark:bg-[#2a2b2e]" aria-label="İndir"><Download size={20} /></button>
      </div>
      {missing && <div className="mt-1 text-[13px] text-stone-500">Ses bu cihazda bulunamadı (başka cihazdan veya temizlenmiş olabilir).</div>}
      <audio ref={ref} src={src || undefined} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setT((e.target as HTMLAudioElement).currentTime)} onLoadedMetadata={(e) => setDur((e.target as HTMLAudioElement).duration || 0)} />
    </div>
  );
}
