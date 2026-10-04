import React, { useState, useEffect } from "react";
import { 
  X, 
  User, 
  Zap, 
  Moon, 
  Sun, 
  Brain, 
  ShieldCheck, 
  Check, 
  Copy, 
  CreditCard,
  Sparkles,
  RefreshCw
} from "lucide-react";
import { toast } from "sonner";
import { setUnlimited, addCredits, setCustomDailyCredits } from "../lib/credits";
import { getTokenState, isTokenUnlimited, formatTokens, formatCountdown, getMsUntilTokenReset, TokenState } from "@/lib/tokens";
import { getUserMemory, setUserMemory } from "@/lib/memory";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  user: any;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenPricing?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  user,
  theme,
  onToggleTheme,
  onOpenPricing,
}) => {
  const [activeTab, setActiveTab] = useState<"profile" | "credits" | "appearance" | "memory">("profile");
  const [promoCode, setPromoCode] = useState("");
  const [memoryText, setMemoryText] = useState<string>(() => getUserMemory(user) || "Kullanıcı web geliştirme ve hızlı prototipleme projeleri üzerinde çalışıyor.");
  // Eski kredi sayacının canlı geri sayım versiyonunu token sistemine bağla
  const [tokenInfo, setTokenInfo] = useState<TokenState>(() => getTokenState());
  const [resetMs, setResetMs] = useState<number>(() => getMsUntilTokenReset());

  useEffect(() => {
    if (!open) return;
    const update = () => { setTokenInfo(getTokenState()); setResetMs(getMsUntilTokenReset()); };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [open]);

  if (!open) return null;

  const isGuest = localStorage.getItem("mini_ai_guest_mode") === "1" || !user;
  const displayName = user?.name || user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : (isGuest ? "Misafir Kullanıcı" : "Mini Kullanıcı"));
  const displayEmail = user?.email || (isGuest ? "Misafir Girişi (Hesapsız)" : "Hesap Bağlı");
  const planName = localStorage.getItem("mini_ai_plan_name") || "Mini AI Token Planı";
  const tokenUnlimited = isTokenUnlimited();

  const handleApplyPromo = () => {
    const code = promoCode.trim().toUpperCase();
    if (!code) return;
    if (code === "DEMO500" || code === "PRO200") {
      setCustomDailyCredits(200);
      localStorage.setItem("mini_ai_plan_name", "DEMO500 Pro Planı");
      toast.success("DEMO500 kuponu başarıyla uygulandı! Günlük 200 kredi tanımlandı.");
      setPromoCode("");
    } else if (code === "UNLIMITED" || code === "VIP") {
      setUnlimited(true);
      localStorage.setItem("mini_ai_plan_name", "Sınırsız VIP Planı");
      toast.success("Sınırsız VIP planı aktif edildi.");
      setPromoCode("");
    } else {
      toast.error("Geçersiz kupon kodu.");
    }
  };

  const handleSaveMemory = () => {
    setUserMemory(user, memoryText.trim());
    toast.success("Kalıcı Hafıza güncellendi.");
  };

  return (
    <div className="fixed inset-0 z-[999999] bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in select-text">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-neutral-200 dark:border-zinc-800 rounded-[28px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 flex items-center justify-center font-bold text-sm">
              M
            </div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-zinc-100">
              Mini AI Ayarları
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-neutral-100 dark:hover:bg-zinc-800 flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-zinc-200 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-neutral-100 dark:border-zinc-800 overflow-x-auto no-scrollbar">
          {[
            { id: "profile", label: "Profil & Hesap", icon: User },
            { id: "credits", label: "Token & Plan", icon: Zap },
            { id: "appearance", label: "Görünüm", icon: Moon },
            { id: "memory", label: "Kalıcı Hafıza", icon: Brain },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs font-semibold border-b-2 transition cursor-pointer shrink-0 ${
                  active 
                    ? "border-neutral-900 dark:border-white text-neutral-900 dark:text-white" 
                    : "border-transparent text-neutral-400 hover:text-neutral-700 dark:hover:text-zinc-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-sm text-neutral-800 dark:text-zinc-200">
          {/* 1. Profil & Hesap */}
          {activeTab === "profile" && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700/60">
                <div className="w-14 h-14 rounded-full border border-neutral-200 dark:border-zinc-700 overflow-hidden bg-white dark:bg-zinc-800 flex items-center justify-center text-lg font-bold">
                  {user?.avatar || user?.user_metadata?.avatar_url ? (
                    <img src={user.avatar || user.user_metadata?.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span>{displayName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-base text-neutral-900 dark:text-zinc-100 truncate">
                    {displayName}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-zinc-400 truncate">
                    {displayEmail}
                  </p>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    {planName}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-neutral-500 dark:text-zinc-400">
                <p>Oturum Durumu: {isGuest ? "Misafir Modu (Yerel Depolama)" : "Google / Supabase Girişi Yapıldı"}</p>
                <p>Çalışma Alanı: Mini AI Workspace</p>
              </div>
            </div>
          )}

          {/* 2. Krediler & Plan */}
          {activeTab === "credits" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-900 dark:text-zinc-100">Günlük Token Sayaç</span>
                  <span className="font-bold text-sm text-violet-600 dark:text-violet-400">
                    {tokenUnlimited ? "Sınırsız Token" : `${formatTokens(tokenInfo.remaining)} token kaldı`}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-neutral-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-violet-600 rounded-full transition-all duration-300"
                    style={{ width: `${tokenUnlimited ? 100 : Math.min(100, (tokenInfo.used / tokenInfo.limit) * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-zinc-300">
                  <span>Kullanılan</span>
                  <span className="font-mono">{formatTokens(tokenInfo.used)} / {formatTokens(tokenInfo.limit)} token</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-white/70 dark:bg-zinc-950/50 border border-neutral-200 dark:border-zinc-700 px-3 py-2 text-xs">
                  <span className="flex items-center gap-1.5 text-neutral-500 dark:text-zinc-400">
                    <RefreshCw className="w-3.5 h-3.5 text-violet-500 animate-spin" />
                    Yenilenmeye kalan:
                  </span>
                  <span className="font-mono font-bold text-violet-600 dark:text-violet-400 tabular-nums">{formatCountdown(resetMs)}</span>
                </div>
                <p className="text-xs text-neutral-400 dark:text-zinc-400">
                  🌙 Gece saat 00.00'da (UTC) 50M token hakkın otomatik yenilenir.
                </p>
              </div>

              {/* Promo Code Input */}
              <div className="space-y-2 pt-2">
                <label className="text-xs font-semibold text-neutral-700 dark:text-zinc-300">
                  Promosyon / Kupon Kodu Gir:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Örn: DEMO500"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-mono outline-none focus:border-blue-500 uppercase"
                  />
                  <button
                    onClick={handleApplyPromo}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-neutral-900 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Uygula
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. Görünüm */}
          {activeTab === "appearance" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-neutral-50 dark:bg-zinc-800/60 border border-neutral-200 dark:border-zinc-700/60">
                <div className="flex items-center gap-3">
                  {theme === "dark" ? <Moon className="w-5 h-5 text-neutral-700 dark:text-zinc-300" /> : <Sun className="w-5 h-5 text-neutral-700 dark:text-zinc-300" />}
                  <div>
                    <h4 className="font-bold text-neutral-900 dark:text-zinc-100">Tema Modu</h4>
                    <p className="text-xs text-neutral-400">Şu an: {theme === "dark" ? "Koyu Tema" : "Açık Tema"}</p>
                  </div>
                </div>
                <button
                  onClick={onToggleTheme}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold hover:bg-neutral-100 dark:hover:bg-zinc-700 transition cursor-pointer"
                >
                  {theme === "dark" ? "Açık Mod'a Geç" : "Koyu Mod'a Geç"}
                </button>
              </div>
            </div>
          )}

          {/* 4. Kalıcı Hafıza */}
          {activeTab === "memory" && (
            <div className="space-y-3">
              <label className="text-xs font-semibold text-neutral-700 dark:text-zinc-300">
                Yapay Zekanın Sizin Hakkınızda Bildiği Kalıcı Notlar:
              </label>
              <textarea
                value={memoryText}
                onChange={(e) => setMemoryText(e.target.value)}
                rows={4}
                className="w-full p-3.5 rounded-2xl border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs leading-relaxed outline-none focus:border-blue-500 font-sans resize-none"
                placeholder="Örn: Kullanıcı Türkçe yanıtları tercih eder, kodları Tailwind CSS ile ister..."
              />
              <button
                onClick={handleSaveMemory}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-100 dark:text-neutral-900 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Hafızayı Kaydet
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
