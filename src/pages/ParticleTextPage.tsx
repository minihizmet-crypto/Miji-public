import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { CursorDrivenParticleTypography } from "@/components/ui/cursor-driven-particles-typography";
import { ArrowLeft, Sparkles, Share2, Maximize2, Minimize2, Copy, Check } from "lucide-react";
import { toast } from "sonner";

const PRESET_COLORS = [
  { name: "Neon Mavi", value: "#38bdf8" },
  { name: "Elektrik Mor", value: "#a855f7" },
  { name: "Zümrüt Yeşili", value: "#10b981" },
  { name: "Altın Sarısı", value: "#f59e0b" },
  { name: "Ateş Pembesi", value: "#f43f5e" },
  { name: "Saf Beyaz", value: "#ffffff" },
];

export const ParticleTextPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialText = searchParams.get("text") || "Mini AI Inc";
  const [text, setText] = useState<string>(initialText);
  const [color, setColor] = useState<string>("#38bdf8");
  const [density, setDensity] = useState<number>(5);
  const [dispersion, setDispersion] = useState<number>(18);
  const [fontSize, setFontSize] = useState<number>(140);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    const urlText = searchParams.get("text");
    if (urlText && urlText !== text) {
      setText(urlText);
    }
  }, [searchParams]);

  const handleTextChange = (newText: string) => {
    setText(newText);
    setSearchParams(newText ? { text: newText } : {}, { replace: true });
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        toast.success("Bağlantı kopyalandı!");
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      toast.error("Bağlantı kopyalanamadı.");
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#09090b] text-white select-none flex flex-col font-sans">
      {/* 1. ÜST BAR: Geri Dön, Başlık & Butonlar */}
      <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between p-4 sm:p-6 bg-gradient-to-b from-black/80 via-black/30 to-transparent pointer-events-auto">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-sm font-medium transition active:scale-95 shadow-md cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Mini AI'ya Dön</span>
        </button>

        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md">
          <Sparkles className="w-4 h-4 text-sky-400 animate-pulse" />
          <span className="text-xs sm:text-sm font-semibold tracking-wide text-zinc-200">
            Parçacıklı Metin Stüdyosu
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 transition active:scale-95 shadow-md cursor-pointer"
            title="Bağlantıyı Paylaş"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={toggleFullscreen}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 transition active:scale-95 shadow-md cursor-pointer"
            title="Tam Ekran"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* 2. ANA PARÇACIKLI TUVAL ALANI */}
      <main className="flex-1 w-full h-full relative flex items-center justify-center">
        <CursorDrivenParticleTypography
          key={`${text}-${color}-${density}-${dispersion}`}
          text={text.trim() || "Mini AI Inc"}
          color={color}
          fontSize={fontSize}
          particleDensity={density}
          dispersionStrength={dispersion}
          className="w-full h-full"
        />

        {/* Arka Plan Hafif Parlama Efekti */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-20 blur-3xl transition-colors duration-700"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${color} 0%, transparent 60%)`
          }}
        />
      </main>

      {/* 3. ALT KONTROL PANELİ: İsim Yazma & Renk Seçimi */}
      <footer className="absolute bottom-0 left-0 right-0 z-30 p-4 sm:p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-auto flex flex-col items-center gap-3">
        {/* Renk Seçiciler */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10 shadow-lg">
          {PRESET_COLORS.map((c) => (
            <button
              key={c.value}
              onClick={() => setColor(c.value)}
              className={`w-7 h-7 rounded-xl transition-all active:scale-90 ${
                color === c.value
                  ? "ring-2 ring-white scale-110 shadow-md"
                  : "opacity-70 hover:opacity-100"
              }`}
              style={{ backgroundColor: c.value }}
              title={c.name}
            />
          ))}
        </div>

        {/* Metin / İsim Giriş Kutusu */}
        <div className="w-full max-w-lg relative flex items-center shadow-2xl">
          <input
            type="text"
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="İsminizi veya bir kelime yazın..."
            maxLength={30}
            className="w-full h-14 pl-5 pr-12 rounded-2xl bg-zinc-900/90 border border-white/15 backdrop-blur-2xl text-white placeholder:text-zinc-500 text-base sm:text-lg font-medium outline-none focus:border-sky-500/80 focus:ring-2 focus:ring-sky-500/20 transition-all shadow-inner"
          />
          {text && (
            <button
              onClick={() => handleTextChange("")}
              className="absolute right-4 text-xs font-bold px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer"
            >
              Temizle
            </button>
          )}
        </div>

        <p className="text-[11px] text-zinc-500 text-center select-none">
          💡 Parmağınızı veya farenizi harflerin üzerine sürükleyerek parçacıkları dağıtıp hareket ettirin.
        </p>
      </footer>
    </div>
  );
};

export default ParticleTextPage;
