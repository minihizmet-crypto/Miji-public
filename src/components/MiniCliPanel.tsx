import React, { useState } from "react";
import { Terminal, Copy, Check, Download, Sparkles, ShieldCheck, History, Wrench } from "lucide-react";
import { toast } from "sonner";

const INSTALL_CMD = "curl -fsSL https://miniai-eta.vercel.app/install.sh | sh";
const TGZ_URL = "/miniai-cli-0.1.0.tgz";

const LOGO = [
  "█▀█▀█  █  █▀█▄  █    ▄▀█  █",
  "█ █ █  █  █  █  █   █▀▀█  █",
  "█   █  █  █  █  █   █  █  █",
  "▀   ▀  ▀  ▀  ▀  ▀   ▀  ▀  ▀",
];

const FEATURES = [
  { icon: Sparkles, title: "Otonom ajan", text: "Planla → uygula → doğrula → kurtar döngüsüyle görevi sonuna kadar götürür." },
  { icon: Wrench, title: "Dosya ve komut araçları", text: "Projenin klasöründe dosya okur, düzenler ve komut çalıştırır." },
  { icon: History, title: "Sohbet geçmişi", text: "/resume ile önceki sohbetine kaldığın yerden devam edersin." },
  { icon: ShieldCheck, title: "Tehlikeli işlerde onay", text: "Riskli komutlardan önce [e]vet / [h]ayır diye sorar." },
];

const COMMANDS: [string, string][] = [
  ["miniai", "TUI'yi aç"],
  ['miniai --agent "görev"', "Otonom ajanı doğrudan çalıştır"],
  ["/model", "Model seç"],
  ["/resume", "Önceki sohbeti yükle"],
  ["/login", "Google ile giriş yap"],
  ["/clear", "Sohbeti temizle"],
];

export default function MiniCliPanel() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_CMD);
      setCopied(true);
      toast.success("Kurulum komutu kopyalandı");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Kopyalanamadı, komutu elle seç.");
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Terminal penceresi */}
      <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-[#0b0d12] shadow-xl">
        <div className="flex items-center gap-1.5 px-3 py-2 bg-zinc-900/80 border-b border-zinc-800">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-[11px] text-zinc-500 font-mono">miniai — ~/projem</span>
        </div>
        <div className="p-4 font-mono text-[12px] leading-relaxed overflow-x-auto">
          <pre className="text-cyan-400 leading-tight mb-3 select-none">{LOGO.join("\n")}</pre>
          <div className="text-zinc-500">Mini AI CLI v0.1.0 · model: fast</div>
          <div className="mt-3"><span className="text-cyan-400">❯</span> <span className="text-zinc-100">giriş sayfasındaki hatayı düzelt</span></div>
          <div className="mt-2 text-fuchsia-400">📋 PLAN</div>
          <div className="text-zinc-300">1. Auth.tsx dosyasını oku{"\n"}2. Hatalı yönlendirmeyi düzenle{"\n"}3. Derlemeyi doğrula</div>
          <div className="mt-2 text-blue-400">  → read_file <span className="text-zinc-500">{`{"path":"src/pages/Auth.tsx"}`}</span></div>
          <div className="text-blue-400">  → edit_file <span className="text-zinc-500">{`{"path":"src/pages/Auth.tsx"}`}</span></div>
          <div className="mt-1 text-emerald-400">  ✓ DOĞRULAMA GEÇTİ <span className="text-zinc-500">(npm run build)</span></div>
          <div className="mt-3 text-zinc-500">Enter gönder · Esc ana ekran · /help yardım</div>
        </div>
      </div>

      {/* Kurulum */}
      <div className="rounded-2xl border border-neutral-200 dark:border-zinc-700 p-3 space-y-2">
        <div className="text-xs font-semibold text-neutral-800 dark:text-zinc-200 flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5" /> Tek komutla kur <span className="font-normal text-neutral-500">(Node.js 18+ gerekir)</span>
        </div>
        <div className="flex items-stretch gap-2">
          <code className="flex-1 min-w-0 rounded-xl bg-stone-950 px-3 py-2 text-[11px] text-emerald-300 font-mono overflow-x-auto whitespace-nowrap">{INSTALL_CMD}</code>
          <button onClick={copy} className="shrink-0 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-3 text-xs font-bold flex items-center gap-1.5" aria-label="Komutu kopyala">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Kopyalandı" : "Kopyala"}
          </button>
        </div>
        <a href={TGZ_URL} download className="inline-flex items-center gap-1.5 text-[11px] text-blue-600 dark:text-blue-400 hover:underline">
          <Download className="w-3.5 h-3.5" /> Paketi elle indir (miniai-cli-0.1.0.tgz)
        </a>
        <p className="text-[11px] text-neutral-500">Kurulumdan sonra terminalde <code className="font-mono">miniai</code> yaz. Windows'ta WSL, Android'de Termux kullan.</p>
      </div>

      {/* Özellikler */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-neutral-200 dark:border-zinc-700 p-3">
            <Icon className="w-4 h-4 text-violet-500 mb-1.5" />
            <div className="text-xs font-bold text-neutral-900 dark:text-zinc-100">{title}</div>
            <div className="text-[11px] text-neutral-500 dark:text-zinc-400 mt-0.5 leading-snug">{text}</div>
          </div>
        ))}
      </div>

      {/* Komutlar */}
      <div className="rounded-2xl border border-neutral-200 dark:border-zinc-700 divide-y divide-neutral-100 dark:divide-zinc-800">
        {COMMANDS.map(([cmd, desc]) => (
          <div key={cmd} className="flex items-center justify-between gap-3 px-3 py-2">
            <code className="text-[11px] font-mono text-neutral-900 dark:text-zinc-100">{cmd}</code>
            <span className="text-[11px] text-neutral-500 dark:text-zinc-400 text-right">{desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
