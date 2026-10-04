import { useState } from "react";
import { ChevronLeft, ChevronRight, Presentation } from "lucide-react";

export type PresentationSlide = { title: string; body: string; visual: string };

export function PresentationPreview({ slides = [], design, previewUrl, downloadUrl }: { slides?: PresentationSlide[]; design: string; previewUrl?: string; downloadUrl?: string }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index] || slides[0];
  if (!slide && !previewUrl) return null;
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200 bg-stone-950 text-white shadow-lg dark:border-stone-700">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold"><Presentation className="h-3.5 w-3.5 text-violet-300" />Sunum ön izlemesi</span>
        <span className="text-[10px] text-stone-400">{design}{previewUrl ? " · hazır" : ` · ${index + 1}/${slides.length}`}</span>
      </div>
      {previewUrl ? <div className="bg-white"><iframe src={previewUrl} title="Sunum ön izlemesi" className="h-[360px] w-full border-0" /></div> : <div className="min-h-[220px] bg-gradient-to-br from-violet-950 via-stone-950 to-slate-950 p-6 sm:p-8">
        <div className="mb-5 h-1 w-16 rounded-full bg-violet-400" />
        <h3 className="max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">{slide.title}</h3>
        <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-stone-300">{slide.body}</p>
        <div className="mt-7 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-violet-200">Görsel yönü: {slide.visual}</div>
      </div>}
      <div className="flex items-center justify-between border-t border-white/10 px-3 py-2">
        {previewUrl ? <a href={previewUrl} target="_blank" rel="noreferrer" className="rounded-lg px-2 py-1 text-xs text-violet-200 hover:bg-white/10">Yeni sekmede aç</a> : <button type="button" disabled={index === 0} onClick={() => setIndex((value) => Math.max(0, value - 1))} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-stone-300 hover:bg-white/10 disabled:opacity-30"><ChevronLeft className="h-4 w-4" />Önceki</button>}
        {previewUrl ? <a href={downloadUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-violet-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-violet-500">Sunumu indir</a> : <div className="flex max-w-[55%] gap-1 overflow-hidden">{slides.map((_, i) => <button key={i} type="button" aria-label={`${i + 1}. sayfayı göster`} onClick={() => setIndex(i)} className={`h-1.5 min-w-3 rounded-full transition ${i === index ? "bg-violet-300" : "bg-white/20"}`} />)}</div>}
        {previewUrl ? <span className="text-[10px] text-stone-400">Mini AI çıktısı</span> : <button type="button" disabled={index === slides.length - 1} onClick={() => setIndex((value) => Math.min(slides.length - 1, value + 1))} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-stone-300 hover:bg-white/10 disabled:opacity-30">Sonraki<ChevronRight className="h-4 w-4" /></button>}
      </div>
    </div>
  );
}
