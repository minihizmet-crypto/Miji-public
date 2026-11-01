// Ajanın bu sitede çalıştırdığı komutların ve dosya işlemlerinin geçmişi (kayıtlı sohbetlerden derlenir).
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, FilePen, SquareTerminal, X } from "lucide-react";

type Entry = { kind: "cmd" | "file"; text: string; ok: boolean; output?: string; at: number };
type Group = { id: string; title: string; entries: Entry[]; at: number };

function collect(rows: any[]): Group[] {
  const groups: Group[] = [];
  for (const r of rows || []) {
    const entries: Entry[] = [];
    for (const m of r.messages || []) {
      for (const ev of m.autoEvents || []) {
        const d = ev?.data || {};
        if (ev.type === "terminal" && d.command) entries.push({ kind: "cmd", text: String(d.command), ok: (d.exitCode ?? 0) === 0, output: String(d.output || ""), at: m.createdAt || 0 });
        else if ((ev.type === "file_created" || ev.type === "file_edited") && (d.path || d.file)) entries.push({ kind: "file", text: `${ev.type === "file_created" ? "Oluşturuldu" : "Düzenlendi"}: ${d.path || d.file}`, ok: true, at: m.createdAt || 0 });
      }
    }
    if (entries.length) groups.push({ id: String(r.id), title: r.prompt || "Sohbet", entries, at: Date.parse(r.updated_at || "") || entries[entries.length - 1].at });
  }
  return groups.sort((a, b) => b.at - a.at);
}

export function AgentHistoryModal({ rows, onClose }: { rows: any[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => collect(rows), [rows]);
  const needle = q.trim().toLowerCase();
  const shown = groups.map((g) => ({ ...g, entries: needle ? g.entries.filter((e) => e.text.toLowerCase().includes(needle)) : g.entries })).filter((g) => g.entries.length);
  const total = groups.reduce((n, g) => n + g.entries.length, 0);

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end justify-center" style={{ animation: "mini-fade .2s ease-out" }}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-[28px] bg-white text-stone-900 shadow-2xl dark:bg-[#262624] dark:text-[#ececec]" style={{ animation: "mini-sheet-up .28s cubic-bezier(.2,.8,.2,1)" }}>
        <div className="mx-auto mt-3 h-1.5 w-11 rounded-full bg-stone-300 dark:bg-[#4a4a48]" />
        <div className="flex items-center gap-3 px-5 pb-3 pt-4">
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-stone-100 dark:hover:bg-[#333]" aria-label="Kapat"><X size={24} /></button>
          <div className="flex-1 text-center text-[19px] font-medium">Ajan geçmişi</div>
          <span className="w-10 text-right text-[13px] text-stone-400">{total}</span>
        </div>
        <div className="px-5 pb-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Komutlarda ara…" className="w-full rounded-xl border border-stone-300 bg-transparent px-3.5 py-2.5 text-[15px] outline-none dark:border-[#3a3b3e]" />
        </div>
        <div className="overflow-y-auto px-5 pb-8">
          {!shown.length && <div className="py-10 text-center text-stone-400">{total ? "Eşleşme yok" : "Henüz ajan komutu yok"}</div>}
          {shown.map((g) => (
            <div key={g.id} className="mb-5">
              <div className="mb-2 truncate text-[14px] text-stone-500">{g.title}{g.at ? ` · ${new Date(g.at).toLocaleDateString("tr-TR")}` : ""}</div>
              <div className="flex flex-col gap-1.5">
                {g.entries.map((e, i) => {
                  const key = g.id + ":" + i;
                  const Icon = e.kind === "cmd" ? SquareTerminal : FilePen;
                  return (
                    <div key={key} className="rounded-xl border border-stone-200 dark:border-[#3a3b3e]">
                      <button onClick={() => setOpen(open === key ? null : key)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
                        <Icon size={17} className="shrink-0 text-stone-500" />
                        <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{e.text}</span>
                        {e.ok ? <Check size={15} className="shrink-0 text-green-600" /> : <span className="shrink-0 text-[12px] text-red-500">hata</span>}
                        {e.output ? <ChevronDown size={15} className={`shrink-0 text-stone-400 transition ${open === key ? "rotate-180" : ""}`} /> : null}
                      </button>
                      {open === key && e.output && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words border-t border-stone-200 px-3 py-2.5 font-mono text-[12.5px] text-stone-600 dark:border-[#3a3b3e] dark:text-[#c4c7c5]">{e.output.slice(0, 1500)}</pre>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
