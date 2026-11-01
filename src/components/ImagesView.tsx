import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  Image as ImageIcon,
  Pencil,
  Plus,
  RefreshCw,
  RectangleHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";

/**
 * "Resimler" sayfası — Gemini'nin görüntü oluşturma ekranı gibi.
 * Üretim /api/image üzerinden ImagineDraw AI ile yapılır (anahtar yalnızca sunucuda).
 */

type Ratio = { id: string; label: string; w: number; h: number };
const RATIOS: Ratio[] = [
  { id: "1:1", label: "Kare", w: 1024, h: 1024 },
  { id: "16:9", label: "Yatay geniş", w: 1024, h: 576 },
  { id: "9:16", label: "Dikey", w: 576, h: 1024 },
  { id: "3:2", label: "Yatay", w: 768, h: 512 },
  { id: "3:4", label: "Portre", w: 768, h: 1024 },
];

const TEMPLATES: { id: string; title: string; prompt: string; bg: string }[] = [
  {
    id: "oyun-makinasi",
    title: "Oyun Makinası",
    prompt:
      "Neon ışıklı bir atari salonunda, arcade makinelerinin önünde gülümseyen bir kişi, sinematik ışık, canlı renkler",
    bg: "linear-gradient(160deg,#1b1464 0%,#7b2ff7 45%,#ff4fa3 100%)",
  },
  {
    id: "kil",
    title: "Kil",
    prompt:
      "Kil animasyon tarzında, yün kazaklı, gözlüklü bir karakter kitaplı bir odada kahve içiyor, sıcak ışık, el yapımı doku",
    bg: "linear-gradient(160deg,#6b4a3a 0%,#c98f6b 50%,#f0c9a4 100%)",
  },
  {
    id: "on-sira",
    title: "Ön sıra",
    prompt:
      "Moda defilesinin ön sırasında oturan şık giyimli bir kişi, etrafta kamera flaşları, editoryal fotoğraf",
    bg: "linear-gradient(160deg,#0f0f12 0%,#3a3a44 55%,#8d8d9b 100%)",
  },
  {
    id: "origami",
    title: "Origami",
    prompt:
      "Katlanmış kâğıttan yapılmış origami portre heykeli, keskin geometrik yüzeyler, yumuşak stüdyo ışığı",
    bg: "linear-gradient(160deg,#a86b00 0%,#f2b632 55%,#ffe08a 100%)",
  },
  {
    id: "ahsap",
    title: "Ahşap",
    prompt:
      "Elle oyulmuş ahşap heykel, sakallı yaşlı bir denizci portresi, ayrıntılı doku, müze ışığı",
    bg: "linear-gradient(160deg,#3b2410 0%,#8a5a2b 55%,#c99a62 100%)",
  },
  {
    id: "cizgi-roman",
    title: "Çizgi roman",
    prompt:
      "Çizgi roman kapağı tarzında, genç bir kahraman gece şehrinin çatısında, kalın çizgiler, canlı yarım ton dokusu",
    bg: "linear-gradient(160deg,#0b3d91 0%,#1f7ae0 50%,#f9d423 100%)",
  },
  {
    id: "suluboya",
    title: "Suluboya",
    prompt: "Suluboya peyzaj, sisli dağlar ve göl, yumuşak pastel renkler, kâğıt dokusu",
    bg: "linear-gradient(160deg,#2a7f8f 0%,#7fc8c0 50%,#f4e3b1 100%)",
  },
];


export interface ImagesViewProps {
  sidebarOpen: boolean;
  onClose: () => void;
  onUpgrade: () => void;
}

type Phase = "compose" | "generating" | "done" | "error";
type Result = { url: string; prompt: string; ratio: Ratio; seed: number };

export const ImagesView: React.FC<ImagesViewProps> = ({ sidebarOpen, onClose, onUpgrade }) => {
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState<Ratio>(RATIOS[0]);
  const [ratioOpen, setRatioOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("compose");
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<Result | null>(null);
  const [gallery, setGallery] = useState<Result[]>([]);
  const [pending, setPending] = useState<{ prompt: string; ratio: Ratio } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ratioRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (!ratioOpen) return;
    const close = (e: MouseEvent) => {
      if (ratioRef.current && !ratioRef.current.contains(e.target as Node)) setRatioOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [ratioOpen]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [prompt, phase]);

  const generate = useCallback(
    async (text: string, r: Ratio, seedIn?: number) => {
      const clean = text.trim();
      if (!clean) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const seed = seedIn ?? Math.floor(Math.random() * 1_000_000);
      setPending({ prompt: clean, ratio: r });
      setError("");
      setPhase("generating");
      try {
        const { translateAndEnhanceImagePrompt } = await import("@/utils/imagePromptTranslator");
        const enPrompt = await translateAndEnhanceImagePrompt(clean);
        const qs = new URLSearchParams({ prompt: enPrompt, ratio: r.id, seed: String(seed) });
        const res = await fetch(`/api/image?${qs.toString()}`, { signal: ctrl.signal });
        const type = res.headers.get("content-type") || "";
        if (!res.ok || !type.startsWith("image/")) {
          let msg = "Şu an görsel üretilemedi. Biraz sonra tekrar dene.";
          try {
            const j = await res.json();
            if (j?.error) msg = String(j.error);
          } catch {
            /* gövde JSON değil */
          }
          throw new Error(msg);
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        urlsRef.current.push(url);
        const result: Result = { url, prompt: clean, ratio: r, seed };
        setCurrent(result);
        setGallery((g) => [result, ...g].slice(0, 12));
        setPhase("done");
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        setError(e?.message || "Görsel üretilemedi.");
        setPhase("error");
      }
    },
    []
  );

  const submit = () => {
    if (!prompt.trim() || phase === "generating") return;
    generate(prompt, ratio);
  };

  const download = (r: Result) => {
    const a = document.createElement("a");
    a.href = r.url;
    a.download = `mini-gorsel-${r.seed}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("Görsel indiriliyor");
  };

  const reset = () => {
    abortRef.current?.abort();
    setPhase("compose");
    setError("");
  };

  const useTemplate = (t: (typeof TEMPLATES)[number]) => {
    setPrompt(t.prompt);
    setTimeout(() => taRef.current?.focus(), 30);
  };

  const aspectStyle = (r: Ratio): React.CSSProperties => ({ aspectRatio: `${r.w} / ${r.h}` });

  const composer = (
    <div className="w-full max-w-[660px] rounded-[28px] bg-white shadow-[0_2px_14px_rgba(0,0,0,0.12)] dark:bg-[#1e1f20] dark:shadow-[0_2px_14px_rgba(0,0,0,0.35)]">
      <div className="px-5 pb-1 pt-4">
        <textarea
          ref={taRef}
          value={prompt}
          rows={1}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Resminizi tarif edin"
          className="block max-h-40 w-full resize-none bg-transparent text-base text-stone-900 outline-none placeholder:text-stone-400 dark:text-[#e8eaed] dark:placeholder:text-[#9aa0a6]"
        />
      </div>
      <div className="flex items-center gap-2 px-3 pb-3 pt-1">
        <span className="flex h-10 items-center gap-2 rounded-full bg-stone-100 px-3.5 text-[14px] font-medium text-stone-700 dark:bg-[#2b2c2f] dark:text-[#e8eaed]">
          <ImageIcon size={18} /> Resimler
        </span>
        <div className="flex-1" />
        <span className="hidden text-[14px] text-stone-500 dark:text-[#9aa0a6] sm:block">
          <span className="text-stone-800 dark:text-[#e8eaed]">Mini</span> Görsel
        </span>
        <button
          type="button"
          onClick={submit}
          disabled={!prompt.trim() || phase === "generating"}
          title="Oluştur"
          aria-label="Oluştur"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2c4fb3] text-white transition hover:bg-[#3558c4] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowUp size={20} strokeWidth={2.2} />
        </button>
      </div>
      <div className="relative px-3 pb-3" ref={ratioRef}>
        <button
          type="button"
          onClick={() => setRatioOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={ratioOpen}
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-stone-200 text-[14px] text-stone-700 transition hover:bg-stone-50 dark:border-[#3a3b3f] dark:text-[#e8eaed] dark:hover:bg-[#26272a]"
        >
          <RectangleHorizontal size={16} />
          <span>
            En-boy oranı
            <span className="text-stone-500 dark:text-[#9aa0a6]"> · {ratio.id}</span>
          </span>
          <ChevronDown size={16} className={`transition ${ratioOpen ? "rotate-180" : ""}`} />
        </button>
        {ratioOpen && (
          <div
            role="menu"
            className="absolute bottom-full left-3 right-3 z-30 mb-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-[#3a3b3f] dark:bg-[#2b2c2f]"
          >
            {RATIOS.map((r) => (
              <button
                key={r.id}
                role="menuitemradio"
                aria-checked={ratio.id === r.id}
                onClick={() => {
                  setRatio(r);
                  setRatioOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] text-stone-800 transition hover:bg-stone-100 dark:text-[#e8eaed] dark:hover:bg-[#35363a]"
              >
                <span
                  className="inline-block rounded-[3px] border border-stone-400 dark:border-[#9aa0a6]"
                  style={{ width: r.w >= r.h ? 22 : (22 * r.w) / r.h, height: r.h >= r.w ? 22 : (22 * r.h) / r.w }}
                />
                <span className="flex-1">
                  {r.id} <span className="text-stone-500 dark:text-[#9aa0a6]">· {r.label}</span>
                </span>
                {ratio.id === r.id && <Check size={18} className="text-blue-500" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`fixed bottom-0 right-0 top-0 z-[25] flex flex-col overflow-y-auto bg-[#faf7f5] text-stone-900 dark:bg-[#0e0f11] dark:text-[#e8eaed] left-0 ${
        sidebarOpen ? "md:left-[272px]" : "md:left-14"
      }`}
      style={{
        backgroundImage:
          "radial-gradient(ellipse 70% 55% at 50% 58%, rgba(32,70,190,0.30), rgba(16,26,80,0.14) 55%, transparent 80%)",
      }}
    >
      {/* Üst şerit */}
      <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between px-3 sm:px-5">
        <button
          onClick={onClose}
          aria-label="Sohbete dön"
          title="Sohbete dön"
          className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f] md:invisible"
        >
          <ArrowLeft size={20} />
        </button>
        <button
          onClick={onUpgrade}
          className="flex h-10 items-center gap-2 rounded-full bg-[#2c4fb3] px-5 text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#3558c4]"
        >
          <Sparkles size={16} className="fill-white" /> Yükselt
        </button>
      </div>

      {/* İçerik */}
      <div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col items-center px-4 pb-6">
        {phase === "compose" && (
          <div className="flex w-full flex-1 flex-col items-center justify-center gap-5 pb-4 pt-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-stone-700 shadow-sm dark:bg-[#1e1f20] dark:text-[#e8eaed]">
              <ImageIcon size={22} />
            </div>
            <div className="text-center">
              <h1 className="text-[28px] font-normal tracking-tight sm:text-[32px]">Görüntü oluşturun</h1>
              <p className="mx-auto mt-3 max-w-md text-[15px] text-stone-600 dark:text-[#bdc1c6]">
                Bir şablon deneyin veya bir fikir açıklayın. Mini ile oluşturun.
              </p>
            </div>
            {composer}
            {gallery.length > 0 && (
              <div className="flex w-full max-w-[660px] flex-col gap-2">
                <p className="px-1 text-[13px] text-stone-500 dark:text-[#9aa0a6]">Bu oturumda oluşturduklarınız</p>
                <div className="no-scrollbar flex gap-2 overflow-x-auto">
                  {gallery.map((g, i) => (
                    <button
                      key={g.url}
                      onClick={() => {
                        setCurrent(g);
                        setPending({ prompt: g.prompt, ratio: g.ratio });
                        setPhase("done");
                      }}
                      title={g.prompt}
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-stone-200 dark:border-[#3a3b3f]"
                    >
                      <img src={g.url} alt={`Görsel ${i + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {phase === "compose" && (
          <div className="no-scrollbar mt-auto flex w-full max-w-[860px] gap-2.5 overflow-x-auto pb-1 pt-4">
            {TEMPLATES.map((t) => (
              <button
                key={t.title}
                onClick={() => useTemplate(t)}
                className="group relative h-[168px] w-[124px] shrink-0 overflow-hidden rounded-[28px] text-left transition hover:scale-[1.03]"
                style={{ background: t.bg }}
                title={t.prompt}
              >
                <img
                  src={`/templates/${t.id}.jpg`}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-3.5 right-2 text-[15px] font-semibold leading-tight text-white drop-shadow">
                  {t.title}
                </span>
              </button>
            ))}
          </div>
        )}

        {phase === "generating" && pending && (
          <div className="flex w-full max-w-[640px] flex-1 flex-col gap-4 pt-2">
            <div className="flex items-center gap-3 text-[16px]">
              <span className="mini-gen-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Resminiz oluşturuluyor
            </div>
            <div
              className="mini-skeleton w-full overflow-hidden rounded-[28px] bg-stone-200 dark:bg-[#161718]"
              style={{ ...aspectStyle(pending.ratio), maxHeight: "68vh" }}
            />
            <p className="line-clamp-2 text-[13px] text-stone-500 dark:text-[#9aa0a6]">{pending.prompt}</p>
            <div>
              <button
                onClick={reset}
                className="rounded-full px-4 py-2 text-[14px] text-stone-600 transition hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"
              >
                İptal
              </button>
            </div>
          </div>
        )}

        {phase === "error" && (
          <div className="flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-400">
              <X size={24} />
            </div>
            <p className="text-[17px]">Görsel oluşturulamadı</p>
            <p className="text-[14px] text-stone-600 dark:text-[#bdc1c6]">{error}</p>
            <div className="flex gap-2">
              <button
                onClick={() => pending && generate(pending.prompt, pending.ratio)}
                className="flex h-10 items-center gap-2 rounded-full bg-[#2c4fb3] px-5 text-[14px] font-medium text-white transition hover:bg-[#3558c4]"
              >
                <RefreshCw size={16} /> Tekrar dene
              </button>
              <button
                onClick={reset}
                className="h-10 rounded-full bg-stone-200/70 px-5 text-[14px] transition hover:bg-stone-300/70 dark:bg-[#2b2c2f] dark:hover:bg-[#35363a]"
              >
                Geri dön
              </button>
            </div>
          </div>
        )}

        {phase === "done" && current && (
          <div className="flex w-full max-w-[680px] flex-1 flex-col items-center gap-4 pt-2">
            <img
              src={current.url}
              alt={current.prompt}
              className="w-full rounded-[28px] bg-[#161718] object-contain shadow-2xl"
              style={{ ...aspectStyle(current.ratio), maxHeight: "68vh" }}
            />
            <p className="w-full text-[14px] text-stone-600 dark:text-[#bdc1c6]">{current.prompt}</p>
            <div className="flex w-full flex-wrap items-center gap-2">
              <button
                onClick={() => download(current)}
                className="flex h-10 items-center gap-2 rounded-full bg-[#2c4fb3] px-5 text-[14px] font-medium text-white transition hover:bg-[#3558c4]"
              >
                <Download size={16} /> İndir
              </button>
              <button
                onClick={() => generate(current.prompt, current.ratio)}
                className="flex h-10 items-center gap-2 rounded-full bg-stone-200/70 px-4 text-[14px] transition hover:bg-stone-300/70 dark:bg-[#2b2c2f] dark:hover:bg-[#35363a]"
              >
                <RefreshCw size={16} /> Yeniden oluştur
              </button>
              <button
                onClick={() => {
                  setPrompt(current.prompt);
                  setRatio(current.ratio);
                  reset();
                  setTimeout(() => taRef.current?.focus(), 30);
                }}
                className="flex h-10 items-center gap-2 rounded-full bg-stone-200/70 px-4 text-[14px] transition hover:bg-stone-300/70 dark:bg-[#2b2c2f] dark:hover:bg-[#35363a]"
              >
                <Pencil size={16} /> Metni düzenle
              </button>
              <button
                onClick={() => {
                  setPrompt("");
                  reset();
                }}
                className="flex h-10 items-center gap-2 rounded-full px-4 text-[14px] text-stone-600 transition hover:bg-stone-200/70 dark:text-[#bdc1c6] dark:hover:bg-[#2b2c2f]"
              >
                <Plus size={16} /> Yeni görüntü
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImagesView;
