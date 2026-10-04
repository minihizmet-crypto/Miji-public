import React, { useState, useEffect } from "react";
import { 
  Sparkles, 
  FileCode, 
  Plus, 
  Minus, 
  CheckCircle2, 
  Loader2, 
  Code2, 
  Layers, 
  Cpu, 
  Eye, 
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  FolderTree
} from "lucide-react";
import { ProjectFile } from "../types";

export interface BuilderActivityEvent {
  id: string;
  type: "plan" | "file_create" | "file_modify" | "token_link" | "validate" | "publish";
  filePath?: string;
  title: string;
  description?: string;
  addedLines?: number;
  removedLines?: number;
  status: "running" | "done" | "error";
  timestamp: number;
}

interface LiveBuilderActivityPanelProps {
  isGenerating?: boolean;
  activeFilePath?: string;
  currentStep?: string;
  events?: BuilderActivityEvent[];
  files?: ProjectFile[];
  onSelectFile?: (file: ProjectFile) => void;
}

export const LiveBuilderActivityPanel: React.FC<LiveBuilderActivityPanelProps> = ({
  isGenerating = false,
  activeFilePath = "src/App.tsx",
  currentStep = "Kod mimarisi inşa ediliyor...",
  events = [],
  files = [],
  onSelectFile
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedTab, setSelectedTab] = useState<"activity" | "files">("activity");

  // Örnek veya dinamik aktivite akışı
  const displayEvents: BuilderActivityEvent[] = events.length > 0 ? events : [
    {
      id: "ev_1",
      type: "plan",
      title: "Mimarî Planlama & Token Haritası",
      description: "Çok sayfalı SPA mimarisi ve Tailwind OKLCH renk tokenları belirlendi.",
      status: "done",
      timestamp: Date.now() - 4000
    },
    {
      id: "ev_2",
      type: "file_create",
      filePath: "src/pages/Home.tsx",
      title: "src/pages/Home.tsx oluşturuldu",
      addedLines: 68,
      removedLines: 0,
      description: "Hero bölümü, Lucide ikonlu özellikler ve çağrı butonları eklendi.",
      status: "done",
      timestamp: Date.now() - 2500
    },
    {
      id: "ev_3",
      type: "file_modify",
      filePath: activeFilePath,
      title: `${activeFilePath} güncelleniyor`,
      addedLines: isGenerating ? 42 : 35,
      removedLines: isGenerating ? 8 : 6,
      description: "Etkileşimli durum yönetimi ve responsive tasarım bağlanıyor.",
      status: isGenerating ? "running" : "done",
      timestamp: Date.now() - 1000
    },
    {
      id: "ev_4",
      type: "validate",
      title: "Pre-Flight Sözdizimi & DOM Testi",
      description: "JavaScript sözdizimi ve Lucide ikonları doğrulandı (0 Hata).",
      status: isGenerating ? "running" : "done",
      timestamp: Date.now() - 200
    }
  ];

  return (
    <div className="flex flex-col bg-stone-950 border border-stone-800/80 rounded-2xl overflow-hidden shadow-xl text-stone-200 font-sans">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-stone-900/90 border-b border-stone-800">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className={`w-2.5 h-2.5 rounded-full ${isGenerating ? "bg-amber-400 animate-ping" : "bg-emerald-400"}`} />
            <div className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${isGenerating ? "bg-amber-400" : "bg-emerald-400"}`} />
          </div>
          <span className="text-xs font-bold text-stone-100 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            {isGenerating ? "Lovable Live Builder Aktif" : "SaaS Mimarisi Hazır"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex bg-stone-950 border border-stone-800 rounded-lg p-0.5 text-[10px]">
            <button
              onClick={() => setSelectedTab("activity")}
              className={`px-2.5 py-1 rounded-md transition font-medium ${
                selectedTab === "activity" ? "bg-stone-800 text-stone-100 shadow" : "text-stone-400 hover:text-stone-200"
              }`}
            >
              Aksiyon Akışı
            </button>
            <button
              onClick={() => setSelectedTab("files")}
              className={`px-2.5 py-1 rounded-md transition font-medium ${
                selectedTab === "files" ? "bg-stone-800 text-stone-100 shadow" : "text-stone-400 hover:text-stone-200"
              }`}
            >
              Dosyalar ({files.length || 3})
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-3.5 space-y-3 max-h-[360px] overflow-y-auto">
        {selectedTab === "activity" ? (
          <div className="space-y-2.5">
            {displayEvents.map((ev) => (
              <div 
                key={ev.id} 
                className="bg-stone-900/60 border border-stone-800/80 rounded-xl p-3 text-xs space-y-1.5 transition hover:border-stone-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium text-stone-200">
                    {ev.status === "running" ? (
                      <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">{ev.title}</span>
                  </div>

                  {/* Diff Badges */}
                  {(ev.addedLines !== undefined || ev.removedLines !== undefined) && (
                    <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono font-bold">
                      {ev.addedLines !== undefined && ev.addedLines > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-0.5">
                          <Plus className="w-2.5 h-2.5" /> {ev.addedLines}
                        </span>
                      )}
                      {ev.removedLines !== undefined && ev.removedLines > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-0.5">
                          <Minus className="w-2.5 h-2.5" /> {ev.removedLines}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {ev.description && (
                  <p className="text-[11px] text-stone-400 pl-5.5 leading-relaxed">
                    {ev.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {files.length > 0 ? (
              files.map((file) => (
                <div
                  key={file.path}
                  onClick={() => onSelectFile?.(file)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-900/50 hover:bg-stone-900 border border-stone-800/80 cursor-pointer transition text-xs"
                >
                  <div className="flex items-center gap-2 text-stone-300 font-mono">
                    <FileCode className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{file.path}</span>
                  </div>
                  <span className="text-[10px] text-stone-500 font-mono">
                    {file.content.split("\n").length} satır
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-xs text-stone-500">
                <FolderTree className="w-6 h-6 mx-auto mb-2 opacity-50" />
                Henüz dosya listesi yüklenmedi.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Status */}
      <div className="px-4 py-2.5 bg-stone-900/50 border-t border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
        <span className="truncate flex items-center gap-1.5">
          <Cpu className="w-3 h-3 text-amber-400 shrink-0" />
          {isGenerating ? currentStep : "Tüm bileşenler ve doğrulamalar tamamlandı."}
        </span>
        <span className="text-[10px] text-stone-500 uppercase tracking-wider font-bold">
          Mini AI Core v2
        </span>
      </div>
    </div>
  );
};
