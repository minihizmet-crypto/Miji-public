import React from "react";
import { 
  Inbox, 
  Bell, 
  User, 
  Share2, 
  HelpCircle, 
  BookOpen, 
  Moon, 
  Sun, 
  Users, 
  LogOut,
  ChevronRight,
  X
} from "lucide-react";
import { toast } from "sonner";

interface UserProfileMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  user: any;
  onOpenSettings: () => void;
  onOpenFeaturesGuide: () => void;
  onToggleTheme: () => void;
  theme: "light" | "dark";
  onSignOut: () => void;
}

export const UserProfileMenuDrawer: React.FC<UserProfileMenuDrawerProps> = ({
  open,
  onClose,
  user,
  onOpenSettings,
  onOpenFeaturesGuide,
  onToggleTheme,
  theme,
  onSignOut
}) => {
  if (!open) return null;

  const isGuest = localStorage.getItem("mini_ai_guest_mode") === "1" || !user;
  const displayName = user?.name || user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : (isGuest ? "Misafir" : "Mini Kullanıcı"));
  const displayEmail = user?.email || (isGuest ? "Misafir Kullanıcı (Kayıtsız)" : "Hesap Bağlı Değil");
  const avatarSrc = user?.avatar || user?.user_metadata?.avatar_url || "/mini-avatar.png";

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-950/40 backdrop-blur-[2px] flex justify-start animate-fade-in">
      <div 
        className="w-full max-w-sm h-full bg-white dark:bg-zinc-900 border-r border-neutral-200 dark:border-zinc-800 shadow-2xl flex flex-col p-4 animate-slide-in-left select-none overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Button */}
        <div className="flex items-center justify-end pb-1">
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-neutral-100 dark:hover:bg-zinc-800 flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-zinc-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* User Header Matching 002.png */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-neutral-100 dark:border-zinc-800">
          <div className="w-11 h-11 rounded-full border border-neutral-200 dark:border-zinc-700 overflow-hidden bg-neutral-100 shrink-0 shadow-2xs">
            <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "/mini-avatar.png"; }} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-base text-neutral-900 dark:text-zinc-100 truncate">
              {displayName}
            </h3>
            <p className="text-xs text-neutral-400 dark:text-zinc-400 truncate">
              {displayEmail}
            </p>
          </div>
        </div>

        {/* Menu Items List */}
        <div className="py-2 space-y-1 text-sm font-medium text-neutral-800 dark:text-zinc-200">
          {/* Gelen Kutusu */}
          <button
            onClick={() => {
              toast.info("Gelen kutunuzda yeni mesaj bulunmuyor.");
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Inbox className="w-4 h-4 text-neutral-500" />
              <span>Gelen Kutusu</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          {/* Yenilikler */}
          <button
            onClick={() => {
              onClose();
              onOpenFeaturesGuide();
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-neutral-500" />
              <span>Yenilikler</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          <div className="my-2 border-t border-neutral-100 dark:border-zinc-800" />

          {/* Profil */}
          <button
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <User className="w-4 h-4 text-neutral-500" />
            <span>Profil</span>
          </button>

          {/* Bağlantılar & Entegrasyonlar */}
          <button
            onClick={() => {
              toast.success("Supabase, GitHub ve Vercel bağlantıları aktif.");
            }}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-neutral-500" />
            <span>Bağlantılar & Entegrasyonlar</span>
          </button>

          {/* Destek */}
          <button
            onClick={() => {
              window.open("mailto:minihizmet@gmail.com", "_blank");
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <HelpCircle className="w-4 h-4 text-neutral-500" />
              <span>Destek & Yardım</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          {/* Dokümantasyon */}
          <button
            onClick={() => {
              window.open("https://github.com/stackblitz/bolt.new", "_blank");
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="w-4 h-4 text-neutral-500" />
              <span>Dokümantasyon</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          {/* Görünüm */}
          <button
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              {theme === "dark" ? <Moon className="w-4 h-4 text-neutral-500" /> : <Sun className="w-4 h-4 text-neutral-500" />}
              <span>Görünüm ({theme === "dark" ? "Koyu Tema" : "Açık Tema"})</span>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400" />
          </button>

          {/* Topluluk */}
          <button
            onClick={() => {
              window.open("https://discord.gg", "_blank");
            }}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800/80 transition text-left cursor-pointer"
          >
            <Users className="w-4 h-4 text-neutral-500" />
            <span>Topluluk</span>
          </button>

          <div className="my-2 border-t border-neutral-100 dark:border-zinc-800" />

          {/* Çıkış Yap */}
          <button
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition text-left cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </div>
    </div>
  );
};
