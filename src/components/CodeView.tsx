import React, { useState } from "react";
import { ArrowLeft, Check, Copy, Download, FolderCode, History, ShieldCheck, Sparkles, Terminal, Wrench } from "lucide-react";
import { toast } from "sonner";

/**
 * "Code" sayfası — Mini CLI'nin tanıtımı ve kurulumu.
 * CLI paketi /miniai-cli-0.1.0.tgz, kurulum betiği /install.sh olarak yayınlanır.
 */

const ORIGIN = "https://miniai-eta.vercel.app";
const INSTALL_CMD = `curl -fsSL ${ORIGIN}/install.sh | sh`;
const TGZ = "/miniai-cli-0.1.0.tgz";

const FEATURES = [
  { icon: Sparkles, title: "Otonom ajan", text: "Görevi planlar, uygular, doğrular ve hata olursa kendini düzeltir." },
  { icon: FolderCode, title: "Projenle çalışır", text: "Bulunduğun klasörde dosya okur, düzenler ve komut çalıştırır." },
  { icon: History, title: "Sohbet geçmişi", text: "/resume ile önceki oturumuna kaldığın yerden devam edersin." },
  { icon: ShieldCheck, title: "Onaylı çalıştırma", text: "Riskli komutlardan önce sana sorar." },
];

const COMMANDS: [string, string][] = [
  ["miniai", "Etkileşimli arayüzü açar"],
  ['miniai --agent "görev"', "Ajanı tek bir görevle çalıştırır"],
  ["/model", "Model seçer"],
  ["/resume", "Önceki sohbeti yükler"],
  ["/login", "Google hesabınla giriş yapar"],
  ["/clear", "Sohbeti temizler"],
];

const STEPS = [
  { n: "1", title: "Node.js 18 veya üstünü kur", text: "Terminalde node -v ile sürümü kontrol edebilirsin." },
  { n: "2", title: "Kurulum komutunu çalıştır", text: "Komut, miniai komutunu ~/.local/bin altına yerleştirir." },
  { n: "3", title: "Proje klasöründe miniai yaz", text: "Windows'ta WSL, Android'de Termux kullanabilirsin." },
];

function CopyBox({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      toast.success(`${label} kopyalandı`);
      setTimeout(() => setDone(false), 1800);
    } catch {
      toast.error("Kopyalanamadı, metni elle seç.");
    }
  };
  return (
    <div className="flex items-stretch overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-[#2b2c2f] dark:bg-[#161718]">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-4 py-3.5 font-mono text-[13px] text-stone-800 dark:text-[#e8eaed]">
        <span className="mr-2 select-none text-stone-400 dark:text-[#6f7378]">$</span>
        {text}
      </code>
      <button
        onClick={copy}
        aria-label={`${label} kopyala`}
        className="flex shrink-0 items-center gap-1.5 border-l border-stone-200 px-4 text-[13px] font-medium text-stone-700 transition hover:bg-stone-100 dark:border-[#2b2c2f] dark:text-[#c4c7c5] dark:hover:bg-[#232426]"
      >
        {done ? <Check size={15} /> : <Copy size={15} />}
        {done ? "Kopyalandı" : "Kopyala"}
      </button>
    </div>
  );
}

export default function CodeView({
  sidebarOpen,
  onClose,
}: {
  sidebarOpen: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className={`fixed bottom-0 right-0 top-0 z-[25] flex flex-col overflow-y-auto bg-[#faf7f5] text-stone-900 dark:bg-[#0e0f11] dark:text-[#e8eaed] left-0 ${
        sidebarOpen ? "md:left-[272px]" : "md:left-14"
      }`}
    >
      <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center px-3 sm:px-5">
        <button
          onClick={onClose}
          aria-label="Sohbete dön"
          title="Sohbete dön"
          className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f] md:invisible"
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-9 px-5 pb-16 pt-4">
        <header>
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-stone-700 shadow-sm dark:bg-[#1e1f20] dark:text-[#e8eaed]">
            <Terminal size={22} />
          </div>
          <h1 className="text-[28px] font-normal tracking-tight sm:text-[34px]">Mini Code</h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-600 dark:text-[#bdc1c6]">
            Mini'yi terminaline getir. Projenin klasöründe dosyaları okuyup düzenleyen, komut çalıştıran ve işi sonuna kadar götüren bir kodlama ajanı.
          </p>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-[15px] font-medium">Kur</h2>
          <CopyBox text={INSTALL_CMD} label="Kurulum komutu" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-stone-500 dark:text-[#9aa0a6]">
            <span>Node.js 18+ gerekir · macOS, Linux, WSL, Termux</span>
            <a href={TGZ} download className="inline-flex items-center gap-1.5 text-[#3558c4] hover:underline dark:text-[#8ab4f8]">
              <Download size={14} /> Paketi elle indir
            </a>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-[15px] font-medium">Başlarken</h2>
          <ol className="flex flex-col divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white dark:divide-[#2b2c2f] dark:border-[#2b2c2f] dark:bg-[#161718]">
            {STEPS.map((s) => (
              <li key={s.n} className="flex gap-4 px-4 py-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[12px] font-medium text-stone-600 dark:bg-[#232426] dark:text-[#c4c7c5]">
                  {s.n}
                </span>
                <div>
                  <p className="text-[14px] font-medium">{s.title}</p>
                  <p className="mt-0.5 text-[13px] text-stone-500 dark:text-[#9aa0a6]">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-[#2b2c2f] dark:bg-[#161718]">
              <Icon size={18} className="mb-2.5 text-stone-500 dark:text-[#9aa0a6]" />
              <p className="text-[14px] font-medium">{title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-stone-500 dark:text-[#9aa0a6]">{text}</p>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-[15px] font-medium">
            <Wrench size={15} className="text-stone-500 dark:text-[#9aa0a6]" /> Komutlar
          </h2>
          <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white dark:divide-[#2b2c2f] dark:border-[#2b2c2f] dark:bg-[#161718]">
            {COMMANDS.map(([cmd, desc]) => (
              <div key={cmd} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <code className="font-mono text-[13px]">{cmd}</code>
                <span className="text-[13px] text-stone-500 dark:text-[#9aa0a6]">{desc}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
