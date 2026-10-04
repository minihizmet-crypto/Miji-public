import { useState } from "react";
import { FileText, Sparkles } from "lucide-react";

export const PRESENTATION_DESIGNS = ["Sade", "Neon", "Epik", "Kurumsal", "Minimal", "Cam Efekti", "Karanlık", "Editoryal", "Teknoloji", "Doğa", "Premium", "Eğitim"];
export type PresentationConfig = { pages: number; design: string; mode: "Önerilen" | "Kullanıcının seçimi" };

export function PresentationPlanner({ config, onGenerate }: { prompt: string; config: PresentationConfig; onGenerate: (config: PresentationConfig) => void }) {
  const [pages, setPages] = useState(config.pages);
  const [design, setDesign] = useState(config.design === "Önerilen" ? "Sade" : config.design);
  const [mode, setMode] = useState<PresentationConfig["mode"]>(config.mode);
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-200 bg-white/90 p-1.5 shadow-sm dark:border-stone-800 dark:bg-stone-900/90">
      <span className="px-2 text-[11px] font-semibold text-stone-500"><FileText className="mr-1 inline h-3.5 w-3.5" />Sunum</span>
      <select value={pages} onChange={(e) => setPages(Number(e.target.value))} className="rounded-xl border-0 bg-stone-100 px-2.5 py-1.5 text-xs font-semibold outline-none dark:bg-stone-800">
        {Array.from({ length: 23 }, (_, i) => i + 3).map((n) => <option key={n} value={n}>{n} sayfa</option>)}
      </select>
      <select value={design} onChange={(e) => setDesign(e.target.value)} className="max-w-[150px] rounded-xl border-0 bg-stone-100 px-2.5 py-1.5 text-xs font-semibold outline-none dark:bg-stone-800">
        {PRESENTATION_DESIGNS.map((item) => <option key={item}>{item}</option>)}
      </select>
      <select value={mode} onChange={(e) => setMode(e.target.value as PresentationConfig["mode"])} className="rounded-xl border-0 bg-stone-100 px-2.5 py-1.5 text-xs font-semibold outline-none dark:bg-stone-800">
        <option value="Önerilen">Önerilen</option>
        <option value="Kullanıcının seçimi">Seçtiğim tasarım</option>
      </select>
      <button type="button" onClick={() => onGenerate({ pages, design: mode === "Önerilen" ? "Önerilen" : design, mode })} className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-bold text-white transition active:scale-95 dark:bg-white dark:text-stone-900">
        <Sparkles className="mr-1 inline h-3.5 w-3.5" />Oluştur
      </button>
    </div>
  );
}

export function PresentationPlanCard({ plan }: { plan: string; initialTitle?: string }) {
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-violet-200 bg-violet-50/70 dark:border-violet-900/60 dark:bg-violet-950/20">
      <div className="border-b border-violet-200/70 px-3 py-2 dark:border-violet-900/60"><span className="text-xs font-bold text-violet-700 dark:text-violet-300">Sunum planı</span></div>
      <div className="whitespace-pre-wrap p-3 text-xs leading-5 text-stone-800 dark:text-stone-200" aria-label="Sunum planı">{plan}</div>
    </div>
  );
}
