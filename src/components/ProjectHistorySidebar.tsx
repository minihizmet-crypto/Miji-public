import React, { useState } from "react";
import { 
  Search, 
  ChevronDown, 
  Plus, 
  MoreHorizontal, 
  Trash2, 
  Star,
  Folder,
  Repeat,
  Edit2,
  Settings,
  ExternalLink,
  Code2,
  Globe2,
  X,
  Bot
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import AgentPanel from "@/components/AgentPanel";
import Avatar from "@/components/ui/avatar-orb";
import MiniCliPanel from "@/components/MiniCliPanel";

interface ProjectHistorySidebarProps {
  open: boolean;
  onClose: () => void;
  historyList: any[];
  onSelectProject: (project: any) => void;
  onNewProject: () => void;
  onDeleteProject: (id: string, e: React.MouseEvent) => void;
  onOpenWorkspaceSettings: () => void;
  onOpenUserProfile: () => void;
  onOpenDownloads: () => void;
  onOpenImages?: () => void;
  userAvatar?: string;
  userName?: string;
}

export const ProjectHistorySidebar: React.FC<ProjectHistorySidebarProps> = ({
  open,
  onClose,
  historyList,
  onSelectProject,
  onNewProject,
  onDeleteProject,
  onOpenWorkspaceSettings,
  onOpenUserProfile,
  onOpenDownloads,
  onOpenImages,
  userAvatar = "/mini-avatar.png",
  userName = "Mini AI"
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [starredIds, setStarredIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem("mini_starred_projects");
      return new Set(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set();
    }
  });

  if (!open) return null;

  const toggleStar = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(starredIds);
    if (next.has(id)) {
      next.delete(id);
      toast.info("Yıldız kaldırıldı");
    } else {
      next.add(id);
      toast.success("Proje yıldızlandı");
    }
    setStarredIds(next);
    localStorage.setItem("mini_starred_projects", JSON.stringify(Array.from(next)));
    setActiveMenuId(null);
  };

  const handleRename = (item: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const newName = prompt("Yeni proje adı:", item.projectName || item.prompt || "");
    if (newName && newName.trim()) {
      item.projectName = newName.trim();
      toast.success("Proje yeniden adlandırıldı");
    }
    setActiveMenuId(null);
  };

  const handleRemix = (item: any, e: React.MouseEvent) => {
    e.stopPropagation();
    toast.success(`"${item.projectName || item.prompt || "Proje"}" kopyası oluşturuldu`);
    onSelectProject(item);
    setActiveMenuId(null);
    onClose();
  };

  const handleMoveToFolder = (item: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const folder = prompt("Taşınacak klasör adı:", "Projelerim");
    if (folder) {
      toast.success(`Proje "${folder}" klasörüne taşındı`);
    }
    setActiveMenuId(null);
  };

  const filtered = historyList.filter(item => 
    (item.prompt || item.projectName || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatRelativeTime = (timestamp: string | number) => {
    if (!timestamp) return "Az önce";
    const date = new Date(timestamp);
    const diffMin = Math.floor((Date.now() - date.getTime()) / (1000 * 60));
    if (diffMin < 1) return "Az önce";
    if (diffMin < 60) return `${diffMin} dakika önce`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} saat önce`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays} gün önce`;
    return date.toLocaleDateString("tr-TR", { month: "short", day: "numeric", year: "numeric" });
  };

  return (
    <div 
      className="fixed inset-0 z-[99998] bg-stone-950/40 backdrop-blur-[2px] flex justify-start animate-fade-in"
      onClick={() => {
        setActiveMenuId(null);
        onClose();
      }}
    >
      <div 
        className="w-full max-w-sm h-full bg-white dark:bg-zinc-900 border-r border-neutral-200 dark:border-zinc-800 shadow-2xl flex flex-col p-4 animate-slide-in-left select-none relative"
        onClick={(e) => {
          e.stopPropagation();
          setActiveMenuId(null);
        }}
      >
        {/* Top Header Bar Matching 219.png */}
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-zinc-800">
          <div className="flex items-center gap-2 flex-1 flex-wrap">
            {/* Search Icon Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsSearchOpen(!isSearchOpen);
              }}
              className={`w-9 h-9 rounded-full border border-neutral-200 dark:border-zinc-700 flex items-center justify-center text-neutral-700 dark:text-zinc-300 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition cursor-pointer ${isSearchOpen ? "bg-neutral-100" : ""}`}
              title="Projelerde Ara"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Filter Pill */}
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-neutral-200 dark:border-zinc-700 text-xs font-semibold text-neutral-800 dark:text-zinc-200 bg-white dark:bg-zinc-800 shadow-2xs">
              <span>Projelerim</span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
            </div>
            {onOpenImages && <button onClick={(e) => { e.stopPropagation(); onOpenImages(); }} className="rounded-full bg-zinc-900 hover:bg-zinc-700 dark:bg-zinc-700 dark:hover:bg-zinc-600 px-3 py-1.5 text-xs font-bold text-white transition" title="Resimler">Resimler</button>}
            <button onClick={(e) => { e.stopPropagation(); onOpenDownloads(); }} className="rounded-full bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white transition" title="İndirme seçenekleri">İndir</button>
            <Dialog>
              <DialogTrigger asChild>
                <button onClick={(e) => e.stopPropagation()} className="rounded-full bg-zinc-900 hover:bg-zinc-700 dark:bg-zinc-700 dark:hover:bg-zinc-600 px-3 py-1.5 text-xs font-bold text-white transition flex items-center gap-1" title="Mini CLI">
                  <Code2 className="w-3.5 h-3.5" /> Code
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-base">
                    <Code2 className="w-4 h-4 text-cyan-500" />
                    Mini CLI
                  </DialogTitle>
                </DialogHeader>
                <MiniCliPanel />
              </DialogContent>
            </Dialog>
            <button onClick={(e) => { e.stopPropagation(); window.open("https://www.batumatu.com.tr/", "_blank", "noopener,noreferrer"); }} className="rounded-full bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white transition" title="Oyunlar">Oyunlar</button>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-neutral-100 dark:hover:bg-zinc-800 flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input (Expandable) */}
        {isSearchOpen && (
          <div className="pt-2 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              placeholder="Projelerde ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
              className="w-full bg-neutral-50 dark:bg-zinc-800 border border-neutral-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs text-neutral-900 dark:text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        {/* Project List / Items */}
        <div className="flex-1 overflow-y-auto py-3 space-y-1.5 no-scrollbar">
          {/* + Create New Project Card */}
          <div
            onClick={() => {
              onNewProject();
              onClose();
            }}
            className="flex items-center gap-3.5 p-2 rounded-2xl hover:bg-neutral-50 dark:hover:bg-zinc-800/60 cursor-pointer transition group"
          >
            <div className="w-14 h-14 rounded-2xl border border-neutral-200 dark:border-zinc-700 bg-neutral-50/50 dark:bg-zinc-850 flex items-center justify-center text-neutral-600 dark:text-zinc-400 group-hover:border-neutral-400 dark:group-hover:border-zinc-500 transition shrink-0">
              <Plus className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-neutral-900 dark:text-zinc-100 leading-snug">
                Yeni Proje Oluştur
              </h4>
            </div>
          </div>

          {/* Project Items */}
          {filtered.map((item) => {
            const title = item.projectName || item.prompt || "Mini AI Projesi";
            const timeStr = formatRelativeTime(item.created_at || item.timestamp);
            const isStarred = starredIds.has(item.id);
            const isMenuOpen = activeMenuId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => {
                  onSelectProject(item);
                  onClose();
                }}
                className="relative flex items-center justify-between p-2 rounded-2xl hover:bg-neutral-50 dark:hover:bg-zinc-800/60 cursor-pointer transition group"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Thumbnail: Edge-to-edge full container preview */}
                  <div className="w-14 h-14 rounded-2xl border border-neutral-200 dark:border-zinc-700 overflow-hidden bg-white dark:bg-zinc-800 shrink-0 shadow-2xs">
                    {item.screenshot_url ? (
                      <img src={item.screenshot_url} alt="" className="w-full h-full object-cover object-top" />
                    ) : (
                      <img src="/default-chat-thumb.png" alt="Mini AI" className="w-full h-full object-cover object-center scale-110" onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }} />
                    )}
                  </div>

                  {/* Title & Subtitle */}
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-sm text-neutral-900 dark:text-zinc-100 truncate leading-snug">
                        {title}
                      </h4>
                      {isStarred && <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />}
                    </div>
                    <p className="text-xs text-neutral-400 dark:text-zinc-400 pt-0.5">
                      {timeStr}
                    </p>
                  </div>
                </div>

                {/* Right Three Dots Options */}
                <div className="flex items-center relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMenuId(isMenuOpen ? null : item.id);
                    }}
                    className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    title="Seçenekler"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {/* Açılır Menü */}
                  {isMenuOpen && (
                    <div 
                      className="absolute right-0 top-8 z-[99999] w-48 bg-white dark:bg-zinc-900 border border-neutral-200 dark:border-zinc-800 rounded-2xl shadow-xl p-1.5 space-y-0.5 animate-scale-in text-xs font-medium text-neutral-800 dark:text-zinc-200"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Yıldızla */}
                      <button
                        onClick={(e) => toggleStar(item.id, e)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800 transition text-left cursor-pointer"
                      >
                        <Star className={`w-4 h-4 ${isStarred ? "text-amber-500 fill-amber-500" : "text-neutral-500"}`} />
                        <span>{isStarred ? "Yıldızı Kaldır" : "Yıldızla"}</span>
                      </button>

                      {/* Klasöre Taşı */}
                      <button
                        onClick={(e) => handleMoveToFolder(item, e)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800 transition text-left cursor-pointer"
                      >
                        <Folder className="w-4 h-4 text-neutral-500" />
                        <span>Klasöre Taşı</span>
                      </button>

                      {/* Kopyasını Oluştur (Remix) */}
                      <button
                        onClick={(e) => handleRemix(item, e)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800 transition text-left cursor-pointer"
                      >
                        <Repeat className="w-4 h-4 text-neutral-500" />
                        <span>Kopyasını Çıkar (Remix)</span>
                      </button>

                      {/* Yeniden Adlandır */}
                      <button
                        onClick={(e) => handleRename(item, e)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800 transition text-left cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4 text-neutral-500" />
                        <span>Yeniden Adlandır</span>
                      </button>

                      {/* Ayarlar */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectProject(item);
                          setActiveMenuId(null);
                          onClose();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 dark:hover:bg-zinc-800 transition text-left cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-neutral-500" />
                        <span>Proje Ayarları</span>
                      </button>

                      <div className="my-1 border-t border-neutral-100 dark:border-zinc-800" />

                      {/* Projeyi Sil */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(null);
                          onDeleteProject(item.id, e);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition text-left cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Projeyi Sil</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Workspace & Avatar Bar */}
        <div className="pt-3 border-t border-neutral-100 dark:border-zinc-800 flex items-center justify-between gap-2">
          {/* Workspace Pill Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onOpenWorkspaceSettings();
            }}
            className="flex-1 flex items-center justify-between px-3 py-2 rounded-full border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-neutral-50 dark:hover:bg-zinc-750 transition shadow-2xs cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-pink-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                M
              </div>
              <span className="font-bold text-xs text-neutral-900 dark:text-zinc-100 truncate">
                {userName}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 ml-1 shrink-0" />
          </button>

          {/* Ajan butonu (profil resminin hemen yanında) */}
          <Dialog>
            <DialogTrigger asChild>
              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                title="Mini Ajan"
                aria-label="Mini Ajanı aç"
                className="w-9 h-9 rounded-full border border-neutral-200 dark:border-zinc-700 bg-neutral-100 dark:bg-zinc-800 hover:bg-neutral-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shadow-2xs shrink-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar size="sm" color="violet" blinking />
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <Bot className="w-4 h-4 text-violet-500" />
                  Mini Ajan
                </DialogTitle>
              </DialogHeader>
              <AgentPanel />
            </DialogContent>
          </Dialog>

          {/* User Profile Avatar (Opens 002.png Menu) */}
          <div 
            onClick={(e) => {
              e.stopPropagation();
              onClose();
              onOpenUserProfile();
            }}
            className="w-9 h-9 rounded-full border border-neutral-200 dark:border-zinc-700 overflow-hidden bg-neutral-100 cursor-pointer shadow-2xs shrink-0 flex items-center justify-center"
            title="Profil Menüsü (002.png)"
          >
            <img src={userAvatar} alt="Profile" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "/mini-avatar.png"; }} />
          </div>
        </div>
      </div>
    </div>
  );
};
