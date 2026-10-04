import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { 
  Zap, 
  Globe2, 
  Check, 
  ArrowRight, 
  Terminal, 
  Sparkles, 
  ShieldCheck, 
  Layers, 
  FileCode, 
  Cpu, 
  CheckCircle2, 
  Flame,
  Code2
} from "lucide-react";

export type SiteEngineType = "native" | "bolt";

interface SiteEngineSelectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectEngine: (engine: SiteEngineType, remember: boolean) => void;
  initialPrompt?: string;
}

export const SiteEngineSelectionModal: React.FC<SiteEngineSelectionModalProps> = ({
  open,
  onOpenChange,
  onSelectEngine,
  initialPrompt = ""
}) => {
  const [selected, setSelected] = useState<SiteEngineType>("native");
  const [remember, setRemember] = useState<boolean>(true);
  const [hasReadComparison, setHasReadComparison] = useState<boolean>(false);

  const handleConfirm = () => {
    onSelectEngine(selected, remember);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-stone-950 text-stone-100 border border-stone-800 rounded-3xl p-6 md:p-8 shadow-2xl overflow-hidden font-sans">
        <DialogHeader className="space-y-2 text-center pb-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-1">
            <Sparkles className="w-6 h-6" />
          </div>
          <DialogTitle className="text-xl md:text-2xl font-bold tracking-tight text-stone-100">
            Web Sitesi & SaaS Üretim Motorunu Seçin
          </DialogTitle>
          <DialogDescription className="text-xs md:text-sm text-stone-400 max-w-lg mx-auto">
            Mini AI, projelerinizi iki farklı güçlü motorla üretebilir. Lütfen projenize en uygun motoru seçin.
          </DialogDescription>
        </DialogHeader>

        {initialPrompt && (
          <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-3.5 text-xs text-stone-300 flex items-center gap-2.5">
            <Code2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">
              <strong className="text-stone-200">İstek:</strong> {initialPrompt}
            </span>
          </div>
        )}

        {/* 2 Seçenekli Karşılaştırma Kartları */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-2">
          {/* 1. SEÇENEK: Yerli Mini AI Motoru */}
          <div 
            onClick={() => {
              setSelected("native");
              setHasReadComparison(true);
            }}
            className={`relative rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between ${
              selected === "native" 
                ? "bg-amber-500/10 border-amber-500 shadow-lg shadow-amber-500/10" 
                : "bg-stone-900/50 border-stone-800 hover:border-stone-700 opacity-80 hover:opacity-100"
            }`}
          >
            {selected === "native" && (
              <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center font-bold">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase tracking-wider">
                  🇹🇷 Yerli Motor (Önerilen)
                </span>
              </div>
              <h3 className="text-base font-bold text-stone-100 mb-1 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" /> Mini AI Hızlı SaaS
              </h3>
              <p className="text-xs text-stone-400 mb-4 leading-relaxed">
                Ultra hızlı canlı visual akış, Tailwind & Lucide entegreli, anında çalışan SPA ve tek tıkla canlı yayın.
              </p>

              <ul className="space-y-2 text-[11px] text-stone-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Lovable Tarzı Canlı Akış:</strong> Kod ekleme/silme adımlarını anlık gösterir.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>0 Saniye Bekleme:</strong> Anında açılan canlı önizleme iframe'i.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Otomatik Onarım:</strong> Sözdizimi hatalarını canlıda kendi düzeltir.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span><strong>Mobil & Düşük RAM Uyumlu:</strong> Telefonları yormaz.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* 2. SEÇENEK: Açık Kaynak Bolt.diy Motoru */}
          <div 
            onClick={() => {
              setSelected("bolt");
              setHasReadComparison(true);
            }}
            className={`relative rounded-2xl p-5 border-2 transition-all cursor-pointer flex flex-col justify-between ${
              selected === "bolt" 
                ? "bg-blue-500/10 border-blue-500 shadow-lg shadow-blue-500/10" 
                : "bg-stone-900/50 border-stone-800 hover:border-stone-700 opacity-80 hover:opacity-100"
            }`}
          >
            {selected === "bolt" && (
              <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-blue-500 text-stone-950 flex items-center justify-center font-bold">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30 uppercase tracking-wider">
                  🌐 Açık Kaynak
                </span>
              </div>
              <h3 className="text-base font-bold text-stone-100 mb-1 flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-blue-400" /> Bolt.diy Fullstack
              </h3>
              <p className="text-xs text-stone-400 mb-4 leading-relaxed">
                WebContainer mikro çekirdeği ile tarayıcıda tam Node.js, terminal, npm paketleri ve Vite ortamı.
              </p>

              <ul className="space-y-2 text-[11px] text-stone-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span><strong>Tam Node.js & Terminal:</strong> \`npm install\` ve bash komutları.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span><strong>Çoklu Dosya Ağacı:</strong> Gerçek klasör ve dosya sistemi.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span><strong>Fullstack Destek:</strong> React, Vite, Next.js, API rotaları.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span><strong>WebAssembly Gücü:</strong> Sunucusuz, sıfır kilitlenme.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Hatırla & Onay Alanı */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-stone-800">
          <label className="flex items-center gap-2 text-xs text-stone-400 cursor-pointer select-none">
            <input 
              type="checkbox" 
              checked={remember} 
              onChange={(e) => setRemember(e.target.checked)}
              className="rounded bg-stone-900 border-stone-700 text-amber-500 focus:ring-amber-500 w-4 h-4"
            />
            <span>Seçimimi hatırla (Daha sonra üst menüden değiştirilebilir)</span>
          </label>

          <button
            onClick={handleConfirm}
            className={`w-full sm:w-auto px-6 py-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] ${
              selected === "native"
                ? "bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-lg shadow-amber-500/20"
                : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20"
            }`}
          >
            <span>{selected === "native" ? "🇹🇷 Yerli Motor İle Başlat" : "🌐 Bolt.diy Motoru İle Başlat"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
