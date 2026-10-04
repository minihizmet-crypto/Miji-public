import React, { useState, useRef } from "react";
import { 
  Terminal as TermIcon, 
  Play, 
  RotateCw, 
  ExternalLink, 
  Download, 
  FolderTree, 
  Monitor, 
  Tablet, 
  Smartphone, 
  Maximize2, 
  Sparkles, 
  Code2, 
  Layers, 
  CheckCircle2, 
  Globe2,
  PackageCheck
} from "lucide-react";
import { ProjectFile } from "../types";
import { generateVirtualPreviewHtml, exportProjectToZip } from "../utils";
import { toast } from "sonner";
import { ProjectFileTree } from "./ProjectFileTree";
import RealTerminal from "./RealTerminal";

interface BoltWebContainerSandboxProps {
  files: ProjectFile[];
  projectName?: string;
  databaseQueries?: string[];
  onOpenFilesTab?: () => void;
}

export const BoltWebContainerSandbox: React.FC<BoltWebContainerSandboxProps> = ({
  files,
  projectName = "Bolt SaaS Project",
  databaseQueries = [],
  onOpenFilesTab
}) => {
  const [activeTab, setActiveTab] = useState<"preview" | "files" | "terminal">("preview");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const [isTerminalRunning, setIsTerminalRunning] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const previewHtml = generateVirtualPreviewHtml(files, projectName, databaseQueries);

  const handleDownloadZip = async () => {
    try {
      toast.info("📦 Proje ZIP paketi oluşturuluyor...");
      const blob = await exportProjectToZip(files, projectName, databaseQueries);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projectName.toLowerCase().replace(/\s+/g, "-")}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("✅ Proje başarıyla indirildi!");
    } catch (e) {
      toast.error("İndirme sırasında hata oluştu.");
    }
  };

  const handleOpenNewTab = () => {
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(previewHtml);
      win.document.close();
    } else {
      toast.error("Açılır pencere engellendi.");
    }
  };

  return (
    <div className="flex flex-col h-full bg-stone-950 text-stone-100 border border-stone-800 rounded-2xl overflow-hidden font-sans shadow-2xl">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-stone-900 border-b border-stone-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Globe2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-stone-100 flex items-center gap-1.5">
              <span>{projectName}</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                WebContainer Engine
              </span>
            </h4>
            <p className="text-[10px] text-stone-400">Açık Kaynak Node.js & Vite Fullstack Sandbox</p>
          </div>
        </div>

        {/* View Switchers */}
        <div className="flex items-center gap-2">
          <div className="flex bg-stone-950 border border-stone-800 rounded-xl p-0.5 text-xs">
            <button
              onClick={() => setActiveTab("preview")}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                activeTab === "preview" ? "bg-blue-600 text-white shadow" : "text-stone-400 hover:text-stone-200"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Önizleme
            </button>
            <button
              onClick={() => setActiveTab("files")}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                activeTab === "files" ? "bg-stone-800 text-stone-100 shadow" : "text-stone-400 hover:text-stone-200"
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" /> Dosyalar ({files.length})
            </button>
            <button
              onClick={() => setActiveTab("terminal")}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                activeTab === "terminal" ? "bg-stone-800 text-stone-100 shadow" : "text-stone-400 hover:text-stone-200"
              }`}
            >
              <TermIcon className="w-3.5 h-3.5" /> Terminal
            </button>
          </div>

          <button
            onClick={handleDownloadZip}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 transition"
            title="Projeyi ZIP Olarak İndir"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={handleOpenNewTab}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 transition"
            title="Yeni Sekmede Aç"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Viewport bar for preview mode */}
      {activeTab === "preview" && (
        <div className="flex items-center justify-between px-4 py-2 bg-stone-900/60 border-b border-stone-800/80 text-xs">
          <div className="flex items-center gap-1 bg-stone-950 p-0.5 rounded-lg border border-stone-800">
            <button
              onClick={() => setViewport("desktop")}
              className={`p-1.5 rounded ${viewport === "desktop" ? "bg-stone-800 text-blue-400" : "text-stone-500 hover:text-stone-300"}`}
              title="Masaüstü"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewport("tablet")}
              className={`p-1.5 rounded ${viewport === "tablet" ? "bg-stone-800 text-blue-400" : "text-stone-500 hover:text-stone-300"}`}
              title="Tablet"
            >
              <Tablet className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewport("mobile")}
              className={`p-1.5 rounded ${viewport === "mobile" ? "bg-stone-800 text-blue-400" : "text-stone-500 hover:text-stone-300"}`}
              title="Mobil"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
              <PackageCheck className="w-3 h-3" /> vite:5173 (live)
            </span>
            <button
              onClick={() => {
                setReloadKey(k => k + 1);
                toast.info("Önizleme yenilendi");
              }}
              className="p-1 rounded hover:bg-stone-800 text-stone-400 transition"
              title="Yenile"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Render */}
      <div className="flex-1 overflow-hidden bg-stone-950 flex flex-col">
        {activeTab === "preview" && (
          <div className="flex-1 flex items-center justify-center p-2 bg-stone-950">
            <div 
              className={`h-full transition-all duration-300 rounded-xl overflow-hidden border border-stone-800 shadow-2xl bg-white ${
                viewport === "mobile" ? "w-[375px]" : viewport === "tablet" ? "w-[768px]" : "w-full"
              }`}
            >
              <iframe
                key={reloadKey}
                ref={iframeRef}
                srcDoc={previewHtml}
                title="bolt-webcontainer-preview"
                className="w-full h-full border-0 bg-white"
                sandbox="allow-scripts allow-modals allow-forms allow-popups allow-same-origin allow-top-navigation-by-user-activation"
              />
            </div>
          </div>
        )}

        {activeTab === "files" && (
          <div className="flex-1 overflow-y-auto p-4">
            <ProjectFileTree 
              files={files} 
              projectName={projectName} 
              databaseQueries={databaseQueries} 
            />
          </div>
        )}

        {activeTab === "terminal" && (
          <div className="flex-1 overflow-hidden p-3 bg-stone-950 flex flex-col">
            <div className="flex items-center justify-between pb-2 text-xs text-stone-400">
              <span className="font-mono text-stone-300">WebContainer Terminal (Node.js v20.11 / Vite Dev Server)</span>
              <span className="text-[10px] text-emerald-400">Online</span>
            </div>
            <div className="flex-1 rounded-xl overflow-hidden border border-stone-800">
              <RealTerminal />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
