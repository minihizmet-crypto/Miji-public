import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  CalendarClock,
  ChevronRight,
  Download,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  History as HistoryIcon,
  Plug as PlugIcon,
  KeyRound,
  Link2,
  ListFilter,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Palette,
  PanelLeft,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Star,
  Stamp,
  Sun,
  Terminal,
  Trash2,
  Upload,
  UserRound,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";

/**
 * Masaüstü (md+) için kalıcı sol menü — Gemini tarzı.
 * Açık: 272px (bölümler + sohbet listesi). Kapalı: 56px (yalnızca ikonlar).
 * Yalnızca görünüm katmanıdır; gerçek eylemler Index sayfasından gelir.
 * Henüz bağlı olmayan öğeler soluk görünür ve "Yakında" etiketi taşır.
 */
interface DesktopSidebarProps {
  open: boolean;
  onToggle: () => void;
  historyList: any[];
  onSelectProject: (project: any) => void;
  onNewProject: () => void;
  onDeleteProject: (id: string, e: React.MouseEvent) => void;
  onOpenDownloads: () => void;
  onOpenImages: () => void;
  imagesActive?: boolean;
  onOpenCode: () => void;
  onOpenAgentHistory?: () => void;
  onOpenConnectors?: () => void;
  onOpenMinis: () => void;
  onOpenMemoryImport: () => void;
  minisActive?: boolean;
  codeActive?: boolean;
  onOpenWorkspaceSettings: () => void;
  onOpenSettings: () => void;
  onOpenPricing: () => void;
  onOpenContact: () => void;
  onOpenGuide: () => void;
  onOpenApiKeys: () => void;
  onSetTheme: (t: "light" | "dark") => void;
  onSignOut: () => void;
  theme: "light" | "dark";
  userAvatar?: string;
  userName?: string;
  userEmail?: string;
  isGuest?: boolean;
}

export const SIDEBAR_OPEN_PX = 272;
export const SIDEBAR_CLOSED_PX = 56;

const soon = (label: string) => toast(`${label} yakında kullanıma sunulacak`);

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  open,
  onToggle,
  historyList,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  onOpenDownloads,
  onOpenImages,
  imagesActive = false,
  onOpenCode,
  onOpenAgentHistory,
  onOpenConnectors,
  onOpenMinis,
  onOpenMemoryImport,
  minisActive = false,
  codeActive = false,
  onOpenWorkspaceSettings,
  onOpenSettings,
  onOpenPricing,
  onOpenContact,
  onOpenGuide,
  onOpenApiKeys,
  onSetTheme,
  onSignOut,
  theme,
  userAvatar = "/mini-avatar.png",
  userName = "Mini AI",
  userEmail = "",
  isGuest = false,
}) => {
  // Dokunmatik cihazda menü TAM EKRAN açılır (görünen alanı kaplar); bir öğeye dokununca kapanır.
  const coarse = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
  useEffect(() => {
    if (!coarse || !open) return;
    const vv = window.visualViewport;
    const set = () => {
      const r = document.documentElement.style;
      r.setProperty("--mini-vvw", `${vv ? vv.width : window.innerWidth}px`);
      r.setProperty("--mini-vvh", `${vv ? vv.height : window.innerHeight}px`);
      r.setProperty("--mini-vvl", `${vv ? vv.offsetLeft : 0}px`);
      r.setProperty("--mini-vvt", `${vv ? vv.offsetTop : 0}px`);
    };
    set();
    vv?.addEventListener("resize", set);
    vv?.addEventListener("scroll", set);
    return () => {
      vv?.removeEventListener("resize", set);
      vv?.removeEventListener("scroll", set);
    };
  }, [coarse, open]);
  const nav = <A extends any[]>(fn?: (...a: A) => void) => (...a: A) => {
    fn?.(...a);
    if (coarse && open) onToggle();
  };
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [onlyRecent, setOnlyRecent] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) return;
    const close = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
        setThemeOpen(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
        setThemeOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [accountOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = historyList;
    if (q) {
      list = list.filter((item) => (item.projectName || item.prompt || "").toLowerCase().includes(q));
    }
    if (onlyRecent) list = list.slice(0, 10);
    return list;
  }, [historyList, query, onlyRecent]);

  const startSearch = () => {
    if (!open) onToggle();
    setSearching(true);
    setTimeout(() => searchRef.current?.focus(), 50);
  };

  const iconBtn =
    "flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f] transition";

  const closeAccount = () => {
    setAccountOpen(false);
    setThemeOpen(false);
  };
  const run = (fn: () => void) => () => {
    closeAccount();
    fn();
  };

  const avatar = (
    <img
      src={userAvatar}
      alt=""
      className="h-8 w-8 shrink-0 rounded-full object-cover"
      referrerPolicy="no-referrer"
      onError={(e) => {
        e.currentTarget.src = "/mini-avatar.png";
      }}
    />
  );

  return (
    <aside
      data-open={open ? "true" : "false"}
      className="mini-sidebar fixed bottom-0 left-0 top-0 z-30 hidden flex-col border-r border-stone-200/70 bg-[#f3efea] text-stone-800 transition-[width] duration-200 dark:border-[#2c2d30] dark:bg-[#1a1b1d] dark:text-[#e8eaed] md:flex"
      style={{ width: open ? SIDEBAR_OPEN_PX : SIDEBAR_CLOSED_PX }}
      aria-label="Kenar menü"
    >
      {/* Üst: menü düğmesi + logo + arama */}
      <div className={`flex pt-3 pb-2 ${open ? "items-center justify-between px-3" : "flex-col items-center gap-1"}`}>
        {open ? (
          <>
            <div className="flex items-center gap-2.5">
              <img src="/mini-logo.png" alt="Mini" className="h-8 w-8 shrink-0 rounded-full" draggable={false} />
              <span className="text-[19px] font-medium tracking-tight">Mini</span>
            </div>
            <div className="flex items-center gap-0.5">
              <button className={iconBtn} onClick={startSearch} title="Sohbetlerde ara" aria-label="Sohbetlerde ara">
                <Search className="h-[18px] w-[18px]" />
              </button>
              <button className={iconBtn} onClick={onToggle} title="Menüyü daralt" aria-label="Menüyü daralt">
                <PanelLeft className="h-[18px] w-[18px]" />
              </button>
            </div>
          </>
        ) : (
          <>
            <img src="/mini-logo.png" alt="Mini" className="mb-1 h-8 w-8 rounded-full" draggable={false} />
            <button className={iconBtn} onClick={onToggle} title="Menüyü aç" aria-label="Menüyü aç">
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>
            <button className={iconBtn} onClick={startSearch} title="Ara" aria-label="Ara">
              <Search className="h-[18px] w-[18px]" />
            </button>
          </>
        )}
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

      {/* Ana bölümler */}
      <nav className={`flex flex-col gap-0.5 ${open ? "px-2" : "items-center pt-1"}`}>
        <SideItem open={open} onClick={nav(onNewProject)} label="Yeni sohbet" active={!imagesActive && !codeActive && !minisActive} icon={<SquarePen className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={() => soon("Kitaplık")} label="Kitaplık" dim icon={<BookOpen className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenImages)} label="Resimler" active={imagesActive} icon={<ImageIcon className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenAgentHistory)} label="Ajan geçmişi" icon={<HistoryIcon className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenCode)} label="Code" active={codeActive} icon={<Terminal className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenMinis)} label="Mini'ler" active={minisActive} icon={<UserRound className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={() => soon("Planlandı")} label="Planlandı" dim icon={<CalendarClock className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenWorkspaceSettings)} label="Özelleştir" icon={<Wand2 className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenConnectors)} label="Bağlayıcılar" icon={<PlugIcon className="h-[18px] w-[18px]" />} />
        <SideItem open={open} onClick={nav(onOpenDownloads)} label="Mini'yi indir" icon={<Download className="h-[18px] w-[18px]" />} />
      </nav>

      {/* Not defterleri + sohbetler (yalnızca açıkken) */}
      {open && (
        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-5 pb-1 text-[13px] text-stone-500 dark:text-[#9aa0a6]">
            <span>Not defterleri</span>
          </div>
          <div className="px-2">
            <button
              onClick={() => soon("Not defterleri")}
              className="flex h-9 w-full items-center gap-3 rounded-full px-3 text-[14px] text-stone-500 transition hover:bg-stone-200/70 dark:text-[#9aa0a6] dark:hover:bg-[#2b2c2f]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-stone-300/70 text-[15px] leading-none dark:bg-[#3a3b3f]">+</span>
              <span className="flex-1 text-left">Yeni not defteri</span>
              <Tag />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between px-5 pb-1.5 text-[13px] text-stone-500 dark:text-[#9aa0a6]">
            <span>Tümü</span>
            <button
              onClick={() => setOnlyRecent((v) => !v)}
              title={onlyRecent ? "Tüm sohbetleri göster" : "Son 10 sohbeti göster"}
              aria-label="Filtrele"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-stone-200/70 dark:hover:bg-[#2b2c2f] ${
                onlyRecent ? "bg-stone-200/70 text-blue-500 dark:bg-[#2b2c2f]" : ""
              }`}
            >
              <ListFilter className="h-4 w-4" />
            </button>
          </div>
          <div className="mini-sidebar-list min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {filtered.length === 0 && (
              <p className="px-3 py-3 text-[13px] text-stone-400 dark:text-[#80868b]">
                {historyList.length === 0 ? "Henüz sohbet yok." : "Sonuç bulunamadı."}
              </p>
            )}
            {filtered.map((item) => {
              const title = item.title || item.projectName || item.prompt || "Yeni sohbet";
              return (
                <div
                  key={item.id}
                  onClick={nav(() => onSelectProject(item))}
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

      {/* Alt: ayarlar (hesap menüsü) + profil */}
      <div className="relative mt-auto" ref={accountRef}>
        {accountOpen && (
          <div
            role="menu"
            className={`absolute bottom-[62px] z-50 max-h-[calc(100vh-90px)] w-[320px] overflow-y-auto rounded-3xl border border-stone-200 bg-white py-2 text-[14px] text-stone-800 shadow-2xl dark:border-[#3a3b3f] dark:bg-[#2b2c2f] dark:text-[#e8eaed] ${
              open ? "left-3" : "left-2"
            }`}
          >
            <div className="flex items-center gap-3 px-4 pb-2 pt-2">
              {avatar}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{isGuest ? "Misafir" : userName}</p>
                {(userEmail || isGuest) && (
                  <p className="truncate text-[12px] text-stone-500 dark:text-[#9aa0a6]">
                    {isGuest ? "Giriş yapılmadı" : userEmail}
                  </p>
                )}
              </div>
            </div>

            <MenuLabel>Hesap</MenuLabel>
            <MenuItem icon={<Activity />} label="Kullanım sınırları" onClick={run(onOpenPricing)} />
            <MenuItem icon={<Star />} label="Abonelikleri göster" onClick={run(onOpenPricing)} />

            <MenuLabel>Tercihler</MenuLabel>
            <MenuItem icon={<Sparkles />} label="Joy 5.1 hakkında" onClick={() => { window.location.href = "/joy"; }} />
            <MenuItem icon={<Sparkles />} label="Kişisel Zeka" soon onClick={() => soon("Kişisel Zeka")} />
            <MenuItem icon={<SlidersHorizontal />} label="Beceriler" soon onClick={() => soon("Beceriler")} />
            <MenuItem icon={<UserRound />} label="Mini'ler" onClick={run(onOpenMinis)} />
            <MenuItem
              icon={<Palette />}
              label="Tema"
              chevron
              onClick={() => setThemeOpen((v) => !v)}
              expanded={themeOpen}
            />
            {themeOpen && (
              <div className="mx-3 mb-1 mt-0.5 flex gap-2">
                <button
                  onClick={() => onSetTheme("dark")}
                  className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-full text-[13px] transition ${
                    theme === "dark" ? "bg-[#394457] text-white" : "bg-stone-100 hover:bg-stone-200 dark:bg-[#35363a] dark:hover:bg-[#3f4044]"
                  }`}
                >
                  <Moon className="h-4 w-4" /> Koyu
                </button>
                <button
                  onClick={() => onSetTheme("light")}
                  className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-full text-[13px] transition ${
                    theme === "light" ? "bg-blue-100 text-blue-900" : "bg-stone-100 hover:bg-stone-200 dark:bg-[#35363a] dark:hover:bg-[#3f4044]"
                  }`}
                >
                  <Sun className="h-4 w-4" /> Açık
                </button>
              </div>
            )}
            <MenuItem icon={<Stamp />} label="Medya filigranı" chevron soon onClick={() => soon("Medya filigranı")} />
            <MenuItem icon={<Upload />} label="Hafızayı aktarın" onClick={run(onOpenMemoryImport)} />
            <MenuItem icon={<KeyRound />} label="API anahtarları" onClick={run(onOpenApiKeys)} />

            <MenuLabel>Veriler ve gizlilik</MenuLabel>
            <MenuItem icon={<Link2 />} label="Herkese açık bağlantılarınız" soon onClick={() => soon("Herkese açık bağlantılar")} />
            <MenuItem icon={<MessageSquare />} label="Geri bildirim gönder" onClick={run(onOpenContact)} />
            <MenuItem icon={<HelpCircle />} label="Yardım" chevron onClick={run(onOpenGuide)} />
            <MenuItem icon={<MapPin />} label="Konum" chevron soon onClick={() => soon("Konum")} />
            <MenuItem icon={<FileText />} label="Etkinlik" soon onClick={() => soon("Etkinlik")} />

            <div className="my-1.5 h-px bg-stone-200 dark:bg-[#3a3b3f]" />
            <MenuItem icon={<Settings />} label="Ayarlar" onClick={run(onOpenSettings)} />
            <MenuItem icon={<LogOut />} label={isGuest ? "Giriş yap" : "Çıkış yap"} onClick={run(onSignOut)} />
          </div>
        )}

        <div className={`flex pb-3 pt-2 ${open ? "items-center justify-between px-3" : "flex-col items-center gap-2"}`}>
          <button
            className={`${iconBtn} ${accountOpen ? "bg-stone-200/70 dark:bg-[#2b2c2f]" : ""}`}
            onClick={() => setAccountOpen((v) => !v)}
            title="Ayarlar ve yardım"
            aria-label="Ayarlar ve yardım"
            aria-haspopup="menu"
            aria-expanded={accountOpen}
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>
          <button
            onClick={() => setAccountOpen((v) => !v)}
            className="flex min-w-0 items-center gap-2.5 rounded-full p-1 transition hover:bg-stone-200/70 dark:hover:bg-[#2b2c2f]"
            title={isGuest ? "Misafir" : userName}
            aria-label="Hesap"
          >
            {open && <span className="max-w-[130px] truncate text-[13px] font-medium">{isGuest ? "Misafir" : userName}</span>}
            {avatar}
          </button>
        </div>
      </div>
    </aside>
  );
};

const Tag: React.FC = () => (
  <span className="shrink-0 rounded-full bg-stone-300/60 px-1.5 py-0.5 text-[10px] font-medium text-stone-500 dark:bg-[#3a3b3f] dark:text-[#9aa0a6]">
    Yakında
  </span>
);

const MenuLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-4 pb-1 pt-3 text-[12px] font-medium text-stone-500 dark:text-[#9aa0a6]">{children}</p>
);

const MenuItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  chevron?: boolean;
  soon?: boolean;
  expanded?: boolean;
}> = ({ icon, label, onClick, chevron, soon: isSoon, expanded }) => (
  <button
    role="menuitem"
    onClick={onClick}
    className={`flex h-10 w-full items-center gap-3.5 px-4 text-left transition hover:bg-stone-100 dark:hover:bg-[#35363a] ${
      isSoon ? "opacity-60" : ""
    }`}
  >
    <span className="flex h-5 w-5 shrink-0 items-center justify-center text-stone-500 dark:text-[#bdc1c6] [&>svg]:h-[18px] [&>svg]:w-[18px]">
      {icon}
    </span>
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {isSoon && <Tag />}
    {chevron && <ChevronRight className={`h-4 w-4 shrink-0 text-stone-400 transition ${expanded ? "rotate-90" : ""}`} />}
  </button>
);

const SideItem: React.FC<{
  open: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  dim?: boolean;
}> = ({ open, onClick, label, icon, active, dim }) => {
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
        } ${dim ? "opacity-60" : ""}`}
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
      } ${dim ? "opacity-70" : ""}`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {dim && <Tag />}
    </button>
  );
};

export default DesktopSidebar;
