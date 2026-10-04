import { useState } from "react";
import React from "react";
import {
  Plus, Camera, ImageIcon, Paperclip, Wand2, FileText, X, Video, ListChecks
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PromptInput } from "@/components/ui/ai-chat-input";
import { FloatingActionButton } from "@/components/ui/motion-floating-action-button";
import { Attachment } from "../types";
import { toast } from "sonner";
import { PresentationConfig } from "./PresentationPlanner";

export type ChatBottomBarProps = {
  input: string;
  setInput: (v: string) => void;
  pendingAttachments: Attachment[];
  setPendingAttachments: React.Dispatch<React.SetStateAction<Attachment[]>>;
  busy: boolean;
  setBusy: (v: boolean) => void;
  model: string;
  setModel: (v: string) => void;
  hasCode: boolean;
  send: (opts?: { fix?: boolean; forceImage?: boolean; effort?: string; customPrompt?: string; model?: string; agentMode?: boolean; presentation?: PresentationConfig }) => void;
  toggleMic?: () => void;
  attachOpen: boolean;
  setAttachOpen: (v: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  imageInputRef: React.RefObject<HTMLInputElement | null>;
  cameraInputRef: React.RefObject<HTMLInputElement | null>;
  openPricing: () => void;
  isImageMode?: boolean;
  setIsImageMode?: (v: boolean | ((prev: boolean) => boolean)) => void;
  isWebSearchMode?: boolean;
  setIsWebSearchMode?: (v: boolean | ((prev: boolean) => boolean)) => void;
  agentMode?: boolean;
  setAgentMode?: (v: boolean | ((prev: boolean) => boolean)) => void;
};

export const ALL_MODELS = [
  // 👑 Mini AI Motorları
  "Mini AI Hızlı",
  "Mini AI Pro",
  "Joy 5",

  // ⚡ Prexzy (keyless) — test edilip çalıştığı doğrulanan metin modelleri
  "Prexzy Gemini",
  "Prexzy Qwen 3.5",
  "Prexzy GPT-4o Mini",
  "Prexzy CH",
  "Prexzy CharArt",
  "Prexzy AI APK",
  "Prexzy Labiba",

  // 🧪 Geçici — gerçekten test edilip çalıştığı doğrulanan sağlayıcı modelleri
  "GLM 5.3 Flash (Geçici)",
  "Qwen 3.8 27B (Geçici)",
  "Kimi K3 (Geçici)",
  "Nemotron 3.5 Lightning 30B (Geçici)",
  "Step 3.7 Flash (Geçici)",
  "Nemotron 3 Nano Omni 30B (Geçici)",
];

export const MODEL_MAP: Record<string, string> = {
  "Mini AI Hızlı": "fast",
  "Mini AI Pro": "pro",
  // Joy 5 uses a neutral public token; private routing remains server-side.
  "Joy 5": "joy",
  // ⚡ Prexzy (keyless) — backend PREXZY haritadaki keyless modeller
  "Prexzy Gemini": "prexzy-gemini",
  "Prexzy Qwen 3.5": "prexzy-askgpt5",
  "Prexzy GPT-4o Mini": "prexzy-gpt4o-mini",
  "Prexzy CH": "prexzy-ch",
  "Prexzy CharArt": "prexzy-charart",
  "Prexzy AI APK": "prexzy-aiapk",
  "Prexzy Labiba": "prexzy-labiba",
  // 🧪 Geçici — test edilip çalıştığı doğrulanan modeller (backend failover zincirinden geçer)
  "GLM 5.3 Flash (Geçici)": "glm-5.3-flash",
  "Qwen 3.8 27B (Geçici)": "qwen-3.8-27b",
  "Kimi K3 (Geçici)": "kimi-k3",
  "Nemotron 3.5 Lightning 30B (Geçici)": "nemotron-lightning-30b",
  "Step 3.7 Flash (Geçici)": "step-3.7-flash",
  "Nemotron 3 Nano Omni 30B (Geçici)": "nemotron-omni-30b",
  "NVIDIA Nemotron 3 Nano": "nv:nvidia/nemotron-3-nano-30b-a3b",
  "NVIDIA Nemotron 3 Super": "nv:nvidia/nemotron-3-super-120b-a12b",
  "NVIDIA Nemotron 3 Nano Omni": "nv:nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  "NVIDIA GPT OSS 20B": "nv:openai/gpt-oss-20b",
  "NVIDIA Llama 3.2 11B Vision": "vision",
  "NVIDIA DeepSeek V4 Pro": "nv:deepseek-ai/deepseek-v4-pro-0813",
  "NVIDIA Gemma 4 31B": "nv:google/gemma-4-31b-it",
  "NVIDIA Laguna XS 2.1": "nv:poolside/laguna-xs-2.1",
  "GLM 5.2": "glm-5.2",
  "Llama 3.3 70B": "llama-3.3-70b",
  "Llama 3.1 8B": "llama-3.1-8b",
  "Llama 3.2 11B Vision": "llama-3.2-11b-vision",
  "CodeLlama 70B": "codellama-70b",
  "Gemma 4 31B": "gemma-4-31b",
  "Gemma 3 12B": "gemma-3-12b",
  "CodeGemma 7B": "codegemma-7b",
  "Gemini 3.1 Flash Lite": "gemini-3.1-flash-lite",
  "Mistral Large 2": "mistral-large-2",
  "Codestral 22B": "codestral-22b",
  "Mixtral 8x22B": "mixtral-8x22b",
  "Phi 3.5 MoE": "phi-3.5-moe",
  "DeepSeek Coder 6.7B": "deepseek-coder-6.7b",
  "DeepSeek V4 Flash": "deepseek-v4-flash",
  "Kimi K2.6": "kimi-k2.6",
  "Nemotron 4 340B": "nemotron-4-340b",
  "Nemotron 3.5 Lightning": "nemotron-3.5-lightning",
  "Laguna S 2.1": "laguna-s-2.1",
  "Qwen 2.5 72B": "qwen-2.5-72b",
  "Granite 34B Code": "granite-34b-code",
  "Yi Large": "yi-large",
  "MiniMax M3": "minimax-m3",
  "Palmyra Creative 122B": "palmyra-creative-122b",
  "Step 3.7 Flash": "step-3.7-flash",
  "Cosmos Reason 8B": "cosmos-reason-8b",
  "Jamba 1.5 Large": "jamba-1.5-large",
  "StarCoder2 15B": "starcoder2-15b",
  "Sea-Lion 7B": "sea-lion-7b",
  "Fuyu 8B": "fuyu-8b",
};

export function ChatBottomBar({
  input, setInput, pendingAttachments, setPendingAttachments, busy, setBusy,
  model, setModel, hasCode, send, toggleMic, attachOpen, setAttachOpen,
  fileInputRef, imageInputRef, cameraInputRef, openPricing,
  isImageMode = false, setIsImageMode,
  isWebSearchMode = false, setIsWebSearchMode, agentMode = false, setAgentMode
}: ChatBottomBarProps) {
  const handleModelSelect = (selectedName: string) => {
    const chosen = MODEL_MAP[selectedName] || "fast";
    setModel(chosen);
  };

  const currentModelLabel = Object.keys(MODEL_MAP).find(k => MODEL_MAP[k] === model) || (model === "pro" ? "Mini AI Pro" : "Mini AI Hızlı");

  const handlePromptSubmit = (_value: string, meta: { model: string; effort: string; attachments: File[] }) => {
    if (meta.model && MODEL_MAP[meta.model] && MODEL_MAP[meta.model] !== model) {
      const chosen = MODEL_MAP[meta.model] || "fast";
      setModel(chosen);
      if (!busy) {
        send({ effort: meta.effort, customPrompt: _value, model: chosen, agentMode });
        return;
      }
    }
    if (!busy) {
      send({ effort: meta.effort, customPrompt: _value, agentMode });
    }
  };

  const attachPopover = (
    <Popover open={attachOpen} onOpenChange={setAttachOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex size-8 items-center justify-center rounded-full text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-all duration-200 hover:bg-stone-100 dark:hover:bg-stone-800 outline-none cursor-pointer"
          title="Dosya / görsel ekle + hızlı analiz"
        >
          <Paperclip className="w-4 h-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-52 p-1 rounded-2xl border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xl z-[60]">
        <button type="button" onClick={() => { setAttachOpen(false); cameraInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-left text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
          <Camera className="w-4 h-4 text-stone-500" /> Kamerayla çek
        </button>
        <button type="button" onClick={() => { setAttachOpen(false); imageInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-left text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
          <ImageIcon className="w-4 h-4 text-stone-500" /> Görsel yükle
        </button>
        <button type="button" onClick={() => { setAttachOpen(false); fileInputRef.current?.click(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-left text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
          <Paperclip className="w-4 h-4 text-stone-500" /> Dosya ekle
        </button>
        {hasCode && (
          <button type="button" onClick={() => { setAttachOpen(false); send({ fix: true }); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-left text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
            <Wand2 className="w-4 h-4 text-stone-500" /> Kodu düzelt
          </button>
        )}
      </PopoverContent>
    </Popover>
  );

  return (
    <div className="shrink-0 w-full max-w-4xl mx-auto px-2.5 sm:px-4 pt-1 pb-[max(0.6rem,env(safe-area-inset-bottom))] space-y-1.5 z-20">
      {pendingAttachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {pendingAttachments.map((a, i) => (
            <div key={i} className="flex items-center gap-1.5 text-xs bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-full px-3 py-1 text-stone-700 dark:text-stone-200">
              {a.kind === "image" ? <ImageIcon className="w-3 h-3 text-stone-500" /> : <FileText className="w-3 h-3 text-stone-500" />}
              <span className="max-w-[120px] truncate">{a.name}</span>
              <button type="button" onClick={() => setPendingAttachments(p => p.filter((_, j) => j !== i))}>
                <X className="w-3 h-3 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="hidden flex items-center gap-1.5 px-0.5">
        <button
          type="button"
          onClick={() => setAgentMode?.((prev) => !prev)}
          title="Plan modu: yapay zekanın görev planı çıkarıp uygulaması için açın"
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
            agentMode
              ? "border-indigo-400 bg-indigo-500/15 text-indigo-300"
              : "border-stone-300 text-stone-500 hover:border-indigo-300 hover:text-indigo-500 dark:border-stone-700 dark:text-stone-400 dark:hover:text-indigo-300"
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" />
          Plan modu
          {agentMode && <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-indigo-400" />}
        </button>
      </div>

      {/* Siyah '+' (Dosya/kamera analizi) butonu kaldırıldı */}

      <PromptInput
        value={input}
        onChange={setInput}
        onSubmit={handlePromptSubmit}
        onModelChange={handleModelSelect}
        onVoiceMode={toggleMic}
        attachPopoverNode={attachPopover}
        extraActionNode={<button type="button" disabled={busy} onMouseDown={(e) => e.preventDefault()} onClick={() => { const prompt = input.trim(); if (!prompt) { toast.error("Önce video için kısa bir açıklama yazın."); return; } send({ customPrompt: `/videoüret ${prompt}`, agentMode }); }} className="absolute right-12 bottom-2 z-[11] flex h-8 items-center gap-1 rounded-full bg-stone-100 px-2.5 text-[11px] font-semibold text-stone-600 transition hover:bg-rose-100 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-rose-950/40" aria-label="Video oluştur"><Video className="h-3.5 w-3.5" />Video</button>}
        busy={busy}
        onStop={() => setBusy(false)}
        placeholder="Mesaj yazın veya konuşmak için dokunun..."
        models={ALL_MODELS}
        selectedModel={currentModelLabel}
        efforts={["Low", "Medium", "Max Effort"]}
        isImageMode={isImageMode}
        onToggleImageMode={() => setIsImageMode?.((prev) => !prev)}
        isWebSearchMode={isWebSearchMode}
        onToggleWebSearchMode={() => {
          setIsWebSearchMode?.(prev => !prev);
          if (!isWebSearchMode) setIsImageMode?.(false);
        }}
      />
    </div>
  );
}
