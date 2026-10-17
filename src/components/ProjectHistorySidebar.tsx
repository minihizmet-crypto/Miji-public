import React, { useMemo, useState } from "react";
import { Download, Image as ImageIcon, Search, SquarePen, Trash2, UserRound, Wand2, X } from "lucide-react";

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
  onOpenMinis?: () => void;
  userAvatar?: string;
  userName?: string;
}

const itemTitle = (it: any) => it.title || it.projectName || it.prompt || "Yeni sohbet";

/** Mobil geçmiş menüsü — masaüstü yan menüsüyle aynı sade, Gemini tarzı görünüm. */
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
  onOpenMinis,
  userAvatar = "/mini-avatar.png",
  userName = "Mini AI",
}) => {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? historyList.filter((it) => itemTitle(it).toLowerCase().includes(q)) : historyList;
  }, [historyList, query]);

  if (!open) return null;

  const row =
    "flex h-11 w-full items-center gap-3 rounded-full px-3.5 text-[15px] text-stone-800 transition hover:bg-stone-200/70 dark:text-[#e3e3e3] dark:hover:bg-[#2b2c2f]";

  return (
    <div className="fixed inset-0 z-[99998] flex justify-start bg-black/50" onClick={onClose}>
      <aside
        className="flex max-h-[78%] w-full max-w-[640px] rounded-b-3xl shadow-xl select-none flex-col bg-[#f8f5f2] dark:bg-[#131314]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-3">
          <div className="flex items-center gap-2 pl-1.5">
            <img src="/mini-logo.png" alt="" className="h-8 w-8 rounded-full" />
            <span className="text-[20px] text-stone-900 dark:text-[#e3e3e3]">Mini</span>
          </div>
          <button onClick={onClose} aria-label="Kapat" className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/70 dark:text-[#c4c7c5] dark:hover:bg-[#2b2c2f]">
            <X size={20} />
          </button>
        </div>

        <div className="px-3 pb-2">
          <div className="flex h-11 items-center gap-2 rounded-full bg-stone-200/60 px-4 dark:bg-[#1e1f20]">
            <Search size={16} className="text-stone-500 dark:text-[#9aa0a6]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Sohbetlerde ara"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-stone-900 outline-none placeholder:text-stone-500 dark:text-[#e3e3e3] dark:placeholder:text-[#9aa0a6]"
            />
          </div>
        </div>

        <nav className="flex flex-col gap-0.5 px-2">
          <button className={row} onClick={() => { onNewProject(); onClose(); }}><SquarePen size={18} /> Yeni sohbet</button>
          {onOpenImages && <button className={row} onClick={() => { onClose(); onOpenImages(); }}><ImageIcon size={18} /> Resimler</button>}
          {onOpenMinis && <button className={row} onClick={() => { onClose(); onOpenMinis(); }}><UserRound size={18} /> Mini'ler</button>}
          <button className={row} onClick={() => { onClose(); onOpenWorkspaceSettings(); }}><Wand2 size={18} /> Özelleştir</button>
          <button className={row} onClick={() => { onClose(); onOpenDownloads(); }}><Download size={18} /> Mini'yi indir</button>
        </nav>

        <p className="px-5 pb-1 pt-4 text-[13px] text-stone-500 dark:text-[#9aa0a6]">Sohbetler</p>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {filtered.length === 0 ? (
            <p className="px-3.5 py-2 text-[14px] text-stone-500 dark:text-[#9aa0a6]">{query ? "Sonuç yok" : "Henüz sohbet yok"}</p>
          ) : (
            filtered.map((it) => (
              <div key={it.id} className="group flex items-center rounded-full hover:bg-stone-200/70 dark:hover:bg-[#2b2c2f]">
                <button
                  onClick={() => { onSelectProject(it); onClose(); }}
                  className="min-w-0 flex-1 truncate px-3.5 py-2.5 text-left text-[14px] text-stone-800 dark:text-[#e3e3e3]"
                >
                  {itemTitle(it)}
                </button>
                <button
                  onClick={(e) => onDeleteProject(it.id, e)}
                  aria-label="Sil"
                  className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-stone-300/60 dark:text-[#9aa0a6] dark:hover:bg-[#3c3d40]"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        <button
          onClick={() => { onClose(); onOpenUserProfile(); }}
          className="flex shrink-0 items-center gap-3 border-t border-stone-200 px-5 py-3 text-left dark:border-[#2b2c2f]"
        >
          <img src={userAvatar} alt="" className="h-9 w-9 rounded-full object-cover" />
          <span className="truncate text-[14px] text-stone-800 dark:text-[#e3e3e3]">{userName}</span>
        </button>
      </aside>
    </div>
  );
};
