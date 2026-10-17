import React, { useState } from "react";
import { ArrowLeft, Check, Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { getUserMemory, setUserMemory } from "@/lib/memory";
import { importIntoMemory, MEMORY_EXPORT_PROMPT } from "@/services/chatIntelligence";

/** "Hafızayı Mini'ye aktarın" — başka bir yapay zekâdan alınan özeti Mini'nin belleğine ekler. */
export default function MemoryImportView({
  sidebarOpen,
  user,
  onClose,
}: {
  sidebarOpen: boolean;
  user: { id?: string; email?: string } | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState(() => getUserMemory(user));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(MEMORY_EXPORT_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Kopyalanamadı, metni elle seç.");
    }
  };

  const add = async () => {
    const pasted = text.trim();
    if (pasted.length < 10 || busy) return;
    setBusy(true);
    try {
      const merged = await importIntoMemory(getUserMemory(user), pasted);
      setUserMemory(user, merged);
      setCurrent(merged);
      setText("");
      toast.success("Hafızana eklendi");
    } finally {
      setBusy(false);
    }
  };

  const box = "rounded-2xl border border-stone-200 bg-white dark:border-[#2b2c2f] dark:bg-[#161718]";

  return (
    <div
      className={`fixed bottom-0 right-0 top-0 z-[26] flex flex-col overflow-y-auto bg-[#faf7f5] text-stone-900 dark:bg-[#0e0f11] dark:text-[#e8eaed] left-0 ${
        sidebarOpen ? "md:left-[272px]" : "md:left-14"
      }`}
    >
      <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center px-3 sm:px-5">
        <button onClick={onClose} aria-label="Kapat" className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]">
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-7 px-5 pb-16 pt-2">
        <h1 className="text-[28px] font-normal tracking-tight sm:text-[32px]">Hafızayı Mini'ye aktarın</h1>

        <section className="flex flex-col gap-3">
          <p className="flex items-center gap-3 text-[15px]">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-200 text-[12px] dark:bg-[#232426]">1</span>
            Bu istemi diğer yapay zekâ sağlayıcınızla olan sohbetinize kopyalayın
          </p>
          <div className={`${box} relative max-h-[170px] overflow-hidden p-4 pr-28 text-[14px] leading-relaxed text-stone-700 dark:text-[#c4c7c5]`}>
            <p className="whitespace-pre-line">{MEMORY_EXPORT_PROMPT}</p>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent dark:from-[#161718]" />
            <button onClick={copy} className="absolute bottom-3 right-3 flex h-10 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-[14px] font-medium hover:bg-stone-50 dark:border-[#3c3d40] dark:bg-[#1e1f20] dark:hover:bg-[#2b2c2f]">
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Kopyalandı" : "Kopyala"}
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <p className="flex items-center gap-3 text-[15px]">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-200 text-[12px] dark:bg-[#232426]">2</span>
            Yanıtı buraya yapıştırın
          </p>
          <div className={`${box} p-3`}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Bilgilerinizi buraya yapıştırın..."
              className="min-h-[130px] w-full resize-y bg-transparent px-1 py-1 text-[14px] outline-none placeholder:text-stone-400"
            />
            <div className="flex justify-end">
              <button
                onClick={add}
                disabled={text.trim().length < 10 || busy}
                className="flex h-10 items-center gap-2 rounded-full bg-[#2c4fb3] px-5 text-[14px] font-medium text-white transition hover:bg-[#3558c4] disabled:bg-stone-200 disabled:text-stone-400 dark:disabled:bg-[#2b2c2f] dark:disabled:text-[#6f7378]"
              >
                <Plus size={16} /> {busy ? "Ekleniyor..." : "Hafıza ekle"}
              </button>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-[15px] font-medium">Mini'nin şu an hatırladıkları</h2>
          {current ? (
            <div className={`${box} flex flex-col gap-3 p-4`}>
              <p className="whitespace-pre-line text-[14px] leading-relaxed text-stone-700 dark:text-[#c4c7c5]">{current}</p>
              <button
                onClick={() => {
                  if (!window.confirm("Mini'nin belleği silinsin mi?")) return;
                  setUserMemory(user, "");
                  setCurrent("");
                  toast("Hafıza silindi");
                }}
                className="w-fit text-[13px] text-red-600 hover:underline dark:text-red-400"
              >
                Hafızayı sil
              </button>
            </div>
          ) : (
            <p className="text-[14px] text-stone-500 dark:text-[#9aa0a6]">Henüz kayıtlı bir bilgi yok. Sohbet ettikçe Mini kendiliğinden öğrenir.</p>
          )}
        </section>
      </div>
    </div>
  );
}
