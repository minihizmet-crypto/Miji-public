"use client";

import { useState, useEffect } from "react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuItem, DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import {
  User, Settings, LogOut, Mail, Coins, KeyRound, Sparkles,
  Edit3, Moon, Sun, Trash2, Bell, BellOff, History, Eraser, Save,
  Clock, Info, ShieldCheck, CheckCircle2
} from "lucide-react";
import { toast } from "sonner";
import { notificationsEnabled, enableNotifications, disableNotifications } from "@/lib/Notifications";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getTokenState, isTokenUnlimited, formatTokens, TokenState } from "@/lib/tokens";
import { getMemoryKey } from "@/lib/memory";

interface UserProfilePopoverProps {
  user: any;
  isGuest: boolean;
  credits: { count: number; max: number; unlimited?: boolean; isDemo?: boolean };
  onSignOut: () => void;
  onOpenPricing?: () => void;
  onOpenApiKeys?: () => void;
  onNameUpdated?: (newName: string) => void;
  onThemeUpdated?: (theme: "light" | "dark") => void;
}

export default function UserProfilePopover({
  user,
  isGuest,
  credits: initialCredits,
  onSignOut,
  onOpenPricing,
  onOpenApiKeys,
  onNameUpdated,
  onThemeUpdated,
}: UserProfilePopoverProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingName, setEditingName] = useState(
    user?.name || user?.user_metadata?.full_name || localStorage.getItem("mini_ai_user_name") || (isGuest ? "Misafir Kullanıcı" : "Mini AI Kullanıcısı")
  );
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("mini_theme") === "dark");
  const [notifEnabled, setNotifEnabled] = useState(() => notificationsEnabled());
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem("mini_sound_enabled") !== "0");

  // Canlı token kullanımı (saniye saniye)
  const [liveTokens, setLiveTokens] = useState<TokenState>(() => getTokenState());
  const unlimited = isTokenUnlimited();

  useEffect(() => {
    const update = () => setLiveTokens(getTokenState());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  const userName = user?.name || user?.user_metadata?.full_name || (typeof window !== "undefined" ? localStorage.getItem("mini_ai_user_name") : null) || (isGuest ? "Misafir Kullanıcı" : "Mini AI Kullanıcısı");
  const userEmail = user?.email || (isGuest ? "misafir@miniai.local" : "—");
  const isAdmin = typeof window !== "undefined" && (
    localStorage.getItem("mini_is_admin_user") === "1" || 
    localStorage.getItem("mini_promo_unlimited") === "1" ||
    localStorage.getItem("mini_ai_user_name") === "Ahmet Avcı" ||
    user?.name === "Ahmet Avcı" ||
    userName === "Ahmet Avcı"
  );
  const userRole = isAdmin ? "👑 Kurucu & Admin" : (unlimited ? "PRO Kullanıcı" : "Günlük 50M token");
  const userAvatar = user?.avatar || user?.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(userName)}`;

  const handleToggleDarkMode = (on: boolean) => {
    const next = on ? "dark" : "light";
    setDarkMode(on);
    localStorage.setItem("mini_theme", next);
    document.documentElement.classList.toggle("dark", on);
    onThemeUpdated?.(next);
    toast.success(on ? "Karanlık mod açıldı": "Aydınlık mod açıldı");
  };

  const handleToggleNotif = async (on: boolean) => {
    if (!on) {
      disableNotifications();
      setNotifEnabled(false);
      toast("Bildirimler kapatıldı");
      return;
    }
    const ok = await enableNotifications();
    setNotifEnabled(ok);
    if (ok) toast.success("Bildirimler açıldı");
    else toast.error("Bildirim izni verilmedi. Tarayıcı ayarlarından izin verebilirsin.");
  };

  const handleToggleSound = (on: boolean) => {
    setSoundEnabled(on);
    localStorage.setItem("mini_sound_enabled", on ? "1" : "0");
    toast.success(on ? "Sesler açıldı": "Sesler kapatıldı");
  };

  const handleClearHistory = () => {
    const keys = Object.keys(localStorage).filter(k =>
      k.startsWith("mini_ai_history") || k.startsWith("mini_ai_conv_")
    );
    keys.forEach(k => localStorage.removeItem(k));
    toast.success("Sohbet geçmişi silindi");
    setTimeout(() => window.location.reload(), 800);
  };

  const handleClearMemory = () => {
    localStorage.removeItem(getMemoryKey(user));
    toast.success("AI belleği temizlendi. Yapay zeka sizi artık hatırlamayacak.");
  };

  const handleSaveProfile = () => {
    if (!editingName.trim()) {
      toast.error("İsim boş bırakılamaz");
      return;
    }
    const cleanName = editingName.trim();
    localStorage.setItem("mini_ai_user_name", cleanName);
    onNameUpdated?.(cleanName);
    setSettingsOpen(false);
    setTimeout(() => {
      document.body.style.pointerEvents = "";
      document.body.style.overflow = "";
    }, 150);
    toast.success("İsim güncellendi!");
  };

  return (
    <>
      <DropdownMenu open={popoverOpen} onOpenChange={setPopoverOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Profil"
            className="relative inline-flex items-center justify-center rounded-full border border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 p-0.5 text-stone-700 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
          >
            <img
              src={userAvatar}
              alt={userName}
              className="h-8 w-8 rounded-full object-cover bg-stone-200 dark:bg-stone-700"
            />
            <div
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-stone-900 bg-emerald-500"
              title="Çevrimiçi"
            />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="z-[9999] w-72 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1.5 text-stone-800 dark:text-stone-200 shadow-2xl font-sans"
        >
          {/* Header — Kullanıcı Bilgisi */}
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 font-sans">
            <div className="relative shrink-0">
              <img
                src={userAvatar}
                alt={userName}
                className="h-10 w-10 rounded-full object-cover bg-stone-200 dark:bg-stone-800 border border-stone-300 dark:border-stone-700"
              />
            </div>
            <div className="flex-1 min-w-0">
              <span className="block font-bold text-sm text-stone-900 dark:text-stone-100 truncate">{userName}</span>
              <span className="block text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {userEmail !== "—" ? userEmail : "Kayıtlı Profil"}
              </span>
              <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                <Coins className="w-3 h-3" />
                {unlimited ? "∞ Sınırsız" : `Bugün ${formatTokens(liveTokens.remaining)} token`}
              </span>
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator className="my-1 bg-stone-200 dark:bg-stone-800" />

          {/* Hesap / Planlar */}
          <DropdownMenuGroup>
            {onOpenPricing && (
              <DropdownMenuItem
                onSelect={(e) => { e.preventDefault(); setPopoverOpen(false); onOpenPricing(); }}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold focus:bg-stone-100 dark:focus:bg-stone-800"
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                Planlar (Yakında)
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onSelect={(e) => { e.preventDefault(); setPopoverOpen(false); setSettingsOpen(true); }}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold focus:bg-stone-100 dark:focus:bg-stone-800"
            >
              <Settings className="h-4 w-4 text-stone-500" />
              Profil & Ayarlar
            </DropdownMenuItem>
            {onOpenApiKeys && (
              <DropdownMenuItem
                onSelect={(e) => { e.preventDefault(); setPopoverOpen(false); onOpenApiKeys(); }}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold focus:bg-stone-100 dark:focus:bg-stone-800"
              >
                <KeyRound className="h-4 w-4 text-stone-500" />
                API Anahtarlarım
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>

          <DropdownMenuSeparator className="my-1 bg-stone-200 dark:bg-stone-800" />

          {/* Diğer */}
          <DropdownMenuGroup>
            <DropdownMenuItem
              onSelect={() => { window.open("https://miniai-eta.vercel.app", "_blank"); }}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold focus:bg-stone-100 dark:focus:bg-stone-800"
            >
              <Info className="h-4 w-4 text-stone-500" />
              Destek
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator className="my-1 bg-stone-200 dark:bg-stone-800" />

          <DropdownMenuItem
            onSelect={(e) => { e.preventDefault(); setPopoverOpen(false); onSignOut(); }}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 focus:bg-rose-50 dark:focus:bg-rose-950/30"
          >
            <LogOut className="h-4 w-4" />
            Çıkış Yap
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Settings Modal */}
      <Dialog
        open={settingsOpen}
        onOpenChange={(open) => {
          setSettingsOpen(open);
          if (!open) {
            setTimeout(() => {
              document.body.style.pointerEvents = "";
              document.body.style.overflow = "";
            }, 100);
          }
        }}
      >
        <DialogContent className="sm:max-w-md bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-2xl font-sans">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Settings className="w-5 h-5 text-stone-500" />
              Profil & Uygulama Ayarları
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2 text-stone-800 dark:text-stone-200">
            {/* ── İsim Düzenleme ── */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">Görünen İsim</label>
              <div className="flex gap-2">
                <Input
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  placeholder="İsminizi yazın..."
                  className="rounded-xl border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 text-xs h-9"
                />
                <Button
                  size="sm"
                  onClick={handleSaveProfile}
                  className="rounded-xl bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 hover:bg-stone-800 text-xs shrink-0 h-9"
                >
                  <Save className="w-3.5 h-3.5 mr-1" /> Kaydet
                </Button>
              </div>
            </div>

            {/* ── Günlük Token Kotası Kartı ── */}
            <div className="p-3.5 rounded-2xl bg-violet-500/10 border border-violet-500/20 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-violet-800 dark:text-violet-300">
                <span className="flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-violet-500" />
                  Günlük Token Limiti
                </span>
                <span className="font-mono">{formatTokens(liveTokens.used)} / {formatTokens(liveTokens.limit)} token</span>
              </div>
              <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-300 bg-white/80 dark:bg-stone-950/80 p-2.5 rounded-xl border border-stone-200 dark:border-stone-800">
                <span className="flex items-center gap-1.5 text-stone-500">
                  <Coins className="w-3.5 h-3.5 text-violet-500" />
                  Bugün kalan:
                </span>
                <span className="font-mono font-bold text-violet-600 dark:text-violet-400">{formatTokens(liveTokens.remaining)} token</span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                🌙 Her gece saat 00.00'da (UTC) 50M token hakkın yenilenir.
              </p>
            </div>

            {/* ── Görünüm Modu ── */}
            <div className="flex items-center justify-between py-2 border-t border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                {darkMode ? <Moon className="w-4 h-4 text-amber-500" /> : <Sun className="w-4 h-4 text-amber-500" />}
                <div>
                  <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">Karanlık Mod</p>
                  <p className="text-[11px] text-stone-400">Arayüz temasını değiştirin</p>
                </div>
              </div>
              <Switch checked={darkMode} onCheckedChange={handleToggleDarkMode} />
            </div>

            {/* ── Bildirimler ── */}
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2.5">
                {notifEnabled ? <Bell className="w-4 h-4 text-blue-500" /> : <BellOff className="w-4 h-4 text-stone-400" />}
                <div>
                  <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">Bildirimler</p>
                  <p className="text-[11px] text-stone-400">Kredi yenileme & günlük hatırlatma</p>
                </div>
              </div>
              <Switch checked={notifEnabled} onCheckedChange={handleToggleNotif} />
            </div>

            {/* ── Ses Efektleri ── */}
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2.5">
                <span className="text-base">{soundEnabled ? "🔊" : "🔇"}</span>
                <div>
                  <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">Ses Efektleri</p>
                  <p className="text-[11px] text-stone-400">Mesaj ve bildirim sesleri</p>
                </div>
              </div>
              <Switch checked={soundEnabled} onCheckedChange={handleToggleSound} />
            </div>

            <hr className="border-stone-200 dark:border-stone-800" />

            {/* ── Veri Yönetimi ── */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Veri Yönetimi</p>

              <button
                type="button"
                onClick={handleClearMemory}
                className="flex w-full items-center gap-2.5 rounded-xl border border-stone-200 dark:border-stone-800 px-3 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              >
                <Eraser className="h-4 w-4 text-orange-500" />
                <div className="text-left flex-1">
                  <p>AI Belleğini Temizle</p>
                  <p className="text-[10px] text-stone-400 font-normal">Yapay zeka sizi tanıma verisini siler</p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleClearHistory}
                className="flex w-full items-center gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
              >
                <Trash2 className="h-4 w-4" />
                <div className="text-left flex-1">
                  <p>Tüm Sohbet Geçmişini Sil</p>
                  <p className="text-[10px] text-rose-400/70 font-normal">Kaydedilmiş tüm konuşmalar silinir</p>
                </div>
              </button>
            </div>

            {/* ── Hesap Bilgisi ── */}
            <div className="rounded-xl bg-stone-50 dark:bg-stone-950/50 border border-stone-200 dark:border-stone-800 p-3 space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <Mail className="w-3.5 h-3.5" />
                <span className="truncate">{userEmail}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span>{unlimited ? "Sınırsız Kredi — PRO Plan" : `Bugün ${formatTokens(liveTokens.remaining)} token — ${userRole}`}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <User className="w-3.5 h-3.5" />
                <span>{isGuest ? "Misafir Oturum" : "Kayıtlı Hesap"}</span>
              </div>
            </div>

          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
