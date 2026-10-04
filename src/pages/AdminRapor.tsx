import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Trash2, RefreshCw, Copy, Check } from "lucide-react";

type LocalLog = {
  time?: string;
  type?: string;
  action?: string;
  details?: string;
  screen?: string;
};

export default function AdminRapor() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<LocalLog[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  function loadLogs() {
    try {
      const data = localStorage.getItem("mini-logs");
      const parsed: LocalLog[] = data ? JSON.parse(data) : [];
      setLogs(Array.isArray(parsed) ? [...parsed].reverse() : []);
    } catch {
      setLogs([]);
    }
  }

  async function copyAll() {
    const text = logs
      .map((log) => `[${log.time ?? ""}] ${log.type ?? ""}: ${log.action ?? ""}${log.details ? ` - ${log.details}` : ""}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function clearLogs() {
    localStorage.removeItem("mini-logs");
    setLogs([]);
  }

  return (
    <div className="min-h-screen bg-[#030308] text-white p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate("/app")}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-xl font-bold">Yerel Raporlar</h1>
              <p className="text-xs text-white/40">Bu kayıtlar yalnızca bu tarayıcının yerel depolamasından okunur.</p>
            </div>
            <span className="text-sm text-white/40">({logs.length} kayıt)</span>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={loadLogs} aria-label="Yenile">
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={copyAll} aria-label="Kopyala">
              {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={clearLogs} aria-label="Kayıtları sil">
              <Trash2 className="w-4 h-4 text-red-400" />
            </Button>
          </div>
        </div>

        <Card className="max-h-[80vh] overflow-y-auto bg-white/[0.02] border-white/5 p-3 space-y-2">
          {logs.length === 0 ? (
            <p className="text-white/30 text-center py-8">Henüz rapor yok</p>
          ) : (
            logs.map((log, index) => (
              <div
                key={`${log.time ?? "log"}-${index}`}
                className={`p-3 rounded-xl text-xs font-mono ${
                  log.type?.includes("HATA") || log.type?.includes("error")
                    ? "bg-red-500/10 border border-red-500/20 text-red-300"
                    : "bg-white/[0.02] border border-white/5 text-white/60"
                }`}
              >
                <span className="text-white/30">[{log.time?.slice(11, 19)}]</span>{" "}
                <span className={log.type?.includes("HATA") ? "text-red-400" : "text-blue-400"}>
                  {log.type}
                </span>
                : {log.action}
                {log.details && <span className="text-white/30"> - {log.details.slice(0, 100)}</span>}
                {log.screen && <span className="text-white/20 ml-2">{log.screen}</span>}
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
