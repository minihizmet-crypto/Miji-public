import React, { useState } from "react";
import { Loader2, Download, AlertCircle, Video } from "lucide-react";
import { toast } from "sonner";
import { CursorDrivenParticleTypography } from "@/components/ui/cursor-driven-particles-typography";
import PixelDotsLoader from "@/components/ui/pixel-dots-loader";

export interface NvidiaVideoGeneratorCardProps {
  prompt?: string;
  status: "generating" | "completed" | "failed";
  videoUrl?: string;
  errorMessage?: string;
}

export const NvidiaVideoGeneratorCard: React.FC<NvidiaVideoGeneratorCardProps> = ({
  prompt = "Mini AI Video",
  status,
  videoUrl,
  errorMessage,
}) => {
  const [videoLoaded, setVideoLoaded] = useState(false);
  const displayParticleText = prompt.trim().length > 0 && prompt.length <= 14 ? prompt.trim() : "Mini AI";

  const handleDownload = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!videoUrl) return;
    const anchor = document.createElement("a");
    anchor.href = videoUrl;
    anchor.download = `miniai-video-${Date.now()}.mp4`;
    anchor.target = "_blank";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    toast.success("Video indiriliyor...");
  };

  return (
    <div className="my-2.5 max-w-sm sm:max-w-md w-full bg-white dark:bg-zinc-900 border border-neutral-200 dark:border-zinc-800 rounded-3xl p-2.5 sm:p-3 shadow-md transition-all select-none">
      {status === "generating" && (
        <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-neutral-50/50 dark:bg-zinc-850/50 border border-neutral-200/60 dark:border-zinc-800/60 flex items-center justify-center p-2">
          <PixelDotsLoader className="absolute top-3 left-1/2 -translate-x-1/2 z-[1] text-blue-500 dark:text-blue-400" />
          <CursorDrivenParticleTypography
            text={displayParticleText}
            fontSize={90}
            particleDensity={4}
            dispersionStrength={18}
            color="#3b82f6"
            className="w-full h-full min-h-0 bg-transparent"
          />
        </div>
      )}

      {status === "completed" && videoUrl && (
        <div className="space-y-2.5">
          <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-neutral-100 dark:bg-zinc-850 border border-neutral-200 dark:border-zinc-800 shadow-xs">
            {!videoLoaded && (
              <div className="absolute inset-0 bg-stone-100 dark:bg-zinc-800 animate-pulse flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-neutral-400 animate-spin" />
              </div>
            )}
            <video
              src={videoUrl}
              controls
              autoPlay
              muted
              loop
              playsInline
              onLoadedData={() => setVideoLoaded(true)}
              className={`w-full h-full object-cover transition-opacity duration-300 ${videoLoaded ? "opacity-100" : "opacity-0"}`}
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-zinc-400 truncate max-w-[200px]" title={prompt}>
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{prompt}</span>
            </span>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-100 active:scale-95 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Videoyu İndir</span>
            </button>
          </div>
        </div>
      )}

      {status === "failed" && (
        <div className="aspect-video w-full rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex flex-col items-center justify-center p-6 text-center gap-2.5">
          <AlertCircle className="w-7 h-7 text-rose-500" />
          <h4 className="font-bold text-sm text-rose-800 dark:text-rose-200">Video oluşturulamadı</h4>
          <p className="text-xs text-rose-600 dark:text-rose-300 max-w-[240px]">{errorMessage || "Sunucu meşgul, lütfen tekrar deneyiniz."}</p>
        </div>
      )}
    </div>
  );
};

export default NvidiaVideoGeneratorCard;
