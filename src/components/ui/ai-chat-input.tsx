"use client";

import * as React from "react";
import { toast } from "sonner";
import { useRef, useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Sparkles, Globe, BrainCircuit } from "lucide-react";
import nvidiaLogo from "@/assets/provider-logos/nvidia.svg";
import googleLogo from "@/assets/provider-logos/google.svg";
import metaLogo from "@/assets/provider-logos/meta.svg";
import mistralLogo from "@/assets/provider-logos/mistral.svg";
import deepseekLogo from "@/assets/provider-logos/deepseek.svg";
import moonshotLogo from "@/assets/provider-logos/moonshot.svg";
import qwenLogo from "@/assets/provider-logos/qwen.svg";
import minimaxLogo from "@/assets/provider-logos/minimax.svg";
import huggingfaceLogo from "@/assets/provider-logos/huggingface.svg";
import openrouterLogo from "@/assets/provider-logos/openrouter.svg";

// ----------------------------------------------------------------------
// Transition Physics (Ultra Smooth Mobile & Desktop)
// ----------------------------------------------------------------------
const SPRING_TRANSITION = "height 0.16s ease-out, border-color 0.15s ease, box-shadow 0.15s ease";
const SMOOTH_HEIGHT_TRANSITION = "height 0.10s ease-out, border-color 0.15s ease, box-shadow 0.15s ease";

// ----------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------
interface Attachment {
  id: string;
  file: File;
  url: string;
  name: string;
  width?: number;
  height?: number;
}

// ----------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------
function MorphingText({ text }: { text: string }) {
  const [width, setWidth] = useState<number | "auto">("auto");
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (spanRef.current) {
      setWidth(spanRef.current.offsetWidth);
    }
  }, [text]);

  return (
    <span
      className="relative inline-flex items-center justify-center overflow-hidden transition-all duration-200 ease-out"
      style={{ width }}
    >
      <span ref={spanRef} className="invisible whitespace-nowrap px-1">
        {text}
      </span>
      <span
        key={text}
        className="absolute inset-0 flex items-center justify-center whitespace-nowrap animate-in fade-in zoom-in-95 duration-300"
      >
        {text}
      </span>
    </span>
  );
}

function ModelIcon({ model, className }: { model: string; className?: string }) {
  const m = (model || "").toLowerCase();

  const isMiniModel = m === "fast" || m === "pro" || m === "joy" ||
    m.includes("mini ai") || m.includes("joy 5");
  if (isMiniModel) {
    return (
      <img src="/model-logo.png" alt="Mini AI" aria-hidden="true" className={cn("size-4 shrink-0 rounded-full object-contain bg-white/50 dark:bg-black/20", className)} />
    );
  }

  const logoSlug = m.includes("nvidia") || m.includes("nemotron") || m.includes("cosmos") ? "nvidia" :
    m.includes("openai") || m.includes("gpt") ? "openai" :
    m.includes("google") || m.includes("gemma") || m.includes("gemini") ? "google" :
    m.includes("meta") || m.includes("llama") ? "meta" :
    m.includes("mistral") || m.includes("codestral") || m.includes("mixtral") ? "mistral" :
    m.includes("deepseek") ? "deepseek" :
    m.includes("kimi") || m.includes("moonshot") ? "moonshot" :
    m.includes("qwen") ? "qwen" :
    m.includes("microsoft") || m.includes("phi") ? "microsoft" :
    m.includes("glm") || m.includes("zhipu") ? "zhipu" :
    m.includes("groq") ? "groq" :
    m.includes("ibm") || m.includes("granite") ? "ibm" :
    m.includes("samba") ? "sambanova" :
    m.includes("minimax") ? "minimax" :
    m.includes("starcoder") || m.includes("sea-lion") ? "huggingface" :
    m.includes("fuyu") ? "meta" :
    m.includes("laguna") || m.includes("yi") || m.includes("palmyra") || m.includes("step") || m.includes("jamba") ? "openrouter" : null;

  const localLogos: Record<string, string> = {
    nvidia: nvidiaLogo, google: googleLogo, meta: metaLogo, mistral: mistralLogo,
    deepseek: deepseekLogo, moonshot: moonshotLogo, qwen: qwenLogo,
    minimax: minimaxLogo, huggingface: huggingfaceLogo,
    openrouter: openrouterLogo,
  };
  if (logoSlug && localLogos[logoSlug]) {
    return <img src={localLogos[logoSlug]} alt="" aria-hidden="true" className={cn("size-4 shrink-0 object-contain", className)} />;
  }

  // 1. NVIDIA LOGO
  if (m.includes("nvidia") || m.includes("nemotron") || m.includes("cosmos") || m.includes("riva") || m.includes("neva")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#76B900]", className)}>
        <path d="M12.023 2C6.486 2 2 6.486 2 12.023c0 5.538 4.486 10.024 10.023 10.024 5.538 0 10.024-4.486 10.024-10.024C22.047 6.486 17.561 2 12.023 2zm-.095 15.698c-3.136 0-5.679-2.543-5.679-5.679 0-3.137 2.543-5.68 5.679-5.68 2.658 0 4.887 1.83 5.503 4.31h-2.184c-.528-1.282-1.782-2.18-3.319-2.18-1.96 0-3.55 1.59-3.55 3.55s1.59 3.55 3.55 3.55c1.537 0 2.791-.898 3.32-2.18h2.183c-.616 2.48-2.845 4.309-5.503 4.309z"/>
      </svg>
    );
  }

  // 2. META / LLAMA LOGO
  if (m.includes("meta") || m.includes("llama") || m.includes("codellama")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#0081FB]", className)}>
        <path d="M12 4C7.58 4 4 7.58 4 12c0 2.82 1.46 5.3 3.68 6.74l1.3-1.88C7.43 15.7 6.4 13.97 6.4 12c0-3.09 2.51-5.6 5.6-5.6s5.6 2.51 5.6 5.6c0 1.97-1.03 3.7-2.58 4.86l1.3 1.88C18.54 17.3 20 14.82 20 12c0-4.42-3.58-8-8-8z"/>
      </svg>
    );
  }

  // 3. OPENAI / GPT LOGO
  if (m.includes("openai") || m.includes("gpt")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#10A37F] dark:fill-[#10A37F]", className)}>
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.13a4.184 4.184 0 0 1-2.603-.912l.142-.082 4.417-2.55a.94.94 0 0 0 .468-.813v-6.223l1.868 1.079v5.178a4.195 4.195 0 0 1-4.292 4.322zm-7.61-4.043a4.184 4.184 0 0 1-.954-2.59c0-.053.003-.106.009-.158l.142.083 4.417 2.55a.94.94 0 0 0 .937 0l5.388-3.111v2.158l-4.484 2.59a4.206 4.206 0 0 1-5.455-1.522zm-1.89-9.52a4.194 4.194 0 0 1 1.65-1.678l-.004.164v5.1a.94.94 0 0 0 .468.813l5.39 3.111-1.869 1.079-4.484-2.589a4.195 4.195 0 0 1-1.151-6zM17.48 10.3l-5.388-3.11 1.868-1.08 4.484 2.59a4.205 4.205 0 0 1 1.15 6 4.194 4.194 0 0 1-1.649 1.678v-5.265a.94.94 0 0 0-.465-.813zm2.844-2.47a4.184 4.184 0 0 1 .954 2.59c0 .054-.003.107-.01.16l-.14-.084-4.418-2.55a.94.94 0 0 0-.937 0l-5.388 3.11V8.898l4.484-2.59a4.206 4.206 0 0 1 5.455 1.522zM12 13.918l-2.434-1.405 2.434-1.405 2.434 1.405z"/>
      </svg>
    );
  }

  // 4. GOOGLE / GEMMA LOGO
  if (m.includes("google") || m.includes("gemma") || m.includes("gemini") || m.includes("codegemma")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0", className)}>
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
        <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
      </svg>
    );
  }

  // 5. MISTRAL AI / CODESTRAL LOGO
  if (m.includes("mistral") || m.includes("codestral") || m.includes("mixtral")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#FD6F00]", className)}>
        <path d="M4 4h4v4H4zm12 0h4v4h-4zm-6 6h4v4h-4zm-6 6h4v4H4zm12 0h4v4h-4z"/>
      </svg>
    );
  }

  // 6. MICROSOFT / PHI LOGO
  if (m.includes("microsoft") || m.includes("phi") || m.includes("kosmos")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0", className)}>
        <path fill="#F25022" d="M1 1h10v10H1z"/>
        <path fill="#7FBA00" d="M13 1h10v10H13z"/>
        <path fill="#00A4EF" d="M1 13h10v10H1z"/>
        <path fill="#FFB900" d="M13 13h10v10H13z"/>
      </svg>
    );
  }

  // 7. DEEPSEEK LOGO
  if (m.includes("deepseek")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#0066FF]", className)}>
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 14.5c-2.49 0-4.5-2.01-4.5-4.5S10.51 7.5 13 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5zm0-7c-1.38 0-2.5 1.12-2.5 2.5s1.12 2.5 2.5 2.5 2.5-1.12 2.5-2.5-1.12-2.5-2.5-2.5z"/>
      </svg>
    );
  }

  // 8. GLM / ZHIPU AI LOGO
  if (m.includes("glm") || m.includes("z-ai") || m.includes("zhipu")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#00D4B2]", className)}>
        <path d="M12 2L2 12l10 10 10-10L12 2zm0 4.5l5.5 5.5-5.5 5.5-5.5-5.5L12 6.5z"/>
      </svg>
    );
  }

  // 9. MOONSHOT / KIMI LOGO
  if (m.includes("kimi") || m.includes("moonshot")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#6C5CE7]", className)}>
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm4-12a4 4 0 1 0-4 4 4 4 0 0 0 4-4z"/>
      </svg>
    );
  }

  // 10. IBM GRANITE LOGO
  if (m.includes("ibm") || m.includes("granite")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#0F62FE]", className)}>
        <path d="M2 5h20v2H2zm0 4h20v2H2zm0 4h20v2H2zm0 4h20v2H2z"/>
      </svg>
    );
  }

  // 11. GROQ LOGO
  if (m.includes("groq")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#F55036]", className)}>
        <circle cx="12" cy="12" r="10" fill="none" stroke="#F55036" strokeWidth="3"/>
        <path d="M12 6v6l4 2" stroke="#F55036" strokeWidth="2.5" strokeLinecap="round"/>
      </svg>
    );
  }

  // 12. SAMBANOVA LOGO
  if (m.includes("samba") || m.includes("qwen")) {
    return (
      <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0 fill-[#E83E8C]", className)}>
        <path d="M12 2L3 7v10l9 5 9-5V7l-9-5zm0 3.8l6 3.3v6.8l-6 3.3-6-3.3v-6.8l6-3.3z"/>
      </svg>
    );
  }

  // Unknown providers get a neutral badge rather than being mislabeled as Mini AI.
  return (
    <span aria-hidden="true" className={cn("inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-stone-200 text-[8px] font-bold text-stone-600 dark:bg-stone-700 dark:text-stone-200", className)}>
      {(model || "AI").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "AI"}
    </span>
  );
}

function ArrowUpIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M7 12V2M7 2L2.5 6.5M7 2L11.5 6.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SiriVoiceIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray="3 2"
        className="opacity-35"
      />
      <path
        d="M3.5 12C6.5 5 8.5 19 12 12C15.5 5 17.5 19 20.5 12"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 12C9 8 10.5 16 12 12C13.5 8 15 16 17 12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.8"
      />
      <circle cx="12" cy="12" r="1.75" fill="currentColor" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" fill="currentColor" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M7 2.5V11.5M2.5 7H11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function DynamicBarsIcon({ level }: { level: string }) {
  const isMediumOrHigh = level === "Medium" || level === "Max Effort";
  const isHigh = level === "Max Effort";

  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="1.5" y="8" width="2.5" height="4.5" rx="1" fill="currentColor" className="transition-opacity duration-300" opacity={1} />
      <rect x="5.75" y="5" width="2.5" height="7.5" rx="1" fill="currentColor" className="transition-opacity duration-300" opacity={isMediumOrHigh ? 1 : 0.3} />
      <rect x="10" y="2" width="2.5" height="10.5" rx="1" fill="currentColor" className="transition-opacity duration-300" opacity={isHigh ? 1 : 0.3} />
    </svg>
  );
}

// ----------------------------------------------------------------------
// Attachment Thumbnail
// ----------------------------------------------------------------------
function AttachmentThumb({
  attachment,
  index,
  onRemove,
  onOpen,
  registerRef,
}: {
  attachment: Attachment;
  index: number;
  onRemove: (id: string) => void;
  onOpen: (attachment: Attachment, rect: DOMRect) => void;
  registerRef: (id: string, el: HTMLButtonElement | null) => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  return (
    <button
      ref={(el) => {
        btnRef.current = el;
        registerRef(attachment.id, el);
      }}
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        if (btnRef.current) {
          onOpen(attachment, btnRef.current.getBoundingClientRect());
        }
      }}
      style={{ animationDelay: `${index * 35}ms`, animationFillMode: "backwards" }}
      className={cn(
        "group relative size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted outline-none",
        "transition-transform duration-200 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:scale-[1.04] active:scale-[0.96]",
        "animate-in fade-in slide-in-from-top-3 zoom-in-90 duration-400"
      )}
      aria-label={`Open preview of ${attachment.name}`}
    >
      <img src={attachment.url} alt={attachment.name} className="size-full object-cover" draggable={false} />
      <span className={cn("absolute inset-0 flex items-start justify-end bg-black/0 transition-colors duration-200", isHovered && "bg-black/25")}>
        <span
          role="button" tabIndex={-1}
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onClick={(e) => { e.stopPropagation(); onRemove(attachment.id); }}
          className={cn(
            "m-1 flex size-4 items-center justify-center rounded-full bg-background/90 text-foreground/70 shadow-sm transition-all duration-200 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:bg-background hover:text-foreground hover:scale-110",
            isHovered ? "opacity-100 scale-100" : "opacity-0 scale-50 pointer-events-none"
          )}
          aria-label={`Remove ${attachment.name}`}
        >
          <CloseIcon />
        </span>
      </span>
    </button>
  );
}

// ----------------------------------------------------------------------
// Shared-Element Gallery Modal
// ----------------------------------------------------------------------
function AttachmentGalleryModal({
  attachment,
  originRect,
  onClose,
}: {
  attachment: Attachment;
  originRect: DOMRect;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");
  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    radius: number;
  } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const maxW = Math.min(window.innerWidth * 0.86, 560);
    const maxH = Math.min(window.innerHeight * 0.78, 720);

    const naturalW = attachment.width || 800;
    const naturalH = attachment.height || 600;
    const scale = Math.min(maxW / naturalW, maxH / naturalH, 1.6);

    const width = naturalW * scale;
    const height = naturalH * scale;

    setTargetRect({
      top: (window.innerHeight - height) / 2,
      left: (window.innerWidth - width) / 2,
      width,
      height,
      radius: 20,
    });

    const raf = requestAnimationFrame(() => setPhase("open"));
    return () => cancelAnimationFrame(raf);
  }, [attachment]);

  const handleClose = useCallback(() => setPhase("closing"), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [handleClose]);

  const isOpen = phase === "open";
  const isClosing = phase === "closing";

  const geometry = isOpen && targetRect
      ? targetRect
      : { top: originRect.top, left: originRect.left, width: originRect.width, height: originRect.height, radius: 12 };

  const animEasing = isClosing ? "ease-out" : "cubic-bezier(0.175, 0.885, 0.32, 1.275)";
  const animDur = isClosing ? "0.3s" : "0.45s";
  const flipTransition = `top ${animDur} ${animEasing}, left ${animDur} ${animEasing}, width ${animDur} ${animEasing}, height ${animDur} ${animEasing}, border-radius ${animDur} ${animEasing}`;

  return (
    <div className="fixed inset-0 z-[100]" onClick={handleClose} role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-background/70 backdrop-blur-md transition-opacity duration-400" style={{ opacity: isOpen ? 1 : 0 }} />
      <div
        style={{
          position: "fixed",
          top: geometry.top, left: geometry.left, width: geometry.width, height: geometry.height,
          borderRadius: geometry.radius, transition: flipTransition, overflow: "hidden",
          boxShadow: isOpen ? "0 24px 60px -12px rgb(0 0 0 / 0.35)" : "0 0px 0px 0px rgb(0 0 0 / 0)",
        }}
        className="bg-muted"
        onTransitionEnd={() => { if (phase === "closing") onClose(); }}
        onClick={(e) => e.stopPropagation()}
      >
        <img ref={imgRef} src={attachment.url} alt={attachment.name} className="size-full object-cover" draggable={false} />
      </div>

      <button
        type="button" onClick={handleClose}
        style={{ opacity: isOpen ? 1 : 0, transform: isOpen ? "scale(1)" : "scale(0.7)" }}
        className={cn(
          "fixed right-4 top-4 flex size-9 items-center justify-center rounded-full bg-card/90 text-foreground/70 shadow-md backdrop-blur-sm",
          "transition-all duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:bg-card hover:text-foreground",
          !isOpen && "pointer-events-none"
        )}
      >
        <span className="scale-150"><CloseIcon /></span>
      </button>
    </div>
  );
}

// ----------------------------------------------------------------------
// Main Component
// ----------------------------------------------------------------------

export interface SlashCommandItem {
  id: string;
  command: string;
  aliases: string[];
  title: string;
  description: string;
  icon: string;
  badge?: string;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: "video",
    command: "/videoüret",
    aliases: ["/videouret", "/video"],
    title: "Video Üret",
    description: "WAN2.2 ile kısa video klibi oluşturur",
    icon: "VID",
    badge: "WAN2.2",
  },
  {
    id: "site",
    command: "/siteüret",
    aliases: ["/siteuret", "/site", "/web", "/uygulama", "/sayfa"],
    title: "Web Sitesi & Uygulama Üret",
    description: "Canlı önizlemeli modern web sitesi ve React uygulaması tasarlar",
    icon: "🌐",
    badge: "Web Üret",
  },
  {
    id: "draw",
    command: "/çiz",
    aliases: ["/ciz", "/görsel", "/resim", "/çizim", "/cizim"],
    title: "Yapay Zeka Görseli Çiz",
    description: "İstediğiniz hayali yüksek kaliteli görsele dönüştürür",
    icon: "🎨",
    badge: "AI Görsel",
  },
  {
    id: "web",
    command: "/webarama",
    aliases: ["/weparama", "/ara", "/webara", "/arama", "/google"],
    title: "Canlı Web & İnternet Araması",
    description: "İnternetteki en güncel bilgi ve siteleri canlı olarak tarar",
    icon: "🔍",
    badge: "Canlı Web",
  },
  {
    id: "code",
    command: "/kod",
    aliases: ["/yazılım", "/script", "/program", "/developer"],
    title: "Kod & Algoritma Yaz",
    description: "Python, JS, C++, SQL veya backend kodları oluşturur",
    icon: "⚡",
    badge: "Kod",
  },
  {
    id: "agent",
    command: "/agent",
    aliases: ["/ajan"],
    title: "Otonom Ajan Modu",
    description: "Dosya okuma, kod d\u00fczenleme ve komut \u00e7al\u0131\u015ft\u0131rma a\u00e7lar\u0131yla g\u00f6revi ad\u0131m ad\u0131m yerine getirir",
    icon: "\ud83e\udee0",
    badge: "Ajan",
  },
  {
    id: "voice",
    command: "/ses",
    aliases: ["/voice", "/sesli", "/konus"],
    title: "Sesli Sohbet Modu",
    description: "Mini AI ile Türkçe sesli ve canlı sohbeti başlatır",
    icon: "🎙️",
    badge: "Sesli Mod",
  },
  {
    id: "help",
    command: "/yardım",
    aliases: ["/yardim", "/help", "/komutlar"],
    title: "Komutlar & Kılavuz",
    description: "Mini AI tüm kısayolları ve kullanım rehberini listeler",
    icon: "💡",
  },
];

export interface PromptInputProps {
  onSubmit?: (
    value: string,
    meta: { model: string; effort: string; attachments: File[] }
  ) => void;
  placeholder?: string;
  className?: string;
  models?: string[];
  efforts?: string[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  maxAttachments?: number;
  onModelChange?: (model: string) => void;
  onToggleMic?: () => void;
  onAttachClick?: (e: React.MouseEvent) => void;
  attachPopoverNode?: React.ReactNode;
  extraActionNode?: React.ReactNode;
  presentationMode?: boolean;
  presentationControls?: React.ReactNode;
  busy?: boolean;
  onStop?: () => void;
  selectedModel?: string;
  isImageMode?: boolean;
  onToggleImageMode?: () => void;
  isWebSearchMode?: boolean;
  onToggleWebSearchMode?: () => void;
}

export const PromptInput = React.forwardRef<HTMLDivElement, PromptInputProps>(
  (
    {
      onSubmit,
      placeholder = "Mesaj yazın...",
      className,
      models = ["Mini AI Hızlı", "Mini AI Pro"],
      efforts = ["Low", "Medium", "Max Effort"],
      defaultValue = "",
      value: controlledValue,
      onChange,
      maxAttachments = 6,
      selectedModel: controlledModel,
      onModelChange,
      onToggleMic,
      onAttachClick,
      attachPopoverNode,
      extraActionNode,
      presentationMode = false,
      presentationControls,
      busy = false,
      onStop,
      isImageMode = false,
      onToggleImageMode,
      isWebSearchMode = false,
      onToggleWebSearchMode,
    },
    ref
  ) => {
    const [expanded, setExpanded] = useState(false);
    const [isSmoothResize, setIsSmoothResize] = useState(false);
    const [localValue, setLocalValue] = useState(defaultValue);
    const localValueRef = useRef(localValue);
    const [selectedModel, setSelectedModel] = useState(controlledModel || models[0]);
    const [effortIndex, setEffortIndex] = useState(1);
    const [isModelSelectOpen, setIsModelSelectOpen] = useState(false);

    useEffect(() => {
      if (controlledModel) {
        setSelectedModel(controlledModel);
      }
    }, [controlledModel]);

    // Slash command state
    const [selectedSlashIndex, setSelectedSlashIndex] = useState(0);
    const [isSlashDismissed, setIsSlashDismissed] = useState(false);

    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [activeAttachment, setActiveAttachment] = useState<{ attachment: Attachment; rect: DOMRect } | null>(null);

    // Audio/Voice recording states
    const [isRecording, setIsRecording] = useState(false);
    const [audioData, setAudioData] = useState<number[]>(new Array(5).fill(0));
    const valueRef = useRef(controlledValue !== undefined ? controlledValue : localValue);

    // Refs for Web Audio & Speech Recognition cleanup
    const streamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const rafRef = useRef<number | null>(null);
    const recognitionRef = useRef<any>(null);
    const demoIntervalRef = useRef<number | null>(null);
    const demoTextIntervalRef = useRef<number | null>(null);

    const [hoverStyle, setHoverStyle] = useState({ opacity: 0, transform: "translateY(0px) scale(0.95)", transition: "none" });
    const [containerHeight, setContainerHeight] = useState(116);
    const [textareaHeight, setTextareaHeight] = useState(68);
    const [isScrolling, setIsScrolling] = useState(false);

    const isControlled = controlledValue !== undefined;
    // Display değeri artık HER ZAMAN yerel taslaktır. Böylece stream sırasında
    // ebeveynin yanlış bir setInput("") çağrısı kullanıcının yazdığı metni silemez.
    const value = localValue;
    localValueRef.current = localValue;
    const hasValue = value.trim() !== "" || attachments.length > 0;
    const hasAttachments = attachments.length > 0;
    // Düşünme modu: Orta/Yüksek çaba aktifken açık kabul edilir (varsayılan Orta).
    const isThinking = efforts[effortIndex] !== "Low";

    // Slash command detection & filtering
    const slashMatch = value.match(/(?:^|\s)(\/[a-zA-Z0-9ğüşıöçĞÜŞİÖÇ]*)$/);
    const isSlashActive = Boolean(slashMatch && expanded);
    const slashQuery = slashMatch ? slashMatch[1].toLowerCase() : "";

    const filteredSlashCommands = React.useMemo(() => {
      if (!isSlashActive) return [];
      const cleanQ = slashQuery.replace("/", "");
      if (!cleanQ) return SLASH_COMMANDS;
      return SLASH_COMMANDS.filter((cmd) => {
        return (
          cmd.command.toLowerCase().includes(slashQuery) ||
          cmd.aliases.some((a) => a.toLowerCase().includes(slashQuery)) ||
          cmd.title.toLowerCase().includes(cleanQ) ||
          cmd.description.toLowerCase().includes(cleanQ)
        );
      });
    }, [isSlashActive, slashQuery]);

    useEffect(() => {
      setSelectedSlashIndex(0);
      setIsSlashDismissed(false);
    }, [slashQuery]);

    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const internalContainerRef = useRef<HTMLDivElement>(null);
    const topFadeRef = useRef<HTMLDivElement>(null);
    const bottomFadeRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const thumbRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());

    // Sync value ref for audio callback closure
    useEffect(() => {
      valueRef.current = value;
    }, [value]);

    const updateFades = () => {
      const el = textareaRef.current;
      if (!el) return;
      const { scrollTop, scrollHeight, clientHeight } = el;
      if (topFadeRef.current) {
        topFadeRef.current.style.opacity = Math.min(scrollTop / 20, 1).toString();
      }
      if (bottomFadeRef.current) {
        const bottomScroll = scrollHeight - clientHeight - scrollTop;
        bottomFadeRef.current.style.opacity = Math.min(Math.max(bottomScroll - 16, 0) / 10, 1).toString();
      }
    };

    const handleValueChange = useCallback((val: string) => {
      setIsSmoothResize(true);
      setLocalValue(val);
      onChange?.(val);
    }, [onChange]);

    // Ebeveynden gelen dış değişiklikleri (ör. "Mesajı düzenle") yerel taslağa al.
    // Ancak ASLA boş bir değer, dolu bir taslağı silemez — stream sırasındaki
    // yanlış setInput("") yüzünden yazının kaybolmasını engeller.
    useEffect(() => {
      if (!isControlled) return;
      if (controlledValue === localValueRef.current) return;
      if (controlledValue === "" && localValueRef.current !== "") return;
      setLocalValue(controlledValue);
    }, [controlledValue, isControlled]);

    const applySlashCommand = useCallback((cmd: SlashCommandItem) => {
      const currentVal = value;
      const newVal = currentVal.replace(/(?:^|\s)(\/[a-zA-Z0-9ğüşıöçĞÜŞİÖÇ]*)$/, (match) => {
        const prefix = match.startsWith(" ") ? " " : "";
        return prefix + cmd.command + " ";
      });

      handleValueChange(newVal);

      if (cmd.id === "draw") {
        if (!isImageMode) onToggleImageMode?.();
      } else if (cmd.id === "web") {
        if (!isWebSearchMode) onToggleWebSearchMode?.();
      } else if (cmd.id === "voice") {
        onToggleMic?.();
      }

      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(newVal.length, newVal.length);
        }
      }, 50);
    }, [value, handleValueChange, isImageMode, onToggleImageMode, isWebSearchMode, onToggleWebSearchMode, onToggleMic]);

    const expand = () => {
      setIsSmoothResize(false); 
      setExpanded(true);
    };

    // --- Voice Recording Logic ---
    const stopRecording = useCallback(() => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      if (demoIntervalRef.current) {
        window.clearInterval(demoIntervalRef.current);
        demoIntervalRef.current = null;
      }
      if (demoTextIntervalRef.current) {
        window.clearInterval(demoTextIntervalRef.current);
        demoTextIntervalRef.current = null;
      }
      setIsRecording(false);
      setAudioData(new Array(5).fill(0));
    }, []);

    const startRecording = useCallback(async () => {
      if (onToggleMic) {
        onToggleMic();
        return;
      }

      setIsSmoothResize(false);
      setExpanded(true);

      let stream: MediaStream | null = null;
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
      } catch (err) {
        console.warn("Microphone access denied or unavailable.");
      }

      setIsRecording(true);

      function simulateText() {
        const fakeText = "Mini AI ile yeni bir uygulama tasarımı yapalım.";
        const words = fakeText.split(" ");
        let i = 0;
        let currentBase = valueRef.current;
        demoTextIntervalRef.current = window.setInterval(() => {
          if (i < words.length) {
            currentBase = (currentBase ? currentBase + " " : "") + words[i];
            handleValueChange(currentBase);
            i++;
          } else {
            stopRecording();
          }
        }, 300);
      }

      if (stream) {
        streamRef.current = stream;
        
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64; 
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateVisualizer = () => {
          analyser.getByteFrequencyData(dataArray);
          const bands = new Array(5).fill(0);
          const step = Math.floor(dataArray.length / 5);
          for (let i = 0; i < 5; i++) {
            let sum = 0;
            for (let j = 0; j < step; j++) {
              sum += dataArray[i * step + j];
            }
            bands[i] = sum / step / 255;
          }
          setAudioData(bands);
          rafRef.current = requestAnimationFrame(updateVisualizer);
        };
        updateVisualizer();

        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = "tr-TR";

          let baseline = valueRef.current;

          recognition.onresult = (event: any) => {
            let interimTranscript = "";
            let finalTranscript = "";

            for (let i = event.resultIndex; i < event.results.length; ++i) {
              if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
              } else {
                interimTranscript += event.results[i][0].transcript;
              }
            }
            
            if (finalTranscript) {
               baseline += (baseline ? " " : "") + finalTranscript;
            }
            
            handleValueChange((baseline + (interimTranscript ? " " + interimTranscript : "")).trim());
          };

          recognition.onerror = (e: any) => {
            console.error("Speech recognition error", e);
            stopRecording();
          };

          recognition.onend = () => {
             stopRecording();
          };

          recognitionRef.current = recognition;
          recognition.start();
        } else {
          simulateText();
        }
      } else {
        demoIntervalRef.current = window.setInterval(() => {
          setAudioData(Array.from({ length: 5 }, () => Math.random() * 0.8 + 0.1));
        }, 100);
        simulateText();
      }
    }, [handleValueChange, stopRecording, onToggleMic]);

    useEffect(() => {
      if (isRecording && textareaRef.current) {
        textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
      }
    }, [value, isRecording]);

    useEffect(() => {
      return () => {
        stopRecording();
        attachments.forEach((a) => URL.revokeObjectURL(a.url)); 
      };
    }, [stopRecording, attachments]);

    useEffect(() => {
      if ((value.trim() !== "" || hasAttachments) && !expanded) {
        setIsSmoothResize(false);
        setExpanded(true);
      }
    }, [value, expanded, hasAttachments]);

    useEffect(() => {
      if (expanded && !isRecording) {
        const timer = setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            const length = textareaRef.current.value.length;
            textareaRef.current.setSelectionRange(length, length);
          }
        }, 50);
        return () => clearTimeout(timer);
      }
    }, [expanded, isRecording]);

    useEffect(() => {
      if (!textareaRef.current) return;
      const el = textareaRef.current;
      el.style.height = "auto";
      const scrollHeight = el.scrollHeight;
      const newHeight = Math.max(68, Math.min(scrollHeight, 160));
      el.style.height = `${newHeight}px`;
      setTextareaHeight(newHeight);
      setIsScrolling(scrollHeight > 160);
      setContainerHeight(Math.max(116, newHeight + 48));
    }, [value, expanded]);

    useEffect(() => {
      if (!isModelSelectOpen) return;
      const handleOutsideClick = (e: MouseEvent) => {
        if (internalContainerRef.current && !internalContainerRef.current.contains(e.target as Node)) {
          setIsModelSelectOpen(false);
        }
      };
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }, [isModelSelectOpen]);

    const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
      if (internalContainerRef.current && internalContainerRef.current.contains(e.relatedTarget as Node)) return;
      if (value.trim() === "" && !hasAttachments && !isRecording) {
        setIsSmoothResize(false);
        setExpanded(false);
        setIsModelSelectOpen(false);
      }
    };

    const handleSubmit = () => {
      if (value.trim() === "" && !hasAttachments) return;
      if (busy) {
        // AI hâlâ yanıt üretiyor: kullanıcının yazdığı metni silme, bir şey de gönderme.
        toast.info("AI yanıtı biterken yazdığın metin kaydedildi; bitince tekrar gönder.");
        return;
      }
      setIsSmoothResize(false);
      onSubmit?.(value, { model: selectedModel, effort: efforts[effortIndex], attachments: attachments.map((a) => a.file) });
      handleValueChange("");
      attachments.forEach((a) => URL.revokeObjectURL(a.url));
      setAttachments([]);
      setExpanded(false);
      setIsModelSelectOpen(false);
    };

    const cycleEffort = (e: React.MouseEvent) => {
      e.stopPropagation();
      setEffortIndex((prev) => (prev + 1) % efforts.length);
    };

    const openFileChooser = (e: React.MouseEvent) => {
      e.stopPropagation();
      fileInputRef.current?.click();
    };

    const handleFilesChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
      e.target.value = ""; 

      if (files.length === 0) return;
      const room = Math.max(0, maxAttachments - attachments.length);
      const accepted = files.slice(0, room);

      if (!expanded) { setIsSmoothResize(false); setExpanded(true); } 
      else { setIsSmoothResize(true); }

      for (const file of accepted) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => addAttachment(file, url, img.naturalWidth, img.naturalHeight);
        img.onerror = () => addAttachment(file, url, 800, 600);
        img.src = url;
      }
    };

    const addAttachment = (file: File, url: string, width: number, height: number) => {
      const id = `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`;
      setAttachments((prev) => [...prev, { id, file, url, name: file.name, width, height }]);
    };

    const removeAttachment = (id: string) => {
      setIsSmoothResize(true);
      setAttachments((prev) => {
        const target = prev.find((a) => a.id === id);
        if (target) URL.revokeObjectURL(target.url);
        return prev.filter((a) => a.id !== id);
      });
      thumbRefs.current.delete(id);
    };

    const showArrow = hasValue && !isRecording && !busy;
    const showStop = isRecording || busy;
    const showMic = !hasValue && !isRecording && !busy;

    const onActionButtonClick = (e: React.MouseEvent) => {
      e.preventDefault();
      if (isRecording) {
        stopRecording();
      } else if (busy) {
        onStop?.();
      } else if (hasValue) {
        handleSubmit();
      } else {
        startRecording();
      }
    };

    return (
      <>
        <div
          ref={(node) => {
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
            // @ts-ignore
            internalContainerRef.current = node;
          }}
          onBlur={handleBlur}
          className={cn("relative flex flex-col w-full max-w-2xl mx-auto transition-colors", className)}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesChosen}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />

          <div
            aria-hidden={!hasAttachments}
            style={{
              height: hasAttachments && expanded ? 68 : 0,
              transition: isSmoothResize
                ? "height 0.15s ease-out"
                : "height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
            }}
            className="w-full relative z-0 overflow-hidden"
          >
            <div
              style={{
                position: "absolute",
                bottom: -8,
                left: 20,
                right: 20,
                height: 68,
                transform: hasAttachments && expanded ? "translateY(0)" : "translateY(100%)",
                opacity: hasAttachments && expanded ? 1 : 0,
                transition: isSmoothResize
                  ? "transform 0.15s ease-out, opacity 0.15s ease-out"
                  : "transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.3s ease-out",
              }}
              className="border border-stone-200 dark:border-stone-800 border-b-0 bg-stone-100 dark:bg-stone-800/80 rounded-t-2xl px-2 pt-2 pb-1 flex items-start gap-2 overflow-x-auto prompt-scrollbar"
            >
              {attachments.map((attachment, index) => (
                <AttachmentThumb
                  key={attachment.id}
                  attachment={attachment}
                  index={index}
                  onRemove={removeAttachment}
                  onOpen={(a, rect) => setActiveAttachment({ attachment: a, rect })}
                  registerRef={(id, el) => thumbRefs.current.set(id, el)}
                />
              ))}
            </div>
          </div>

          <div
            onMouseDown={(e) => {
              const isTextarea = e.target === textareaRef.current;
              if (expanded && !isTextarea && !isRecording) {
                e.preventDefault();
                textareaRef.current?.focus();
              }
            }}
            style={{
              borderRadius: 24,
              height: expanded ? containerHeight : 48,
              transition: isSmoothResize ? SMOOTH_HEIGHT_TRANSITION : SPRING_TRANSITION,
              overflow: expanded ? "visible" : "hidden",
            }}
            className={cn(
              "relative w-full border bg-transparent focus-within:ring-1 z-10 transition-colors",
              isImageMode
                ? "border-purple-500/70 dark:border-purple-500/80 ring-1 ring-purple-500/30 shadow-purple-500/10"
                : isWebSearchMode
                ? "border-blue-500/70 dark:border-blue-500/80 ring-1 ring-blue-500/30 shadow-blue-500/10"
                : "border-stone-200 dark:border-stone-800 focus-within:border-stone-400 dark:focus-within:border-stone-600 focus-within:ring-stone-400/20 hover:border-stone-300 dark:hover:border-stone-700",
              expanded ? "cursor-text" : "cursor-default"
            )}
          >
            <style dangerouslySetInnerHTML={{ __html: `
              .prompt-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; background: transparent; }
              .prompt-scrollbar::-webkit-scrollbar-track { background: transparent; }
              .prompt-scrollbar::-webkit-scrollbar-thumb { background: transparent; border-radius: 4px; }
              .prompt-scrollbar:hover::-webkit-scrollbar-thumb { background: rgba(150,150,150, 0.3); }
            `}} />

            {/* 🪄 Küçük & Şık Slash Komut (Autocomplete) Menüsü */}
            {isSlashActive && filteredSlashCommands.length > 0 && !isSlashDismissed && (
              <div
                style={{ transformOrigin: "bottom left" }}
                className="absolute bottom-full left-1 mb-2 z-50 w-72 sm:w-80 max-h-60 overflow-y-auto prompt-scrollbar rounded-2xl border border-stone-200/90 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 p-1.5 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-150"
              >
                <div className="px-2.5 py-1 text-[10px] font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider flex items-center justify-between border-b border-stone-100 dark:border-stone-800/80 mb-1">
                  <span>Komut Seçenekleri</span>
                  <span className="text-[9.5px] font-normal lowercase">Enter / Tab ile tamamla</span>
                </div>

                <div className="space-y-0.5">
                  {filteredSlashCommands.map((cmd, idx) => {
                    const isSelected = idx === selectedSlashIndex;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySlashCommand(cmd);
                        }}
                        onMouseEnter={() => setSelectedSlashIndex(idx)}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-all duration-150 cursor-pointer group",
                          isSelected
                            ? "bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-2xs"
                            : "text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-850"
                        )}
                      >
                        <div className="flex size-7 items-center justify-center rounded-lg bg-stone-200/60 dark:bg-stone-750 text-sm shrink-0 group-hover:scale-110 transition-transform">
                          {cmd.icon}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs font-mono text-amber-600 dark:text-amber-400">
                              {cmd.command}
                            </span>
                            <span className="font-semibold text-xs text-stone-800 dark:text-stone-200 truncate">
                              {cmd.title}
                            </span>
                          </div>
                          <p className="text-[10px] text-stone-400 dark:text-stone-500 truncate leading-tight">
                            {cmd.description}
                          </p>
                        </div>

                        {cmd.badge && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-stone-200/70 dark:bg-stone-800 text-stone-600 dark:text-stone-400 shrink-0">
                            {cmd.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => handleValueChange(e.target.value)}
              onScroll={updateFades}
              onKeyDown={(e) => {
                if (isSlashActive && filteredSlashCommands.length > 0 && !isSlashDismissed) {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedSlashIndex((prev) => (prev + 1) % filteredSlashCommands.length);
                    return;
                  }
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedSlashIndex((prev) => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
                    return;
                  }
                  if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    applySlashCommand(filteredSlashCommands[selectedSlashIndex]);
                    return;
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setIsSlashDismissed(true);
                    return;
                  }
                }

                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
                if (e.key === "Escape" && value.trim() === "" && !hasAttachments) {
                  setIsSmoothResize(false);
                  setExpanded(false);
                  setIsModelSelectOpen(false);
                }
              }}
              placeholder={isImageMode ? "Görsel için bir açıklama yazın (örn: araba, kedi, m)..." : isWebSearchMode ? "🌐 Web'de aramak istediğiniz konuyu yazın..." : placeholder}
              aria-label="Prompt"
              disabled={isRecording}
              style={{
                transition: isSmoothResize
                  ? "height 0.15s ease-out"
                  : "opacity 0.3s ease-out, transform 0.3s ease-out, height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)"
              }}
              className={cn(
                "prompt-scrollbar absolute top-0 inset-x-0 z-[1] w-full resize-none bg-transparent pl-4 pr-12 py-3.5 text-sm leading-[22px] text-stone-900 dark:text-stone-100 outline-none placeholder:font-medium placeholder:text-stone-400 dark:placeholder:text-stone-500 cursor-text",
                expanded ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-1 pointer-events-none",
                isScrolling ? "overflow-y-auto" : "overflow-y-hidden",
                isRecording && "pointer-events-none"
              )}
            />

            <div
              ref={topFadeRef}
              className="absolute left-4 right-12 top-0 z-[2] h-8 bg-gradient-to-b from-transparent via-transparent to-transparent pointer-events-none"
            />
            <div
              ref={bottomFadeRef}
              className="absolute left-4 right-12 z-[2] h-8 bg-gradient-to-t from-transparent via-transparent to-transparent pointer-events-none"
              style={{ 
                opacity: 0, 
                top: `${textareaHeight - 32}px`,
                transition: isSmoothResize ? "top 0.15s ease-out" : "top 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)"
              }}
            />

            <button
              type="button"
              onClick={expand}
              style={{ transition: isSmoothResize ? "none" : "all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)" }}
              className={cn(
                "absolute inset-x-0 top-0 z-[1] cursor-text pl-4 pr-12 py-[15px] text-left text-sm font-medium leading-[17px] outline-none",
                isImageMode ? "text-purple-600 dark:text-purple-400" : isWebSearchMode ? "text-blue-600 dark:text-blue-400" : "text-stone-400 dark:text-stone-500",
                !expanded ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-105 translate-y-1 pointer-events-none"
              )}
              aria-label="Open prompt input"
            >
              {isImageMode ? "🎨 Görsel Üretim Modu Aktif (yazın...)" : isWebSearchMode ? "🌐 Web Arama Modu Aktif (yazın...)" : placeholder}
            </button>

            <div
              className={cn(
                "absolute bottom-2 left-3 right-12 z-[10] flex flex-wrap items-center gap-1 transition-all duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)]",
                expanded && !isRecording ? "opacity-100 blur-0 translate-y-0 pointer-events-auto" : "opacity-0 blur-sm translate-y-2 pointer-events-none"
              )}
            >
              {presentationMode && presentationControls}
              <div className={presentationMode ? "hidden" : "contents"}>
              <div className="relative">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()} 
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsModelSelectOpen((prev) => !prev);
                  }}
                  className={cn(
                    "group flex items-center gap-1.5 rounded-full px-2.5 py-1 text-stone-600 dark:text-stone-300 transition-all duration-200 outline-none hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer",
                    isModelSelectOpen ? "bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100" : ""
                  )}
                  aria-label={`Select model. Current: ${selectedModel}`}
                >
                  <ModelIcon model={selectedModel} className="size-3.5 opacity-70 group-hover:opacity-100 transition-opacity" />
                  <span className="text-xs font-semibold select-none transition-colors">
                    <MorphingText text={selectedModel} />
                  </span>
                </button>

                <div
                  style={{ transformOrigin: "bottom left" }}
                  onMouseLeave={() => {
                    setHoverStyle((prev) => ({
                      ...prev, opacity: 0, transform: prev.transform.replace("scale(1)", "scale(0.95)"), transition: "opacity 0.2s ease-in, transform 0.2s ease-out",
                    }));
                  }}
                  className={cn(
                    "absolute bottom-full left-0 mb-2.5 z-50 w-60 sm:w-64 max-h-72 overflow-y-auto prompt-scrollbar rounded-2xl border border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 p-1.5 shadow-xl backdrop-blur-md flex flex-col gap-0.5 transition-all duration-400 cursor-default",
                    isModelSelectOpen
                      ? "opacity-100 scale-100 translate-y-0 pointer-events-auto ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                      : "opacity-0 scale-95 translate-y-3 pointer-events-none ease-[cubic-bezier(0.175,0.885,0.32,1.275)]"
                  )}
                >
                  <div className="flex flex-col gap-0.5">
                    {models.map((modelName) => {
                      const displayName = modelName.replace(/\s*\(Anlaşma Yürütülüyor\)\s*/g, "");
                      const isSelected = selectedModel === modelName || selectedModel === displayName;
                      return (
                        <button
                          key={modelName}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedModel(modelName);
                            setIsModelSelectOpen(false);
                            onModelChange?.(modelName);
                          }}
                          className={cn(
                            "group flex h-8 w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs font-medium transition-colors outline-none cursor-pointer",
                            isSelected
                              ? "bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-semibold"
                              : "text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-850"
                          )}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <ModelIcon model={displayName} className="size-3.5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
                            <span className="truncate">{displayName}</span>
                          </span>
                          {isSelected ? (
                            <span className="text-[10px] text-emerald-500 font-bold shrink-0">✓</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => { e.stopPropagation(); setEffortIndex(isThinking ? 0 : 1); }}
                aria-pressed={isThinking}
                title={isThinking ? "Düşünme modu açık" : "Düşünme modu kapalı"}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-all duration-200 outline-none cursor-pointer",
                  isThinking
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/25 ring-1 ring-emerald-400/50"
                    : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                )}
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span className="select-none">Düşünme {isThinking ? "Açık" : "Kapalı"}</span>
              </button>

              <button
                type="button" onMouseDown={(e) => e.preventDefault()} onClick={cycleEffort}
                className="group flex items-center gap-1 rounded-full px-2 py-1 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-all duration-200 hover:bg-stone-100 dark:hover:bg-stone-800 outline-none cursor-pointer"
              >
                <DynamicBarsIcon level={efforts[effortIndex]} />
                <span className="text-xs font-semibold select-none transition-colors"><MorphingText text={efforts[effortIndex]} /></span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleWebSearchMode?.();
                }}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-all duration-200 outline-none cursor-pointer",
                  isWebSearchMode
                    ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md shadow-blue-500/25 ring-1 ring-blue-400/50"
                    : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                )}
                title={isWebSearchMode ? "Web Arama Modu Aktif (Kapatmak için tıkla)" : "Canlı Web Arama Modunu Aç (İnternetten güncel bilgiler tarar)"}
              >
                <Globe className={cn("size-3.5", isWebSearchMode ? "text-cyan-200" : "text-blue-500")} />
                <span className="text-xs select-none">
                  {isWebSearchMode ? "Web Ara" : "Web"}
                </span>
              </button>
              </div>

              {attachPopoverNode ? (
                <div className="ml-auto flex items-center justify-center">
                  {attachPopoverNode}
                </div>
              ) : (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (onAttachClick) onAttachClick(e);
                    else openFileChooser(e);
                  }}
                  disabled={attachments.length >= maxAttachments}
                  className="ml-auto flex size-7 items-center justify-center rounded-full text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-all duration-200 hover:bg-stone-100 dark:hover:bg-stone-800 outline-none cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                >
                  <PlusIcon />
                </button>
              )}
            </div>

            <div
              className={cn(
                "absolute right-12 bottom-2 z-[10] flex h-8 items-center justify-end gap-[3px] transition-all duration-400 ease-[cubic-bezier(0.175,0.885,0.32,1.275)]",
                isRecording ? "w-16 opacity-100 translate-x-0" : "w-0 opacity-0 translate-x-4 pointer-events-none"
              )}
            >
              {audioData.map((val, i) => (
                <div
                  key={i}
                  className="w-1 rounded-full bg-stone-900 dark:bg-stone-100 transition-[height] duration-75 ease-out"
                  style={{ height: `${Math.max(4, val * 24)}px` }}
                />
              ))}
            </div>

            {extraActionNode}
            <button
              type="button"
              onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }} 
              onClick={onActionButtonClick}
              aria-label={showArrow ? "Send prompt" : showStop ? "Stop recording" : "Use voice input"}
              style={{ borderRadius: 9999 }}
              className="absolute right-2 bottom-2 z-[10] flex h-8 w-8 items-center justify-center bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 transition-all duration-300 hover:opacity-90 outline-none focus-visible:ring-2 focus-visible:ring-stone-400 cursor-pointer"
            >
              <span className="relative flex h-full w-full items-center justify-center">
                <span className={cn("absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)]", showArrow ? "opacity-100 scale-100 rotate-0 blur-none" : "opacity-0 scale-50 rotate-45 blur-[1px] pointer-events-none")}>
                  <ArrowUpIcon />
                </span>
                <span className={cn("absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)]", showMic ? "opacity-100 scale-100 rotate-0 blur-none" : "opacity-0 scale-50 -rotate-45 blur-[1px] pointer-events-none")}>
                  <SiriVoiceIcon />
                </span>
                <span className={cn("absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.175,0.885,0.32,1.275)]", showStop ? "opacity-100 scale-100 rotate-0 blur-none" : "opacity-0 scale-50 rotate-45 blur-[1px] pointer-events-none")}>
                  <StopIcon />
                </span>
              </span>
            </button>
          </div>
        </div>

        {activeAttachment && (
          <AttachmentGalleryModal
            attachment={activeAttachment.attachment} originRect={activeAttachment.rect} onClose={() => setActiveAttachment(null)}
          />
        )}
      </>
    );
  }
);

PromptInput.displayName = "PromptInput";
