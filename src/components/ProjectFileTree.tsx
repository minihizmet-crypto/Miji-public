import React, { useState, useEffect, useRef } from "react";
import { 
  FolderOpen, 
  FileCode, 
  FileText, 
  FileJson, 
  Database, 
  Copy, 
  Check, 
  Download, 
  Search,
  Code2,
  Save,
  Plus,
  Trash2,
  X,
  Play,
  RotateCw,
  Sparkles,
  Layers,
  Terminal as TermIcon
} from "lucide-react";
import { ProjectFile } from "../types";
import { toast } from "sonner";
import { exportProjectToZip } from "../utils";

interface ProjectFileTreeProps {
  files: ProjectFile[];
  projectName?: string;
  databaseQueries?: string[];
  onFileSelect?: (file: ProjectFile) => void;
  onFilesUpdate?: (updatedFiles: ProjectFile[]) => void;
  activeStreamingFilePath?: string;
  isStreaming?: boolean;
}

export const ProjectFileTree: React.FC<ProjectFileTreeProps> = ({
  files: initialFiles,
  projectName = "mini-saas-project",
  databaseQueries = [],
  onFileSelect,
  onFilesUpdate,
  activeStreamingFilePath,
  isStreaming = false
}) => {
  const [localFiles, setLocalFiles] = useState<ProjectFile[]>(initialFiles);
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activePath, setActivePath] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(true);
  const [newFileName, setNewFileName] = useState("");
  const [isAddingFile, setIsAddingFile] = useState(false);
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setLocalFiles(initialFiles);
    if (initialFiles.length > 0) {
      if (!activePath || !initialFiles.some(f => f.path === activePath)) {
        const defaultPath = initialFiles.find(f => f.path.includes("App.") || f.path === "index.html")?.path || initialFiles[0]?.path;
        setActivePath(defaultPath);
        if (!openTabs.includes(defaultPath)) {
          setOpenTabs([defaultPath]);
        }
      }
    }
  }, [initialFiles]);

  useEffect(() => {
    if (activeStreamingFilePath && initialFiles.some(f => f.path === activeStreamingFilePath)) {
      setActivePath(activeStreamingFilePath);
      if (!openTabs.includes(activeStreamingFilePath)) {
        setOpenTabs(prev => [...prev, activeStreamingFilePath]);
      }
    }
  }, [activeStreamingFilePath]);

  const activeFile = localFiles.find(f => f.path === activePath) || localFiles[0];

  const handleSelectFile = (path: string) => {
    setActivePath(path);
    if (!openTabs.includes(path)) {
      setOpenTabs(prev => [...prev, path]);
    }
    const found = localFiles.find(f => f.path === path);
    if (found && onFileSelect) {
      onFileSelect(found);
    }
  };

  const handleCloseTab = (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    const newTabs = openTabs.filter(t => t !== path);
    setOpenTabs(newTabs);
    if (activePath === path) {
      if (newTabs.length > 0) {
        setActivePath(newTabs[newTabs.length - 1]);
      } else if (localFiles.length > 0) {
        setActivePath(localFiles[0].path);
      }
    }
  };

  const handleCodeChange = (newContent: string) => {
    if (!activeFile) return;
    setIsSaved(false);
    const updated = localFiles.map(f => f.path === activeFile.path ? { ...f, content: newContent } : f);
    setLocalFiles(updated);
  };

  const handleSaveChanges = () => {
    if (onFilesUpdate) {
      onFilesUpdate(localFiles);
    }
    setIsSaved(true);
    toast.success(`💾 ${activeFile?.path || "Dosya"} kaydedildi ve canlı önizleme güncellendi!`);
  };

  const handleAddNewFile = () => {
    if (!newFileName.trim()) return;
    let path = newFileName.trim().replace(/^\/+/, "");
    if (!path.includes(".")) path += ".tsx";
    if (localFiles.some(f => f.path === path)) {
      toast.error("Bu dosya adı zaten mevcut!");
      return;
    }
    const ext = path.split(".").pop() || "ts";
    const newFile: ProjectFile = {
      path,
      content: `// ${path}\nimport React from 'react';\n\nexport default function Component() {\n  return (\n    <div className="p-4">\n      <h2 className="text-lg font-bold">${path}</h2>\n    </div>\n  );\n}\n`,
      lang: ext === "tsx" || ext === "jsx" ? "tsx" : ext === "css" ? "css" : ext === "html" ? "html" : "ts"
    };
    const updated = [...localFiles, newFile];
    setLocalFiles(updated);
    if (onFilesUpdate) onFilesUpdate(updated);
    setOpenTabs(prev => [...prev, path]);
    setActivePath(path);
    setNewFileName("");
    setIsAddingFile(false);
    toast.success(`📄 ${path} dosyası oluşturuldu!`);
  };

  const handleDeleteFile = (path: string) => {
    if (localFiles.length <= 1) {
      toast.error("En az 1 dosya kalmalıdır!");
      return;
    }
    const updated = localFiles.filter(f => f.path !== path);
    setLocalFiles(updated);
    setOpenTabs(prev => prev.filter(t => t !== path));
    if (activePath === path) {
      setActivePath(updated[0]?.path || "");
    }
    if (onFilesUpdate) onFilesUpdate(updated);
    toast.info(`🗑️ ${path} silindi.`);
  };

  const handleCopy = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    toast.success(`${activeFile.path} kopyalandı!`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    try {
      toast.info("📦 Proje ZIP paketi hazırlanıyor...");
      const blob = await exportProjectToZip(localFiles, projectName, databaseQueries);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projectName}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("✅ Proje ZIP olarak indirildi!");
    } catch (err: any) {
      toast.error(`İndirme başarısız: ${err.message}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const textarea = editorTextareaRef.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = textarea.value;
      const newValue = value.substring(0, start) + "  " + value.substring(end);
      handleCodeChange(newValue);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      handleSaveChanges();
    }
  };

  const getFileIcon = (path: string) => {
    if (path.endsWith(".sql")) return <Database className="w-3.5 h-3.5 text-emerald-400" />;
    if (path.endsWith(".json")) return <FileJson className="w-3.5 h-3.5 text-amber-400" />;
    if (path.endsWith(".jsx") || path.endsWith(".tsx")) return <FileCode className="w-3.5 h-3.5 text-cyan-400" />;
    if (path.endsWith(".js") || path.endsWith(".ts")) return <FileCode className="w-3.5 h-3.5 text-yellow-400" />;
    if (path.endsWith(".css")) return <FileCode className="w-3.5 h-3.5 text-sky-400" />;
    if (path.endsWith(".html")) return <FileCode className="w-3.5 h-3.5 text-orange-400" />;
    return <FileText className="w-3.5 h-3.5 text-stone-400" />;
  };

  const filteredFiles = localFiles.filter(f => 
    f.path.toLowerCase().includes(searchQuery.toLowerCase()) || 
    f.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const lineCount = activeFile?.content ? activeFile.content.split("\n").length : 0;
  const lineNumbers = Array.from({ length: Math.max(1, lineCount) }, (_, i) => i + 1);

  return (
    <div className="flex flex-col md:flex-row h-full min-h-[580px] bg-zinc-950 text-zinc-100 rounded-2xl border border-zinc-800 overflow-hidden shadow-2xl font-sans">
      {/* 📁 SOL PANEL: DOSYA GEZGİNİ & PROJE AĞACI */}
      <div className="w-full md:w-64 bg-zinc-900/80 border-r border-zinc-800 flex flex-col shrink-0">
        {/* Proje Başlığı */}
        <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-xs tracking-wider text-zinc-200 uppercase truncate max-w-[120px]">
              {projectName}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsAddingFile(true)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200"
              title="Yeni Dosya Oluştur"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] bg-zinc-800 px-2 py-0.5 rounded-full text-zinc-400 font-mono">
              {localFiles.length}
            </span>
          </div>
        </div>

        {/* Yeni Dosya Ekleme Formu */}
        {isAddingFile && (
          <div className="p-2 border-b border-zinc-800 bg-zinc-950 flex items-center gap-1.5 animate-fade-in">
            <input
              type="text"
              placeholder="src/components/Yeni.tsx"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleAddNewFile(); if (e.key === "Escape") setIsAddingFile(false); }}
              autoFocus
              className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-amber-500 font-mono"
            />
            <button onClick={handleAddNewFile} className="p-1 text-emerald-400 hover:text-emerald-300">
              <Check className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setIsAddingFile(false)} className="p-1 text-zinc-500 hover:text-zinc-300">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Arama Kutusu */}
        <div className="p-2 border-b border-zinc-800/60">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Dosya veya kod ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500/50"
            />
          </div>
        </div>

        {/* Dosya Listesi */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {filteredFiles.map((file) => {
            const isSelected = file.path === activePath;
            const isWriting = isStreaming && activeStreamingFilePath === file.path;
            return (
              <div
                key={file.path}
                onClick={() => handleSelectFile(file.path)}
                className={`group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-mono transition-all text-left cursor-pointer ${
                  isSelected 
                    ? "bg-amber-500/15 text-amber-300 font-medium border border-amber-500/30 shadow-sm" 
                    : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {isWriting ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  ) : (
                    getFileIcon(file.path)
                  )}
                  <span className="truncate">{file.path}</span>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteFile(file.path); }}
                    className="p-0.5 text-zinc-500 hover:text-rose-400 rounded"
                    title="Dosyayı Sil"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Alt ZIP İndir Butonu */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-950/60">
          <button
            onClick={handleDownloadZip}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-zinc-950 font-bold py-2 px-3 rounded-xl text-xs shadow-md transition-all active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Projeyi İndir (ZIP)</span>
          </button>
        </div>
      </div>

      {/* 💻 SAĞ PANEL: CANLI IDE KOD EDİTÖRÜ */}
      <div className="flex-1 flex flex-col bg-zinc-950 overflow-hidden">
        {/* Üst Sekmeler Barı (Tabs Bar) */}
        <div className="flex items-center bg-zinc-900 border-b border-zinc-800 px-2 overflow-x-auto no-scrollbar">
          {openTabs.map((tabPath) => {
            const isActive = tabPath === activePath;
            const tabFile = localFiles.find(f => f.path === tabPath);
            return (
              <div
                key={tabPath}
                onClick={() => handleSelectFile(tabPath)}
                className={`flex items-center gap-2 px-3 py-2 text-xs font-mono border-r border-zinc-800 cursor-pointer transition-colors border-t-2 ${
                  isActive 
                    ? "bg-zinc-950 text-amber-300 border-t-amber-500 font-semibold" 
                    : "bg-zinc-900 text-zinc-400 border-t-transparent hover:bg-zinc-850 hover:text-zinc-200"
                }`}
              >
                {getFileIcon(tabPath)}
                <span className="truncate max-w-[140px]">{tabPath.split("/").pop()}</span>
                <button
                  onClick={(e) => handleCloseTab(e, tabPath)}
                  className="p-0.5 rounded-full hover:bg-zinc-800 text-zinc-500 hover:text-zinc-300"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {activeFile ? (
          <>
            {/* Editör Kontrol ve Durum Barı */}
            <div className="px-4 py-2 bg-zinc-900/60 border-b border-zinc-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <span className="font-mono text-zinc-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  {activeFile.path}
                </span>
                <span className="text-zinc-500 font-mono">
                  {lineCount} satır | {activeFile.content.length} karakter
                </span>
                {isStreaming && (
                  <span className="bg-emerald-950/80 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded text-[10px] font-mono animate-pulse flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" /> Canlı Kod Akışı...
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs transition-colors"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-zinc-400" />}
                  <span>{copied ? "Kopyalandı" : "Kopyala"}</span>
                </button>
                <button
                  onClick={handleSaveChanges}
                  className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all shadow-md active:scale-95 ${
                    isSaved 
                      ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700" 
                      : "bg-gradient-to-r from-emerald-500 to-emerald-600 text-zinc-950 hover:from-emerald-400 hover:to-emerald-500 animate-pulse"
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaved ? "Kaydedildi" : "Kaydet & Önizle"}</span>
                </button>
              </div>
            </div>

            {/* Gerçek Satır Numaralı Kod Editörü */}
            <div className="flex-1 flex overflow-hidden bg-zinc-950">
              {/* Satır Numaraları */}
              <div className="w-12 py-3 bg-zinc-950 border-r border-zinc-850 select-none text-right pr-3 font-mono text-xs text-zinc-600 shrink-0 overflow-hidden">
                {lineNumbers.map((num) => (
                  <div key={num} className="leading-6">{num}</div>
                ))}
              </div>

              {/* Canlı Düzenlenebilir Kod Alanı */}
              <div className="flex-1 relative overflow-auto">
                <textarea
                  ref={editorTextareaRef}
                  value={activeFile.content}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  className="w-full h-full p-3 font-mono text-xs leading-6 bg-transparent text-zinc-200 resize-none outline-none border-none whitespace-pre select-text tab-size-2"
                  style={{ tabSize: 2 }}
                />
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-zinc-500 text-sm">
            Görüntülemek veya düzenlemek için soldan bir dosya seçin.
          </div>
        )}
      </div>
    </div>
  );
};
