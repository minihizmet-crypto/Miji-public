import React, { useState, useEffect } from "react";
import {
  Sparkle, CheckCircle2, Layers, KeyRound, ChevronRight, ChevronDown, Eye, ShieldCheck, Globe,
  Zap, Download, ImageIcon, FileText, Loader2, Play, Video, X, ExternalLink, RefreshCw,
  FolderTree, Database, Code2, Sparkles, Box, ThumbsUp, ThumbsDown, Copy, Check, Volume2, VolumeX,
  Share2, Send, Pencil, MoreHorizontal, FileCode2, Terminal as TermIcon
} from "lucide-react";
import { toast } from "sonner";
import { Msg, ProjectFile } from "../types";
import { exportProjectToZip } from "../utils";
import { GeminiImageGeneratorCard } from "./GeminiImageGeneratorCard";
import { NvidiaVideoGeneratorCard } from "./NvidiaVideoGeneratorCard";
import { speakNeuralUtterance, stopNeuralSpeech } from "@/services/neuralVoiceService";
import { PresentationPreview } from "./PresentationPreview";
import DevinAgentView from "./DevinAgentView";
import { HighlightText } from "@/components/ui/highlight-text";
import { MarkdownRenderer, copyTextToClipboard } from "./MarkdownRenderer";
import { FadeText } from "./FadeText";
import { MusicCard } from "./MusicCard";
import { stripInternalText } from "@/lib/cleanText";

export type MessageItemProps = {
  message: Msg;
  isStreaming?: boolean;
  onImageClick?: (url: string) => void;
  onEditUserMessage?: (text: string) => void;
  onOpenFile?: (path: string) => void;
  onRevertAndResend?: (newText: string) => void;
  onAgentApprove?: (msg: Msg, approved: boolean) => void;
};

// — Önemli metin vurgusu: AI cevabındaki önemli kelime/ifade ve tırnaklı yerleri fosforlu kalemle boyar —
const AI_LIME_WORDS = ["sınırsız","ücretsiz","güvenli","başarılı","hazır","kazandı","en iyi"];
const AI_YELLOW_WORDS = ["önemli","önemlidir","dikkat","kritik","mutlaka","gerekli"];
const AI_LIME_PHRASES = ["Mini AI Inc","Mini AI"];
const AI_LIME_SET = new Set([...AI_LIME_PHRASES.map((s) => s.toLowerCase()), ...AI_LIME_WORDS]);
const AI_YELLOW_SET = new Set(AI_YELLOW_WORDS);
const AI_HL_ALL = [...AI_LIME_PHRASES, ...AI_LIME_WORDS, ...AI_YELLOW_WORDS].sort((a, b) => b.length - a.length);
const AI_HL_RE = new RegExp("\\b(" + AI_HL_ALL.join("|") + ")\\b", "i");

let hlBudget = 2;
function hlMark(text: React.ReactNode, variant: "lime" | "yellow", key: string): React.ReactNode {
  if (hlBudget <= 0) return text;
  hlBudget--;
  return <HighlightText key={key} className="scale-x-100" variant={variant}>{text}</HighlightText>;
}

function renderImportantText(text: string): React.ReactNode {
  if (!text) return text;
  // 1) Yapay zekanin tirnakla isaretledigi onemli yerler -> SARI fosforlu
  const quoteRe = /(['"“”‘’])([^'"“”‘’]+?)\1/g;
  const chunks: React.ReactNode[] = [];
  let last = 0;
  let qk = 0;
  let m: RegExpExecArray | null;
  while ((m = quoteRe.exec(text)) !== null) {
    if (m.index > last) chunks.push(text.slice(last, m.index));
    chunks.push(hlMark(m[2], "yellow", "q" + qk++));
    last = m.index + m[0].length;
    if (m[0].length === 0) quoteRe.lastIndex++;
  }
  if (last < text.length) chunks.push(text.slice(last));
  if (chunks.length === 0) chunks.push(text);
  // 2) Kalan metinde onemli kelime / ifadeleri fosforla
  return chunks.map((c, i) => {
    if (typeof c !== "string") return c;
    const parts = c.split(AI_HL_RE);
    if (parts.length === 1) return c;
    return parts.map((p, j) => {
      if (!p || /^\s*$/.test(p)) return p;
      const low = p.trim().toLowerCase("tr");
      let variant: "lime" | "yellow" | null = null;
      if (AI_LIME_SET.has(low)) variant = "lime";
      else if (AI_YELLOW_SET.has(low)) variant = "yellow";
      if (!variant) return p;
      return hlMark(p, variant, "k" + i + "-" + j);
    });
  });
}
function formatTimestamp(timestamp?: number | string): string {
  if (!timestamp) {
    const now = new Date();
    return now.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  const d = typeof timestamp === "number" ? new Date(timestamp) : new Date(timestamp);
  if (isNaN(d.getTime())) {
    return String(timestamp);
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

export function MessageItem({ message: m, isStreaming, onImageClick, onEditUserMessage, onOpenFile, onRevertAndResend, onAgentApprove }: MessageItemProps) {
  const [typedChat, setTypedChat] = useState("");
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(null);
  const [copied, setCopied] = useState(false);
  const [userCopied, setUserCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isGlobalMuted, setIsGlobalMuted] = useState(() => typeof window !== "undefined" && localStorage.getItem("mini_ai_muted") === "1");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editText, setEditText] = useState(m.chat || "");

  useEffect(() => {
    const handleMuteChange = (event: Event) => {
      const detail = (event as CustomEvent<{ muted?: boolean }>).detail;
      setIsGlobalMuted(Boolean(detail?.muted));
      if (detail?.muted) {
        stopNeuralSpeech();
        setIsSpeaking(false);
      }
    };
    window.addEventListener("mini:mute-changed", handleMuteChange);
    return () => window.removeEventListener("mini:mute-changed", handleMuteChange);
  }, []);

  const hasMultiFiles = m.projectFiles && m.projectFiles.length > 0;
  const hasSql = m.databaseQueries && m.databaseQueries.length > 0;
  const isSaas = hasMultiFiles || !!m.projectName || hasSql;

  useEffect(() => {
    // Show the assistant text directly. The old typewriter would re-type (erase +
    // retype) the whole message on every m.chat update and leave the caret stuck;
    // now we render the text as-is and the animated caret is driven by the real
    // `isStreaming` prop so it appears while generating and disappears when done.
    setTypedChat(m.chat);
  }, [m.chat]);

  // Model bazen "<thinking>...</thinking>" veya "thinking ... response" biçimiyle iç düşüncesini yazar.
  // İki biçimi de ana sohbetten ayırıp ayrı (katlanır) düşünce alanına taşıyoruz.
  const THINK_HTML_RE = /<\s*thinking\s*>([\s\S]*?)<\s*\/\s*thinking\s*>/gi;
  const thinkBlockRe = /^\s*[.\-*•]?\s*(?:thinking|düşünme)\b[\s\S]*?\bresponse\b/i;
  let thoughtContent: string | null = null;
  const htmlMatch = (m.chat || "").match(THINK_HTML_RE);
  const blockMatch = (m.chat || "").match(thinkBlockRe);
  // Akış sürerken "thinking ..." başladı ama kapanış ("response") henüz gelmediyse: hepsi düşüncedir, ana metne SIZMASIN.
  const openThink = !blockMatch && !(htmlMatch && htmlMatch.length) && /^\s*[.\-*•]?\s*(?:thinking|düşünme)\b/i.test(m.chat || "");
  if (openThink) {
    thoughtContent = String(m.chat || "").replace(/^\s*[.\-*•]?\s*(?:thinking|düşünme)\b/i, "").trim() || null;
  } else if (blockMatch && blockMatch[0]) {
    thoughtContent = blockMatch[0]
      .replace(/^\s*[.\-*•]?\s*(?:thinking|düşünme)\b/i, "")
      .replace(/\s*\bresponse\b\s*$/i, "")
      .trim() || null;
  } else if (htmlMatch && htmlMatch.length) {
    thoughtContent = htmlMatch[htmlMatch.length - 1].replace(/<\s*\/?\s*thinking\s*>/gi, "").trim() || null;
  }
  let rawChatWithoutThink = String(m.chat || "")
    .replace(THINK_HTML_RE, "")
    .replace(thinkBlockRe, "")
    .replace(/<\s*thinking\s*>[\s\S]*$/i, "")
    .replace(/<\s*\/?\s*think(ing)?\s*>/gi, "")
    .replace(/^\s*\bresponse\b\s*/i, "")
    .trim();
  if (openThink) rawChatWithoutThink = "";
  rawChatWithoutThink = stripInternalText(rawChatWithoutThink);
  // GÜVENLİK: cevap yanlışlıkla düşünce bloğuna yazıldıysa ana metin boş kalır.
  // Böyle durumlarda düşünceyi ana cevap olarak göster (düşünceyi sakla).
  if (thoughtContent && (!rawChatWithoutThink || rawChatWithoutThink.length < 2) && !(isStreaming && openThink)) {
    rawChatWithoutThink = thoughtContent;
    thoughtContent = null;
  }
  const isGeneratingImg = rawChatWithoutThink ? (rawChatWithoutThink.includes("tasarlanıyor") || rawChatWithoutThink.includes("oluşturuluyor") || rawChatWithoutThink.includes("görseliniz")) && !rawChatWithoutThink.includes("![") : false;
  const mdImageMatch = rawChatWithoutThink ? rawChatWithoutThink.match(/!\[.*?\]\((.*?)\)/) : null;
  const imageUrl = mdImageMatch ? mdImageMatch[1] : m.attachments?.find(a => a.kind === "image")?.data;
  const cleanChatText = rawChatWithoutThink ? rawChatWithoutThink.replace(/!\[.*?\]\(.*?\)/g, "").trim() : "";

  // Ajan mesajlarındaki gerçek asistan metnini ayıkla (m.chat boş olsa bile çalışsın)
  const agentResponseText = React.useMemo(() => {
    if (!m.autoEvents || !m.autoEvents.length) return "";
    let text = "";
    for (const ev of m.autoEvents) {
      const d: any = ev.data || ev;
      if (ev.type === "response_delta" && d.text) text += d.text;
      else if (ev.type === "response" && d.text) text = d.text;
      else if (ev.type === "task_complete" && d.response) text = d.response;
    }
    return text.trim();
  }, [m.autoEvents]);

  const effectiveAssistantText = cleanChatText || agentResponseText || m.chat || "";

  const handleCopy = async () => {
    const textToCopy = effectiveAssistantText;
    if (!textToCopy) return;
    const ok = await copyTextToClipboard(textToCopy);
    if (ok) {
      setCopied(true);
      toast.success("Metin panoya kopyalandı");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Kopyalama başarısız oldu");
    }
  };

  const handleCopyUserText = async () => {
    if (!m.chat) return;
    const ok = await copyTextToClipboard(m.chat);
    if (ok) {
      setUserCopied(true);
      toast.success("Kopyalandı");
      setTimeout(() => setUserCopied(false), 2000);
    } else {
      toast.error("Kopyalama başarısız oldu");
    }
  };

  const handleShare = async () => {
    const textToShare = effectiveAssistantText;
    if (!textToShare) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Mini AI Yanıtı",
          text: textToShare,
        });
      } catch (_) {}
    } else {
      await handleCopy();
    }
  };

  const handleToggleSpeak = async () => {
    if (isGlobalMuted) {
      toast.info("Ses kapalı. Üstteki ses düğmesinden açabilirsin.");
      return;
    }
    if (isSpeaking) {
      stopNeuralSpeech();
      setIsSpeaking(false);
      return;
    }
    const textToSpeak = effectiveAssistantText;
    if (!textToSpeak) return;

    setIsSpeaking(true);
    try {
      await speakNeuralUtterance(textToSpeak, "ece", 1.0);
    } catch (_) {
    } finally {
      setIsSpeaking(false);
    }
  };

  const renderRichChatContent = (rawText: string) => {
    hlBudget = 2;
    if (!rawText) return null;
    const lines = rawText.split("\n");
    return lines.map((line, idx) => {
      const trimmed = line.trim();

      const listMatch = trimmed.match(/^(\d+\.|\*|-)\s+(.*)$/);
      if (listMatch) {
        const bullet = listMatch[1];
        const rest = listMatch[2];
        return (
          <div key={idx} className="flex items-start gap-2.5 my-1.5 text-[14.5px] leading-relaxed">
            <span className="font-semibold text-neutral-500 shrink-0 select-none">{bullet}</span>
            <div className="flex-1">{renderInlineCodeAndBold(rest)}</div>
          </div>
        );
      }

      const subBulletMatch = trimmed.match(/^([•·])\s+(.*)$/);
      if (subBulletMatch) {
        return (
          <div key={idx} className="flex items-start gap-2.5 my-1 pl-4 text-[14px] text-neutral-700 dark:text-zinc-300 leading-relaxed">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 dark:bg-zinc-500 mt-2 shrink-0 select-none" />
            <div className="flex-1">{renderInlineCodeAndBold(subBulletMatch[2])}</div>
          </div>
        );
      }

      return (
        <div key={idx} className={trimmed === "" ? "h-2" : "leading-relaxed text-[15px]"}>
          {renderInlineCodeAndBold(line)}
        </div>
      );
    });
  };

  const HL_VARIANTS = ["lime", "yellow", "pink", "cyan", "orange"] as const;

  // ── Bağlantı güzelleştirici: ham .com yerine başlıklı, tıklanabilir link kutusu ──
  // Hem [metin](url) markdown formunu hem de ham URL'leri yakalar; tıklayınca siteye gider.
  function friendlyLinkLabel(url: string, mdLabel?: string): string {
    if (mdLabel && mdLabel.trim()) return mdLabel.trim();
    try {
      const host = new URL(url).hostname;
      // www + TLD + bilinen sağlayıcı eklerini at → okunaklı başlık üret
      const parts = host
        .replace(/^www\./i, "")
        .split(".")
        .filter((p) => p && !/^(com|net|org|io|app|html|vercel|web|ai|tr|co|dev|site)$/i.test(p));
      const label = (parts.join(" ") || host.replace(/^www\./i, "")).replace(/[-_]/g, " ");
      return label.replace(/\b\w/g, (c) => c.toUpperCase()).trim().slice(0, 28) || "Bağlantı";
    } catch {
      return "Bağlantı";
    }
  }

  const renderWithLinks = (text: string): React.ReactNode[] => {
    // 1) Markdown link: [metin](url)
    const mdRe = /\[([^\]]+)\]\(((?:https?:\/\/|www\.)[^\s)]+)\)/g;
    // 2) Ham URL: https://... ya da www....
    const urlRe = /((?:https?:\/\/|www\.)[^\s<>()"']+)/g;
    const out: React.ReactNode[] = [];
    let cursor = 0;
    const recombined = text.replace(mdRe, (full, label: string, url: string) => {
      return `\u0000${label}\u0001${url}\u0002`;
    });
    const parts = recombined.split(/(\u0000[^\u0002]*\u0002)/g);
    parts.forEach((seg) => {
      if (!seg) return;
      if (seg.startsWith("\u0000")) {
        const inner = seg.slice(1, -1).split("\u0001");
        const label = inner[0];
        const url = inner[1] || "";
        out.push(renderLink(url, label));
        return;
      }
      // ham URL'leri ayır
      let m: RegExpExecArray | null;
      let last = 0;
      let any = false;
      const re = new RegExp("(" + urlRe.source + ")");
      while ((m = re.exec(seg)) !== null) {
        any = true;
        if (m.index > last) out.push(<span key={"t" + cursor++}>{renderImportantText(seg.slice(last, m.index))}</span>);
        out.push(renderLink(m[1].replace(/[\.,;:!?]+$/, "")));
        last = m.index + m[1].length;
        if (m[1].length === 0) re.lastIndex++;
      }
      if (any) {
        if (last < seg.length) out.push(<span key={"t" + cursor++}>{renderImportantText(seg.slice(last))}</span>);
      } else {
        out.push(<span key={"t" + cursor++}>{renderImportantText(seg)}</span>);
      }
    });
    return out;
  };

  const renderLink = (url: string, mdLabel?: string) => {
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return (
      <a
        key={`l${cursorForLink++}`}
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 dark:bg-zinc-800 border border-neutral-200/80 dark:border-zinc-700/80 px-2.5 py-0.5 mx-0.5 align-middle text-[12.5px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-zinc-700/70 hover:text-sky-800 dark:hover:text-sky-200 transition-colors underline-offset-2"
        title={href}
      >
        <ExternalLink className="w-3 h-3 shrink-0" />
        {friendlyLinkLabel(href, mdLabel)}
      </a>
    );
  };
  let cursorForLink = 0;

  const renderInlineCodeAndBold = (text: string) => {
    const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
    return parts.map((part, pIdx) => {
      if (part.startsWith("`") && part.endsWith("`")) {
        const codeText = part.slice(1, -1);
        return (
          <code
            key={pIdx}
            className="px-1.5 py-0.5 mx-0.5 rounded-md bg-neutral-100 dark:bg-zinc-800 text-neutral-900 dark:text-zinc-200 border border-neutral-200/80 dark:border-zinc-700/80 font-mono text-[13px] font-medium inline-block"
          >
            {codeText}
          </code>
        );
      }
      if (part.startsWith("**") && part.endsWith("**")) {
        const word = part.slice(2, -2);
        const variant = HL_VARIANTS[pIdx % HL_VARIANTS.length];
        return (
          <strong key={pIdx} className="font-bold text-neutral-900 dark:text-zinc-100">
            <HighlightText variant={variant}>{word}</HighlightText>
          </strong>
        );
      }
      return <span key={pIdx}>{renderWithLinks(part)}</span>;
    });
  };

  // ── 1. KULLANICI MESAJI (USER BUBBLE & INLINE 574.PNG DÜZENLEYİCİ) ──
  if (m.role === "user") {
    const formattedTimestamp = formatTimestamp(m.createdAt);

    if (isEditModalOpen) {
      return (
        <div className="w-full flex justify-end animate-fade-in my-3.5 select-text">
          {/* 574.png Görselindeki Birebir İçi Dolu Kart */}
          <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 border border-neutral-200 dark:border-zinc-800 rounded-[24px] p-5 sm:p-6 shadow-xl space-y-3.5">
            <h3 className="text-base font-bold text-neutral-900 dark:text-zinc-100 tracking-tight">
              Mesajı düzenle ve yeniden gönder?
            </h3>
            <div className="rounded-2xl border-2 border-blue-400 dark:border-blue-500 bg-white dark:bg-zinc-950 overflow-hidden shadow-2xs">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={3}
                autoFocus
                className="w-full p-4 text-[14.5px] leading-relaxed text-neutral-900 dark:text-zinc-100 placeholder-neutral-400 bg-transparent resize-none outline-none font-sans"
                placeholder="Mesajınızı düzenleyin..."
              />
            </div>
            <p className="text-xs text-neutral-500 dark:text-zinc-400 leading-relaxed">
              Mesajınız güncellenecek ve sohbet buradan devam edecek. Bu noktadan sonraki değişiklikler sohbette kalır ve dilediğiniz zaman tekrar uygulanabilir.
            </p>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-neutral-700 dark:text-zinc-300 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (editText.trim()) {
                    setIsEditModalOpen(false);
                    if (onRevertAndResend) {
                      onRevertAndResend(editText.trim());
                    } else if (onEditUserMessage) {
                      onEditUserMessage(editText.trim());
                    }
                  }
                }}
                className="px-5 py-2 rounded-full text-sm font-semibold border border-neutral-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-neutral-900 dark:text-zinc-100 hover:bg-neutral-50 dark:hover:bg-zinc-750 shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                Düzenle ve Yeniden Gönder
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-end animate-fade-in my-3.5 group select-text">
        {/* Yuvarlatılmış & Dışarı Çıkmış Efektli Şık Beyaz Baloncuk */}
        <div className="mini-user-bubble max-w-[85%] md:max-w-[75%] rounded-[24px] px-5 py-3 bg-[#eceae6] dark:bg-[#28292c] text-neutral-900 dark:text-[#e8eaed] text-[16px] font-normal leading-[22px] tracking-normal">
          {m.attachments && m.attachments.length > 0 && (
            <div className="pb-2 mb-2 border-b border-neutral-100 dark:border-zinc-800 space-y-2">
              {m.attachments.map((a, j) => (
                a.kind === "image" ? (
                  <button
                    key={j}
                    type="button"
                    onClick={() => onImageClick?.(a.data)}
                    className="block w-full max-w-[360px] overflow-hidden rounded-2xl border border-neutral-200/90 dark:border-zinc-800 bg-neutral-50 dark:bg-zinc-950 shadow-sm hover:shadow-md transition-shadow cursor-pointer text-left"
                    title="Görseli büyüt"
                  >
                    <img
                      src={a.data}
                      alt={a.name || "Yüklenen görsel"}
                      className="block w-full max-h-[420px] object-contain bg-neutral-50 dark:bg-zinc-950"
                      loading="lazy"
                    />
                  </button>
                ) : (
                  <div key={j} className="flex items-center gap-1.5 text-[11px] bg-neutral-100 dark:bg-zinc-800 rounded-lg px-2.5 py-1 text-neutral-700 dark:text-zinc-300 font-medium w-fit">
                    <FileText className="w-3.5 h-3.5 text-neutral-500" />
                    <span>{a.name}</span>
                  </div>
                )
              ))}
            </div>
          )}
          {m.chat && <div className="whitespace-pre-wrap">{m.chat}</div>}
        </div>

        {/* Baloncuğun Altındaki Aksiyon & Zaman Çubuğu */}
        <div className="flex items-center justify-end gap-2.5 mt-1.5 mr-2 text-xs text-neutral-400 dark:text-zinc-500 font-medium select-none">
          <button
            type="button"
            onClick={handleCopyUserText}
            className="hover:text-neutral-700 dark:hover:text-zinc-300 p-0.5 rounded transition-colors"
            title="Metni Kopyala"
          >
            {userCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditText(m.chat || "");
              setIsEditModalOpen(true);
            }}
            className="hover:text-neutral-700 dark:hover:text-zinc-300 p-0.5 rounded transition-colors cursor-pointer"
            title="Yeniden Düzenle"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] tracking-tight">{formattedTimestamp}</span>
        </div>
      </div>
    );
  }

  // ── 2. ASİSTAN / YAPAY ZEKA MESAJI ──
  const toolFiles = m.projectFiles || [];

  return (
    <div className="mini-assistant-row flex gap-3.5 animate-fade-in my-6 w-full text-neutral-900 dark:text-[#e8eaed] font-sans">
      {/* 🤖 Orijinal CSS Animasyonlu Yapay Zeka Avatarı */}
      <div className={`shrink-0 mt-0.5 items-start justify-center ${isStreaming && !(m.autoEvents && m.autoEvents.length) ? "flex" : "hidden"}`} style={{ width: 28, height: 28 }}>
        <div className="main" style={{ position: 'relative', fontSize: '2.2px', marginTop: '14px' }}>
          <div className="loaders" style={{ position: 'relative' }}>
            <div className="loader" /><div className="loader" /><div className="loader" />
            <div className="loader" /><div className="loader" /><div className="loader" />
            <div className="loader" /><div className="loader" /><div className="loader" />
          </div>
          <div className="loadersB" style={{ position: 'absolute', top: 0, left: 0 }}>
            <div className="loaderA"><div className="ball0" /></div>
            <div className="loaderA"><div className="ball1" /></div>
            <div className="loaderA"><div className="ball2" /></div>
            <div className="loaderA"><div className="ball3" /></div>
            <div className="loaderA"><div className="ball4" /></div>
            <div className="loaderA"><div className="ball5" /></div>
            <div className="loaderA"><div className="ball6" /></div>
            <div className="loaderA"><div className="ball7" /></div>
            <div className="loaderA"><div className="ball8" /></div>
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-3 min-w-0">
        {/* Düşünce Başlığı */}
        {thoughtContent && (
          <details className="text-xs group">
            <summary className="cursor-pointer select-none inline-flex items-center gap-1.5 text-neutral-500 hover:text-neutral-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors font-medium text-[13.5px] py-0.5">
              <ChevronDown className="w-3.5 h-3.5 text-neutral-400 group-open:rotate-180 transition-transform duration-200" />
            </summary>
            <div className="relative mt-2 pl-4 border-l-2 border-neutral-300 dark:border-zinc-700 text-neutral-600 dark:text-zinc-300 text-[13px] leading-relaxed">
              <div className="whitespace-pre-wrap font-sans space-y-1">
                {thoughtContent}
              </div>
            </div>
          </details>
        )}

        {/* Devin-stili Agent Paneli */}
        {m.autoEvents && <DevinAgentView msg={m} streaming={!!isStreaming} onApprove={(ok) => onAgentApprove?.(m, ok)} />}

        {/* Kullanılan Araçlar Kutusu */}
        {toolFiles.length > 0 && (
          <div className="rounded-2xl border border-neutral-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 shadow-2xs overflow-hidden max-w-md">
            <button
              onClick={() => setToolsOpen(!toolsOpen)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-neutral-800 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
            >
              <span>{toolFiles.length} araç kullanıldı</span>
              <ChevronRight className={`w-3.5 h-3.5 text-neutral-400 transition-transform ${toolsOpen ? "rotate-90" : ""}`} />
            </button>

            <div className="px-4 pb-3 flex items-center gap-2.5 overflow-x-auto no-scrollbar pt-1">
              {toolFiles.map((file, fIdx) => {
                const ext = file.path.split(".").pop()?.toUpperCase() || "TS";
                return (
                  <div
                    key={fIdx}
                    onClick={() => onOpenFile && onOpenFile(file.path)}
                    className="flex flex-col items-center justify-center w-16 h-16 rounded-xl border border-neutral-200 dark:border-zinc-800 bg-neutral-50/60 dark:bg-zinc-850/60 hover:bg-neutral-100 dark:hover:bg-zinc-800 hover:border-neutral-300 dark:hover:border-zinc-700 cursor-pointer transition-all shrink-0 select-none shadow-2xs active:scale-95"
                    title={file.path}
                  >
                    <FileCode2 className="w-5 h-5 text-neutral-600 dark:text-zinc-300 mb-1" />
                    <span className="text-[10px] font-bold text-neutral-600 dark:text-zinc-400 uppercase font-mono">
                      {ext}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Asistan Mesaj Metni */}
        <div className="space-y-2 text-neutral-900 dark:text-zinc-100">
          {cleanChatText && (
            <div className="space-y-1.5 leading-relaxed">
              <FadeText content={cleanChatText} streaming={!!isStreaming} />
            </div>
          )}
        </div>

        {m.webSearchSources && m.webSearchSources.length > 0 && (
          <section className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-white/80 shadow-sm dark:border-[#3c4043] dark:bg-[#1b1c1d]">
            <div className="flex items-center gap-2 border-b border-neutral-200/80 px-3.5 py-3 dark:border-[#343537] sm:px-4">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 dark:bg-[#303134] dark:text-[#c4c7c5]">
                <Globe className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-neutral-900 dark:text-[#e3e3e3]">{m.webSearchSources.some((source) => !!source.videoId) ? "YouTube videoları" : "Bulunan kaynaklar"}</span>
                <span className="block text-[10px] text-neutral-500 dark:text-[#9aa0a6]">{m.webSearchSources.length} video/kaynak · Mini'nin yanıtını destekliyor</span>
              </span>
              <span className="rounded-full border border-neutral-200 px-2 py-1 text-[10px] text-neutral-500 dark:border-[#3c4043] dark:text-[#bdc1c6]">Canlı araştırma</span>
            </div>
            <div className="grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-2 sm:p-3">
              {m.webSearchSources.slice(0, 6).map((source, index) => {
                let domain = source.source || "Web kaynağı";
                try { domain = new URL(source.url).hostname.replace(/^www\\./, ""); } catch (_) {}
                return (
                  <a
                    key={`${source.url}-${index}`}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-w-0 flex-col rounded-xl border border-neutral-200/90 bg-neutral-50/70 p-3 transition-colors hover:border-neutral-300 hover:bg-neutral-100 dark:border-[#353638] dark:bg-[#202124] dark:hover:border-[#5f6368] dark:hover:bg-[#28292a]"
                  >
                    <span className="mb-2 flex min-w-0 items-center gap-1.5 text-[10px] text-neutral-500 dark:text-[#9aa0a6]">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-neutral-200 text-[9px] font-bold text-neutral-700 dark:bg-[#3c4043] dark:text-[#e8eaed]">{index + 1}</span>
                      <span className="truncate">{domain}</span>
                      <ExternalLink className="ml-auto h-3 w-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
                    </span>
                    <span className="line-clamp-2 text-xs font-semibold leading-5 text-neutral-900 dark:text-[#e8eaed]">{source.title || source.url}</span>
                    {source.thumbnail && (
                      <img src={source.thumbnail} alt="" loading="lazy" className="mt-2 aspect-video w-full rounded-lg object-cover bg-neutral-200 dark:bg-[#303134]" />
                    )}
                    {source.snippet && (
                      <span className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-neutral-600 dark:text-[#bdc1c6]">{source.snippet}</span>
                    )}
                    <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium text-neutral-500 transition-colors group-hover:text-neutral-900 dark:text-[#9aa0a6] dark:group-hover:text-[#e8eaed]">
                      Kaynağı aç <ExternalLink className="h-3 w-3" />
                    </span>
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {(m.presentationSlides || m.presentationPreviewUrl) && <PresentationPreview slides={m.presentationSlides} design={m.presentationConfig?.design || "Sade"} previewUrl={m.presentationPreviewUrl} downloadUrl={m.presentationDownloadUrl} />}

        {/* 🎨 Gemini Tarzı Görsel Üretim ve Yükleme Kartı */}
        {m.music && <div className="mt-2"><MusicCard music={m.music} /></div>}

        {(m.imageGenStatus || m.imageGenUrl || imageUrl) && (
          <GeminiImageGeneratorCard
            prompt={m.imageGenPrompt || "Yapay Zeka Görseli"}
            status={m.imageGenStatus || (m.imageGenUrl || imageUrl ? "completed" : "generating")}
            imageUrl={m.imageGenUrl || imageUrl}
            errorMessage={m.imageGenError}
            onImageClick={onImageClick}
          />
        )}

        {(m.videoGenStatus || m.videoGenUrl) && (
          <NvidiaVideoGeneratorCard
            prompt={m.videoGenPrompt || "Mini AI Video"}
            status={m.videoGenStatus || (m.videoGenUrl ? "completed" : "generating")}
            videoUrl={m.videoGenUrl}
            errorMessage={m.videoGenError}
          />
        )}
        {/* Alt Eylemler & İkonlar */}
        <div className="flex items-center gap-2 pt-1 text-neutral-400 dark:text-zinc-500 text-xs select-none">
          <button
            type="button"
            onClick={handleCopy}
            title="Kopyala"
            className="p-1 rounded-md hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleToggleSpeak}
            title="Seslendir"
            className="p-1 rounded-md hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-rose-500 animate-pulse" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleShare}
            title="Paylaş"
            className="p-1 rounded-md hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setFeedback(feedback === "like" ? null : "like");
              toast.success("Geri bildiriminiz kaydedildi");
            }}
            title="Beğen"
            className="p-1 rounded-md hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${feedback === "like" ? "text-emerald-500 fill-emerald-500/20" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setFeedback(feedback === "dislike" ? null : "dislike");
              toast.info("Geri bildiriminiz kaydedildi");
            }}
            title="Beğenme"
            className="p-1 rounded-md hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ThumbsDown className={`w-3.5 h-3.5 ${feedback === "dislike" ? "text-rose-500 fill-rose-500/20" : ""}`} />
          </button>

          <button
            type="button"
            className="p-1 rounded-md hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            title="Diğer Seçenekler"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
