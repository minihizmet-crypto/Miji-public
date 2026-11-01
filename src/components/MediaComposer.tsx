// Gemini tarzı tam ekran üretim ekranı: görüntü (stil galerisi + en-boy oranı) ve müzik (uzunluk / sözlü / tür).
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, Check, ChevronDown, Clock, Image as ImageIcon, MessageSquarePlus, Mic, Music, Play, Plus, X } from "lucide-react";
import { Thumb } from "@/components/Thumb";
import {
  IMAGE_RATIOS, IMAGE_STYLES, MUSIC_EXAMPLES, MUSIC_GENRES, MUSIC_LENGTHS, MUSIC_VOCALS,
  type MusicLength, type MusicVocal,
} from "@/lib/mediaPresets";

export type MediaRequest =
  | { kind: "image"; text: string; styleId: string | null; ratioId: string }
  | { kind: "music"; text: string; length: MusicLength; vocal: MusicVocal; genre: string | null };

type Opt = { id: string; label: string; sub?: string; icon?: React.ReactNode };

function OptionSheet({ title, options, value, onPick, onClose }: { title: string; options: Opt[]; value: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[10] flex items-end justify-center" style={{ animation: "mini-fade .15s ease-out" }}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-t-[32px] bg-white px-5 pb-8 pt-3 text-stone-900 dark:bg-[#1f1f1e] dark:text-[#ececec]" style={{ animation: "mini-sheet-up .25s cubic-bezier(.2,.8,.2,1)" }}>
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-stone-400/70" />
        <div className="mb-3 text-center text-[17px]">{title}</div>
        {options.map((o) => (
          <button key={o.id} onClick={() => { onPick(o.id); onClose(); }} className="flex w-full items-center gap-5 py-3.5 text-left">
            <span className="flex w-8 shrink-0 justify-center text-stone-900 dark:text-[#ececec]">{o.icon}</span>
            <span className="flex-1"><span className="block text-[19px]">{o.label}</span>{o.sub && <span className="block text-[16px] text-stone-500">{o.sub}</span>}</span>
            {value === o.id && <Check size={22} className="text-blue-600" />}
          </button>
        ))}
      </div>
    </div>
  );
}

function Pill({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-11 items-center gap-1.5 rounded-full border border-stone-300 px-3.5 text-[15px] text-stone-800 dark:border-[#3a3b3e] dark:text-[#ececec]">
      {icon}{label}<ChevronDown size={16} className="opacity-70" />
    </button>
  );
}

export function MediaComposer({ mode, onClose, onSubmit, onPlus }: { mode: "image" | "music"; onClose: () => void; onSubmit: (r: MediaRequest) => void; onPlus?: () => void }) {
  const [text, setText] = useState("");
  const [styleId, setStyleId] = useState<string | null>(null);
  const [ratioId, setRatioId] = useState("1:1");
  const [length, setLength] = useState<MusicLength>("standard");
  const [vocal, setVocal] = useState<MusicVocal>("auto");
  const [genre, setGenre] = useState<string | null>(null);
  const [cat, setCat] = useState<"Tümü" | "Kutlama" | "İçerik üreticiler">("Tümü");
  const [sheet, setSheet] = useState<null | "ratio" | "length" | "vocal" | "genre">(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const style = IMAGE_STYLES.find((s) => s.id === styleId);
  const canSend = text.trim().length > 0;
  const examples = useMemo(() => MUSIC_EXAMPLES.filter((e) => cat === "Tümü" || e.cat === cat), [cat]);

  const listen = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = "tr-TR";
    r.interimResults = false;
    r.onresult = (e: any) => setText((t) => (t ? t + " " : "") + e.results[0][0].transcript);
    try { r.start(); } catch { /* zaten dinliyor */ }
  };

  const send = () => {
    if (!canSend) return;
    onSubmit(mode === "image"
      ? { kind: "image", text: text.trim(), styleId, ratioId }
      : { kind: "music", text: text.trim(), length, vocal, genre });
  };
  const chip = (icon: React.ReactNode, label: string, onX: () => void) => (
    <span className="flex h-12 items-center gap-2 rounded-2xl bg-stone-200/80 pl-3.5 pr-2 text-[18px] text-stone-800 dark:bg-[#2c2d30] dark:text-[#ececec]">
      {icon}{label}<button onClick={onX} className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-white dark:bg-[#1f1f1e]" aria-label="Kaldır"><X size={16} /></button>
    </span>
  );

  return createPortal(
    <div className="fixed inset-0 z-[126] flex flex-col bg-white text-stone-900 dark:bg-[#131314] dark:text-[#ececec]" style={{ animation: "mini-fade .2s ease-out" }}>
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <button onClick={onClose} className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 dark:bg-[#2a2b2e]" aria-label="Kapat"><X size={22} /></button>
        <div className="text-[18px] font-medium">{mode === "image" ? "Görüntü oluştur" : "Müzik üret"}</div>
        <span className="w-12" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[360px]">
        {mode === "image" ? (
          <div className="grid grid-cols-2 gap-3 pt-2">
            {IMAGE_STYLES.map((s) => (
              <button key={s.id} onClick={() => { setStyleId(s.id === styleId ? null : s.id); taRef.current?.focus(); }}
                className={`relative aspect-[4/3] overflow-hidden rounded-[30px] text-left ${styleId === s.id ? "ring-4 ring-blue-500" : ""}`}
                style={{ background: `linear-gradient(155deg, ${s.from}, ${s.to})` }}>
                <Thumb id={`img-${s.id}`} prompt={s.prompt} className="absolute inset-0" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent" />
                <span className="absolute bottom-3.5 left-4 right-3 text-[18px] font-medium leading-tight text-white drop-shadow">{s.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-3 pt-1">
              {(["Tümü", "Kutlama", "İçerik üreticiler"] as const).map((c) => (
                <button key={c} onClick={() => setCat(c)} className={`h-11 shrink-0 rounded-full border px-4 text-[15px] ${cat === c ? "border-transparent bg-stone-200 dark:bg-[#2c2d30]" : "border-stone-300 dark:border-[#3a3b3e]"}`}>{c}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {examples.map((e) => (
                <button key={e.id} onClick={() => { setText(e.prompt); taRef.current?.focus(); }} className="relative aspect-[4/3] overflow-hidden rounded-[30px] text-left" style={{ background: `linear-gradient(155deg, ${e.from}, ${e.to})` }}>
                  <Thumb id={`mus-${e.id}`} prompt={e.thumb} className="absolute inset-0" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <span className="absolute bottom-3.5 left-4 right-14 text-[19px] font-medium leading-tight text-white">{e.title}</span>
                  <span className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/35 text-white"><Play size={20} fill="currentColor" /></span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <div className="mx-auto max-w-2xl rounded-[36px] bg-white p-4 shadow-[0_8px_40px_rgba(0,0,0,.18)] dark:bg-[#1f1f1e]">
          <div className="flex flex-wrap gap-2">
            {chip(mode === "image" ? <ImageIcon size={22} /> : <Music size={22} />, mode === "image" ? "Görüntü" : "Müzik", onClose)}
            {style && chip(null, style.label, () => setStyleId(null))}
          </div>
          <textarea ref={taRef} value={text} onChange={(e) => setText(e.target.value)} rows={2}
            placeholder={mode === "image" ? "Resminizi tanımlayın" : "Müziğinizi tanımlayın"}
            className="mt-3 w-full resize-none bg-transparent px-1 text-[19px] outline-none placeholder:text-stone-400" />
          <div className="mt-2 flex items-center justify-between">
            <button onClick={onPlus} className="flex h-12 w-12 items-center justify-center rounded-full text-stone-700 dark:text-[#ececec]" aria-label="Ekle"><Plus size={26} strokeWidth={1.6} /></button>
            <div className="flex items-center gap-1"><button onClick={listen} aria-label="Sesle yaz" className="flex h-12 w-12 items-center justify-center rounded-full text-stone-700 dark:text-[#ececec]"><Mic size={22} /></button>
            <button onClick={send} disabled={!canSend} aria-label="Oluştur"
              className={`flex h-14 w-14 items-center justify-center rounded-full ${canSend ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900" : "bg-stone-200 text-stone-400 dark:bg-[#2c2d30]"}`}><ArrowUp size={24} /></button></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {mode === "image" ? (
              <Pill icon={<ImageIcon size={18} />} label={IMAGE_RATIOS.find((r) => r.id === ratioId)?.label || "Kare"} onClick={() => setSheet("ratio")} />
            ) : (
              <>
                <Pill icon={<Clock size={18} />} label={MUSIC_LENGTHS.find((l) => l.id === length)!.label} onClick={() => setSheet("length")} />
                <Pill icon={<MessageSquarePlus size={18} />} label={MUSIC_VOCALS.find((v) => v.id === vocal)!.label} onClick={() => setSheet("vocal")} />
                <Pill icon={<Music size={18} />} label={genre || "Özel"} onClick={() => setSheet("genre")} />
              </>
            )}
          </div>
        </div>
      </div>

      {sheet === "ratio" && <OptionSheet title="En boy oranı" value={ratioId} onPick={setRatioId} onClose={() => setSheet(null)} options={IMAGE_RATIOS.map((r) => ({ id: r.id, label: r.label, sub: r.id, icon: <ImageIcon size={22} /> }))} />}
      {sheet === "length" && <OptionSheet title="Uzunluk" value={length} onPick={(v) => setLength(v as MusicLength)} onClose={() => setSheet(null)} options={MUSIC_LENGTHS.map((l) => ({ id: l.id, label: l.label, icon: <Clock size={24} /> }))} />}
      {sheet === "vocal" && <OptionSheet title="Sözlü" value={vocal} onPick={(v) => setVocal(v as MusicVocal)} onClose={() => setSheet(null)} options={MUSIC_VOCALS.map((v) => ({ id: v.id, label: v.label, sub: v.sub, icon: <MessageSquarePlus size={24} /> }))} />}
      {sheet === "genre" && <OptionSheet title="Tür" value={genre || "ozel"} onPick={(v) => setGenre(v === "ozel" ? null : v)} onClose={() => setSheet(null)} options={[{ id: "ozel", label: "Özel", sub: "İsteminize göre", icon: <MessageSquarePlus size={24} /> }, ...MUSIC_GENRES.map((g) => ({ id: g, label: g, icon: <Music size={24} /> }))]} />}
    </div>,
    document.body,
  );
}
