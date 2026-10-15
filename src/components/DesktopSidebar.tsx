import React, { useMemo, useRef, useState } from "react";
import { Download, PanelLeft, Search, Settings, SquarePen, Trash2, X } from "lucide-react";

/**
 * Masaüstü (md+) için kalıcı sol menü — Gemini tarzı.
 * Açık: 272px (etiketler + sohbet listesi). Kapalı: 56px (yalnızca ikonlar).
 * Yalnızca görünüm katmanıdır; tüm eylemler Index sayfasından gelir.
 */
interface DesktopSidebarProps {
  open: boolean;
  onToggle: () => void;
  historyList: any[];
  onSelectProject: (project: any) => void;
  onNewProject: () => void;
  onDeleteProject: (id: string, e: React.MouseEvent) => void;
  onOpenDownloads: () => void;
  onOpenWorkspaceSettings: () => void;
  onOpenUserProfile: () => void;
  userAvatar?: string;
  userName?: string;
}

export const SIDEBAR_OPEN_PX = 272;
export const SIDEBAR_CLOSED_PX = 56;

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  open,
  onToggle,
  historyList,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  onOpenDownloads,
  onOpenWorkspaceSettings,
  onOpenUserProfile,
  userAvatar = "/mini-avatar.png",
  userName = "Mini AI",
}) => {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return historyList;
    return historyList.filter((item) =>
      (item.projectName || item.prompt || "").toLowerCase().includes(q)
    );
  }, [historyList, query]);

  const startSearch = () => {
    if (!open) onToggle();
    setSearching(true);
    setTimeout(() => searchRef.current?.focus(), 50);
  };

  const iconBtn =
    "flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f] transition";

  return (
    <aside
      className="mini-sidebar fixed left-0 top-0 bottom-0 z-30 hidden md:flex flex-col border-r border-stone-200/70 bg-[#f3efea] text-stone-800 dark:border-[#2c2d30] dark:bg-[#1a1b1d] dark:text-[#e8eaed] transition-[width] duration-200"
      style={{ width: open ? SIDEBAR_OPEN_PX : SIDEBAR_CLOSED_PX }}
      aria-label="Kenar menü"
    >
      {/* Üst: logo + arama + aç/kapat */}
      <div className={`flex items-center ${open ? "justify-between px-3" : "flex-col gap-1 px-0"} pt-3 pb-2`}>
        <div className={`flex items-center gap-2.5 ${open ? "" : "justify-center"}`}>
          <img src="/mini-mark.svg" alt="Mini" className="h-8 w-8 shrink-0" draggable={false} />
          {open && <span className="text-[19px] font-medium tracking-tight">Mini</span>}
        </div>
        <div className={`flex items-center ${open ? "gap-0.5" : "flex-col mt-1"}`}>
          {open && (
            <button className={iconBtn} onClick={startSearch} title="Sohbetlerde ara" aria-label="Sohbetlerde ara">
              <Search className="h-[18px] w-[18px]" />
            </button>
          )}
          <button
            className={`${iconBtn} ${open ? "bg-stone-200/70 dark:bg-[#2b2c2f]" : ""}`}
            onClick={onToggle}
            title={open ? "Menüyü daralt" : "Menüyü aç"}
            aria-label={open ? "Menüyü daralt" : "Menüyü aç"}
          >
            <PanelLeft className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {/* Arama kutusu */}
      {open && searching && (
        <div className="px-3 pb-2">
          <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-sm dark:bg-[#0e0f11]">
            <Search className="h-4 w-4 shrink-0 text-stone-400" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Sohbetlerde ara"
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-stone-400"
            />
            <button
              onClick={() => {
                setQuery("");
                setSearching(false);
              }}
              aria-label="Aramayı kapat"
              className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Ana eylemler */}
      <nav className={`flex flex-col gap-0.5 ${open ? "px-2" : "items-center px-0 pt-1"}`}>
        <SideItem open={open} onClick={onNewProject} label="Yeni sohbet" active icon={<SquarePen className="h-[18px] w-[18px]" />} />
        {!open && <SideItem open={open} onClick={startSearch} label="Ara" icon={<Search className="h-[18px] w-[18px]" />} />}
        <SideItem open={open} onClick={onOpenDownloads} label="Mini'yi indir" icon={<Download className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={onOpenWorkspaceSettings} label="Çalışma alanı" icon={<Settings className="h-[18px] w-[18px]" />} />
      </nav>

      {/* Sohbet listesi (yalnızca açıkken) */}
      {open && (
        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <div className="px-5 pb-1.5 text-[13px] text-stone-500 dark:text-[#9aa0a6]">Sohbetler</div>
          <div className="mini-sidebar-list min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {filtered.length === 0 && (
              <p className="px-3 py-3 text-[13px] text-stone-400 dark:text-[#80868b]">
                {historyList.length === 0 ? "Henüz sohbet yok." : "Sonuç bulunamadı."}
              </p>
            )}
            {filtered.map((item) => {
              const title = item.projectName || item.prompt || "Yeni sohbet";
              return (
                <div
                  key={item.id}
                  onClick={() => onSelectProject(item)}
                  className="group flex h-9 cursor-pointer items-center justify-between gap-1 rounded-full px-3 text-[14px] font-medium text-stone-700 hover:bg-stone-200/70 dark:text-[#e8eaed] dark:hover:bg-[#2b2c2f]"
                  title={title}
                >
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteProject(item.id, e);
                    }}
                    aria-label="Sohbeti sil"
                    title="Sil"
                    className="hidden shrink-0 rounded-full p-1.5 text-stone-400 hover:bg-stone-300/60 hover:text-red-500 group-hover:block dark:hover:bg-[#3a3b3f]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Alt: profil */}
      <div className={`mt-auto flex items-center ${open ? "justify-between px-3" : "flex-col gap-2"} pb-3 pt-2`}>
        <button
          onClick={onOpenUserProfile}
          className="flex min-w-0 items-center gap-2.5 rounded-full p-1 pr-2 hover:bg-stone-200/70 dark:hover:bg-[#2b2c2f] transition"
          title="Profil"
          aria-label="Profil"
        >
          <img
            src={userAvatar}
            alt=""
            className="h-8 w-8 shrink-0 rounded-full object-cover"
            onError={(e) => {
              e.currentTarget.src = "/mini-avatar.png";
            }}
          />
          {open && <span className="truncate text-[14px] font-medium">{userName}</span>}
        </button>
        {open && (
          <button className={iconBtn} onClick={onOpenWorkspaceSettings} title="Ayarlar" aria-label="Ayarlar">
            <Settings className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>
    </aside>
  );
};

const SideItem: React.FC<{
  open: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
}> = ({ open, onClick, label, icon, active }) => {
  if (!open) {
    return (
      <button
        onClick={onClick}
        title={label}
        aria-label={label}
        className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
          active
            ? "bg-white text-stone-900 dark:bg-[#0e0f11] dark:text-[#e8eaed]"
            : "text-stone-600 hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"
        }`}
      >
        {icon}
      </button>
    );
  }
  return (
    <button
      onClick={onClick}
      className={`flex h-10 w-full items-center gap-4 rounded-full px-3 text-left text-[14px] font-medium transition ${
        active
          ? "bg-white text-stone-900 dark:bg-[#0e0f11] dark:text-[#e8eaed]"
          : "text-stone-700 hover:bg-stone-200/70 dark:text-[#e8eaed] dark:hover:bg-[#2b2c2f]"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

export default DesktopSidebar;
