import React, { useState } from "react";
import { Loader2, Download, Maximize2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { CursorDrivenParticleTypography } from "@/components/ui/cursor-driven-particles-typography";
import PixelDotsLoader from "@/components/ui/pixel-dots-loader";

export interface GeminiImageGeneratorCardProps {
  prompt?: string;
  status: "generating" | "completed" | "failed";
  imageUrl?: string;
  errorMessage?: string;
  onImageClick?: (url: string) => void;
  onRetry?: () => void;
}

export const GeminiImageGeneratorCard: React.FC<GeminiImageGeneratorCardProps> = ({
  prompt = "Mini AI",
  status,
  imageUrl,
  errorMessage,
  onImageClick,
  onRetry,
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!imageUrl) return;
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = `miniai-${Date.now()}.png`;
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("Görsel indiriliyor...");
  };

  // Parçacık yazısı için kısa kelime / etiket
  const displayParticleText = prompt && prompt.trim().length > 0 && prompt.length <= 14 
    ? prompt.trim() 
    : "Mini AI";

  return (
    <div className="my-2.5 max-w-sm sm:max-w-md w-full bg-white dark:bg-zinc-900 border border-neutral-200 dark:border-zinc-800 rounded-3xl p-2.5 sm:p-3 shadow-md transition-all select-none">
      {/* 1. KURSÖRLE ETKİLEŞİMLİ PARÇACIKLI YAZI ANİMASYONU */}
      {status === "generating" && (
        <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-neutral-50/50 dark:bg-zinc-850/50 border border-neutral-200/60 dark:border-zinc-800/60 flex flex-col items-center justify-center gap-2.5 p-2">
          <div className="flex items-center gap-2 z-[1]">
            <PixelDotsLoader className="text-blue-500 dark:text-blue-400" />
            <span className="text-[12px] font-medium text-neutral-500 dark:text-zinc-400 animate-pulse">
              Görsel üretiliyor…
            </span>
          </div>
          <CursorDrivenParticleTypography
            text={displayParticleText}
            fontSize={60}
            particleDensity={4}
            dispersionStrength={18}
            color="#3b82f6"
            className="w-full h-full min-h-0 flex-1 bg-transparent"
          />
        </div>
      )}

      {/* 2. TAMAMLANDI / FOTOĞRAF GÖSTERİMİ */}
      {status === "completed" && imageUrl && (
        <div className="space-y-2.5">
          <div 
            onClick={() => onImageClick?.(imageUrl)}
            className="relative aspect-square w-full rounded-2xl overflow-hidden group cursor-pointer bg-neutral-100 dark:bg-zinc-850 border border-neutral-200 dark:border-zinc-800 shadow-xs"
          >
            {!imgLoaded && (
              <div className="absolute inset-0 bg-stone-100 dark:bg-zinc-800 animate-pulse flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-neutral-400 animate-spin" />
              </div>
            )}
            <img
              src={imageUrl}
              alt={prompt}
              onLoad={() => setImgLoaded(true)}
              className={`w-full h-full object-cover transition-opacity duration-300 ${
                imgLoaded ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* Hover / İncele ve İndir Butonları */}
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onImageClick?.(imageUrl);
                }}
                className="p-2 rounded-xl bg-black/60 hover:bg-black/80 text-white backdrop-blur-md transition shadow-sm cursor-pointer"
                title="Tam Boy Gör"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="p-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white backdrop-blur-md transition shadow-sm cursor-pointer"
                title="İndir"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Alt Çubuk: Prompt ve İndirme Butonu */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-neutral-500 dark:text-zinc-400 truncate max-w-[200px]" title={prompt}>
              {prompt}
            </span>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100 active:scale-95 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Görseli İndir</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. HATA DURUMU */}
      {status === "failed" && (
        <div className="aspect-square w-full rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex flex-col items-center justify-center p-6 text-center gap-2.5">
          <AlertCircle className="w-7 h-7 text-rose-500" />
          <h4 className="font-bold text-sm text-rose-800 dark:text-rose-200">
            Görsel Çizilemedi
          </h4>
          <p className="text-xs text-rose-600 dark:text-rose-300 max-w-[240px]">
            {errorMessage || "Sunucu meşgul, lütfen tekrar deneyiniz."}
          </p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-1 px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Tekrar Dene
            </button>
          )}
        </div>
      )}
    </div>
  );
};
