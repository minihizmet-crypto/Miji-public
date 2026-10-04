import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { getTokenState, isTokenUnlimited, formatTokens, TokenState } from "@/lib/tokens";
import { 
  ChevronLeft, 
  UserPlus, 
  Settings as SettingsIcon, 
  ChevronRight, 
  Plus, 
  Zap, 
  Sparkles,
  ShieldCheck,
  CreditCard
} from "lucide-react";

interface WorkspaceSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  credits: any;
  maxCredits?: number;
  planName?: string;
  onOpenSettings: () => void;
  onOpenPricing: () => void;
}

export const WorkspaceSettingsDrawer: React.FC<WorkspaceSettingsDrawerProps> = ({
  open,
  onClose,
  credits,
  maxCredits = 200,
  planName = "DEMO500 Planı",
  onOpenSettings,
  onOpenPricing,
}) => {
  if (!open) return null;

  const [tokenState, setTokenState] = useState<TokenState>(() => getTokenState());
  const [unlimited, setUnlimited] = useState<boolean>(() => isTokenUnlimited());

  useEffect(() => {
    if (!open) return;
    const update = () => { setTokenState(getTokenState()); setUnlimited(isTokenUnlimited()); };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [open]);

  const usedPct = unlimited ? 100 : Math.min(100, Math.max(0, (tokenState.used / tokenState.limit) * 100));

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-950/40 backdrop-blur-[2px] flex justify-start animate-fade-in">
      <div 
        className="w-full max-w-sm h-full bg-white dark:bg-zinc-900 border-r border-neutral-200 dark:border-zinc-800 shadow-2xl flex flex-col p-4 animate-slide-in-left select-none overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Back Button */}
        <div className="pb-3">
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-neutral-200 dark:border-zinc-700 flex items-center justify-center text-neutral-700 dark:text-zinc-300 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Info Card */}
        <div className="flex items-center gap-3 py-2">
          <div className="w-11 h-11 rounded-xl bg-pink-700 text-white font-bold text-lg flex items-center justify-center shadow-xs">
            M
          </div>
          <div>
            <h3 className="font-bold text-base text-neutral-900 dark:text-zinc-100">
              Mini AI Workspace
            </h3>
            <p className="text-xs text-neutral-400 dark:text-zinc-400">
              {planName} • 1 üye
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 mt-4">
          <button
            onClick={() => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText("https://miniai-eta.vercel.app");
              }
              toast.info("Davet linki panoya kopyalandi.");
            }}
            className="w-full py-2.5 px-4 rounded-xl border border-neutral-200 dark:border-zinc-700 flex items-center justify-center gap-2 text-sm font-medium text-neutral-800 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-800 transition shadow-2xs cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-neutral-500" />
            <span>Üye Davet Et</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="w-full py-2.5 px-4 rounded-xl border border-neutral-200 dark:border-zinc-700 flex items-center justify-center gap-2 text-sm font-medium text-neutral-800 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-800 transition shadow-2xs cursor-pointer"
          >
            <SettingsIcon className="w-4 h-4 text-neutral-500" />
            <span>Ayarlar & Profil</span>
          </button>
        </div>

        {/* Token Section */}
        <div className="mt-6 pt-4 border-t border-neutral-100 dark:border-zinc-800 space-y-2.5">
          <div 
            onClick={() => {
              onClose();
              onOpenPricing();
            }}
            className="flex items-center justify-between text-sm font-bold text-neutral-900 dark:text-zinc-100 cursor-pointer hover:text-blue-600 transition"
          >
            <span>Bugün kalan token</span>
            <span className="flex items-center text-xs font-semibold text-neutral-500">
              {unlimited ? "Sınırsız" : `${formatTokens(tokenState.remaining)} token`} <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 bg-neutral-200 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-violet-600 rounded-full transition-all duration-300"
              style={{ width: `${usedPct}%` }}
            />
          </div>

          <p className="text-[11px] text-neutral-400 dark:text-zinc-500 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
            <span>Günlük {formatTokens(tokenState.limit)} token kotası her gece UTC'de yenilenir</span>
          </p>
        </div>

        {/* Spacer */}
        <div className="flex-1 min-h-[40px]" />

        {/* Bottom Section */}
        <div className="space-y-4 pt-4 border-t border-neutral-100 dark:border-zinc-800">
          <button
            onClick={() => toast.info("Yeni calisma alani ozelligi yakinda eklenecek.")}
            className="w-full flex items-center gap-2 text-sm font-medium text-neutral-800 dark:text-zinc-200 hover:text-neutral-900 transition py-1 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-neutral-500" />
            <span>Yeni çalışma alanı</span>
          </button>

          {/* Turn Pro Banner */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700/60">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span className="text-sm font-bold text-neutral-900 dark:text-zinc-100">
                Pro'ya Geç
              </span>
            </div>
            <button
              onClick={() => {
                onClose();
                onOpenPricing();
              }}
              className="px-3.5 py-1.5 bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800 rounded-xl text-xs font-bold hover:bg-purple-200 transition shadow-2xs cursor-pointer"
            >
              Yükselt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
