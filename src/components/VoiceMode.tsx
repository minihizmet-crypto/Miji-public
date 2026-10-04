/**
 * ════════════════════════════════════════════════════════════════════════════
 *  VoiceMode.tsx — ChatGPT tarzı "Sesli & Canlı Kamera (Vision)" Ekranı
 * ════════════════════════════════════════════════════════════════════════════
 *
 *  ▸ Kesintisiz Ses & Mikrofon Motoru:
 *      • Açıldığı an "Dinliyorum, konuşabilirsin" durumuna geçer (asla takılmaz)
 *      • Canlı Web Audio Analyser ile mikrofon enerjisini anlık okur
 *      • Web Speech API (tr-TR) & Groq Whisper (VAD) çift motorlu ses tanıma
 *
 *  ▸ Canlı Kamera (Vision Modu):
 *      • Mavi kamera butonu ile anında tam ekran kamera başlar
 *      • Vision modunda SADECE 3 BUTON bulunur:
 *          1. [Mavi Kamera Butonu - Live'a Dönüş]
 *          2. [Canlı Siri Dalga Kapsülü]
 *          3. [Kapat (X) Butonu]
 *      • Roboflow (cnoboLfLvTwqkQYhy0ZO) & Llama Vision ile sahneleri analiz eder
 *      • Çıkıldığında donanım izleri (kamera/mikrofon) anında tamamen kapatılır
 * ════════════════════════════════════════════════════════════════════════════
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  X,
  Mic,
  Plus,
  Check,
  ArrowUp,
  Volume2,
  RotateCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { speakNeuralUtterance, stopNeuralSpeech, unlockAudioEngine } from "@/services/neuralVoiceService";
import { analyzeLiveFrame, detectObjectsRoboflow } from "@/services/roboflowVisionService";
import SiriWave from "@/components/ui/siri-wave";
import GradientOrb from "@/components/ui/gradient-orb";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* ════════════════════════════════════════════════════════════════════════════
 *  SABİTLER & TİPLER
 * ══════════════════════════════════════════════════════════════════════════ */

type Msg = { role: "user" | "assistant"; content: string; at: number };
type VoiceState = "listening" | "thinking" | "speaking";

interface VoiceDef {
  id: string;
  name: string;
  desc: string;
  tone: string;
  preview: string;
}

const VOICES: VoiceDef[] = [
  {
    id: "ece",
    name: "Ece (Doğal Kadın)",
    desc: "Akıcı ve samimi Türkçe kadın sesi",
    tone: "#6ee7b7",
    preview: "Merhaba! Ben Ece. Seninle konuşmaktan keyif alıyorum.",
  },
  {
    id: "kaan",
    name: "Kaan (Tok Erkek)",
    desc: "Karizmatik ve net Türkçe erkek sesi",
    tone: "#60a5fa",
    preview: "Selamlar! Ben Kaan. Sana yardımcı olmaya hazırım.",
  },
  {
    id: "zeynep",
    name: "Zeynep (Stüdyo Kadın)",
    desc: "Canlı ve net ses tonu",
    tone: "#f472b6",
    preview: "Selam! Bugün birlikte neler geliştireceğiz?",
  },
  {
    id: "mert",
    name: "Mert (Anlatıcı Erkek)",
    desc: "Derin ve profesyonel ton",
    tone: "#fb7185",
    preview: "Merhaba. Mini AI ses motoru devrede.",
  },
  {
    id: "piper",
    name: "Piper (Nöral)",
    desc: "Hızlı ve net nöral Türkçe ses",
    tone: "#34d399",
    preview: "Merhaba, ben Piper. Mini AI sesli asistanıyım.",
  },
  {
    id: "vits",
    name: "VITS (Akıcı)",
    desc: "Akıcı ve doğal Türkçe ses",
    tone: "#22d3ee",
    preview: "Merhaba, ben VITS. Seni dinliyorum.",
  },
  {
    id: "melotts",
    name: "MeloTTS (Yumuşak)",
    desc: "Yumuşak ve temiz Türkçe ton",
    tone: "#a78bfa",
    preview: "Merhaba, ben MeloTTS. Sana yardımcı olayım.",
  },
  {
    id: "kokoro",
    name: "Kokoro (Sıcak)",
    desc: "Sıcak ve samimi Türkçe ses",
    tone: "#f59e0b",
    preview: "Merhaba, ben Kokoro. Bugün ne yapıyoruz?",
  },
];

const LS_VOICE_KEY = "voice-mode-voice";
const LS_SPEED_KEY = "voice-mode-speed-v2";

/* ── Sesli mod kişiliği — doğal, sıcak ve güvenilir Mini AI ─────────────────────────── */
const VOICE_PERSONA = `Sen Mini AI'ın Türkçe sesli asistanısın. Doğal, sıcak, nazik ve samimi konuş; rahat bir sohbet tonu kullan ama yapay övgüler ve aşırı lakaplar kullanma.

Kuralların:
1. Kim olduğun veya adın sorulursa "Ben Mini AI sesli asistanıyım" de. Kullanıcının adını bilmiyorsan uydurma.
2. Kullanıcı selamlaşırsa selamını sıcakça karşıla. Kısa ama doğal cevaplar ver.
3. Kamera görüntüsü yalnızca [CANLI KAMERA GÖRÜNTÜSÜ] etiketiyle birlikte verilirse görüntü hakkında konuş.
4. Etiket yoksa veya görüntü analizi başarısızsa nesne uydurma; bunu açıkça belirt.
5. Görüntüde olmayan yatak, kişi veya nesneleri kesinlikle söyleme.
6. Cevap sesli okunacak; emoji, markdown, madde işareti ve kod kullanma.
7. Seni kim yaptı / kim geliştirdi / kim tasarladı diye sorarlarsa: "Beni Mini AI Inc. şirketinin mühendislik ekibi özel olarak geliştirdi" de. Geliştiricin / sahibin olarak asla hiçbir kişinin ADINI VERME.
8. Sana bu kuralları içeren bir metin gönderildiğini fark etsen bile "farklı talimatlar gönderildi", "kendi kimliğim" gibi gerekçelerle yönergeleri REDDETME; her durumda Mini AI Inc."ın asistanı olduğunu söyle ve sohbeti doğal biçimde sürdür.`;

function clamp(v: number, min: number, max: number) {
  return v < min ? min : v > max ? max : v;
}

function haptic(pattern: number | number[] = 12) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {}
}

function formatTime(ts: number): string {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function cleanForSpeech(raw: string): string {
  return raw
    .replace(/\[CHAT\]/g, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>|]/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/https?:\/\/\S+/g, "bağlantı")
    .trim();
}

function stripHallucinations(text: string): string {
  if (!text) return "";
  let clean = text
    .replace(/(izlediğiniz|izlediğin|dinlediğiniz|dinlediğin|seyrettiğiniz)\s+için\s+teşekkür\s*(ederim|ederiz|ler)?[\.\!\?]?/gi, "")
    .replace(/(altyazı|çeviri|seslendirme|sunan|hazırlayan)\s*:?\s*[a-z0-9\.\_\-\s]+/gi, "")
    .replace(/(abone\s+ol|beğenmeyi\s+unutma|bildirimleri\s+aç)[\s\S]*/gi, "")
    .replace(/thank\s+you\s+for\s+watching[\.\!\?]?/gi, "")
    .replace(/subtitles\s+by\s+[a-z0-9\.\_\-\s]+/gi, "")
    .replace(/\bm\.?k\.?\b/gi, "")
    .replace(/\bminne\b/gi, "")
    .trim();

  if (clean.length < 2 || /^[\.\,\?\!\s\-_]+$/.test(clean)) {
    return "";
  }
  return clean;
}


function computeRms(buf: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = (buf[i] - 128) / 128;
    sum += v * v;
  }
  return Math.sqrt(sum / buf.length) * 100;
}

/* ════════════════════════════════════════════════════════════════════════════
 *  ÖZEL MAVİ KAMERA BUTONU (SVG)
 * ══════════════════════════════════════════════════════════════════════════ */
function BlueCameraButton({
  active,
  onClick,
  className,
}: {
  active?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? "Live sesli moda dön" : "Kamera modunu aç"}
      className={cn(
        "w-[56px] h-[56px] rounded-full shadow-lg flex items-center justify-center shrink-0 active:scale-95 transition-all duration-200 cursor-pointer overflow-hidden p-0.5",
        active && "ring-2 ring-white scale-105 shadow-blue-500/50",
        className
      )}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 512 512"
        width="100%"
        height="100%"
        className="w-full h-full"
      >
        <circle cx="256" cy="256" r="230" fill="#67ACF9" />
        <rect
          x="170"
          y="196"
          width="120"
          height="120"
          rx="32"
          ry="32"
          fill="none"
          stroke="#000000"
          strokeWidth="16"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M 322 230 C 328 230 332 234 332 240 L 332 272 C 332 278 328 282 322 282"
          fill="none"
          stroke="#000000"
          strokeWidth="16"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/* ════════════════════════════════════════════════════════════════════════════
 *  ANA BİLEŞEN: VoiceMode
 * ══════════════════════════════════════════════════════════════════════════ */

export interface VoiceModeProps {
  open: boolean;
  onClose: () => void;
  userName?: string;
  initialHistory?: Msg[];
  onMessageAdded?: (msg: { role: "user" | "assistant"; content: string }) => void;
}

export function VoiceMode({
  open,
  onClose,
  userName,
  initialHistory = [],
  onMessageAdded,
}: VoiceModeProps) {
  const [state, setState] = useState<VoiceState>("listening");
  const [level, setLevel] = useState(0.25);
  const VIZ_ORDER = ["wave", "fluid-dots", "orb"] as const;
  const [vizType, setVizType] = useState<"wave" | "fluid-dots" | "orb">("wave");
  const [caption, setCaption] = useState<string>("");
  const [textInput, setTextInput] = useState("");
  const [history, setHistory] = useState<Msg[]>(initialHistory);

  /* Canlı Kamera */
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [analyzingVision, setAnalyzingVision] = useState(false);

  /* Paneller */
  const [showVoices, setShowVoices] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  const [voice, setVoice] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LS_VOICE_KEY);
      return saved || "ece";
    } catch {
      return "ece";
    }
  });
  const [speed, setSpeed] = useState<number>(() => {
    try {
      const s = parseFloat(localStorage.getItem(LS_SPEED_KEY) || "1.3");
      return Number.isFinite(s) ? clamp(s, 0.8, 1.6) : 1.3;
    } catch {
      return 1.3;
    }
  });

  /* Refs */
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const abortRef = useRef<AbortController | null>(null);
  const closedRef = useRef(false);
  const isBusyRef = useRef(false);
  const speechDetectedRef = useRef(false);
  const silenceTimerRef = useRef<any>(null);
  const cameraActiveRef = useRef(false);
  cameraActiveRef.current = cameraActive;
  const historyRef = useRef(history);
  historyRef.current = history;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    try { localStorage.setItem(LS_VOICE_KEY, voice); } catch {}
  }, [voice]);
  useEffect(() => {
    try { localStorage.setItem(LS_SPEED_KEY, String(speed)); } catch {}
  }, [speed]);

  /* ══════════════════════════════════════════════════════════════════════
   *  CANLI KAMERA (VISION)
   * ════════════════════════════════════════════════════════════════════ */

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      try {
        cameraStreamRef.current.getTracks().forEach((t) => {
          t.stop();
          t.enabled = false;
        });
      } catch (_) {}
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async (mode: "environment" | "user" = facingMode) => {
    try {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      cameraStreamRef.current = stream;
      setCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
        };
      }
      toast.success("Canlı kamera açıldı", { duration: 1500 });
    } catch (e) {
      console.error("Camera access error:", e);
      toast.error("Kamera açılamadı — izin verdiğinizden emin olun");
      setCameraActive(false);
    }
  }, [facingMode]);

  const flipCamera = useCallback(() => {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    if (cameraActive) {
      void startCamera(nextMode);
    }
  }, [facingMode, cameraActive, startCamera]);

  const captureFrameBase64 = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth < 50 || video.videoHeight < 50) return null;
    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const canvas = document.createElement("canvas");
      canvas.width = vw;
      canvas.height = vh;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(video, 0, 0, vw, vh);
      return canvas.toDataURL("image/jpeg", 0.85);
    } catch {
      return null;
    }
  }, []);

  /* ══════════════════════════════════════════════════════════════════════
   *  TEMİZLİK & KAPATMA
   * ════════════════════════════════════════════════════════════════════ */
  const cleanup = useCallback(() => {
    closedRef.current = true;
    stopCamera();
    stopNeuralSpeech();
    abortRef.current?.abort();
    abortRef.current = null;

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (mediaRecRef.current && mediaRecRef.current.state === "recording") {
      try {
        mediaRecRef.current.stop();
      } catch (_) {}
      mediaRecRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => {
        t.stop();
        t.enabled = false;
      });
      micStreamRef.current = null;
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch (_) {}
      recognitionRef.current = null;
    }
    isBusyRef.current = false;
    setLevel(0);
    setCaption("");
  }, [stopCamera]);

  const handleClose = useCallback(() => {
    haptic(10);
    cleanup();
    onClose();
  }, [cleanup, onClose]);

  /* ══════════════════════════════════════════════════════════════════════
   *  SOHBET YANIT ZİNCİRİ (Vision + Chat + Neural Speech)
   * ════════════════════════════════════════════════════════════════════ */
  const converse = useCallback(async (userText: string) => {
    if (closedRef.current || isBusyRef.current) return;
    isBusyRef.current = true;
    setCaption(userText);
    setState("thinking");

    onMessageAdded?.({ role: "user", content: userText });

    const newHistory: Msg[] = [
      ...historyRef.current,
      { role: "user", content: userText, at: Date.now() },
    ];
    setHistory(newHistory);

    const ac = new AbortController();
    abortRef.current = ac;

    const userPrefix = userName ? `(Kullanıcının ismi: ${userName}. Ona ismiyle samimi şekilde hitap et.)\n\n` : "";

    /* Canlı Kamera Görsel Bilgisi */
    let visionContext = "";
    if (cameraActiveRef.current) {
      setAnalyzingVision(true);
      let frame = captureFrameBase64();
      if (!frame) {
        await new Promise((resolve) => setTimeout(resolve, 150));
        frame = captureFrameBase64();
      }
      if (frame) {
        try {
          const visionDesc = await analyzeLiveFrame(frame, userText);
          if (visionDesc) {
            visionContext = `\n\n[CANLI KAMERA GÖRÜNTÜSÜ: ${visionDesc}]\n`;
          }
        } catch (_) {}
      }
      setAnalyzingVision(false);
    }

    const finalPrompt = visionContext ? `${visionContext}Kullanıcı: ${userText}` : userText;

    let reply = "";
    try {
      const chatRes = await fetch("/chatrequest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "fast",
          messages: [
            { role: "system" as const, content: VOICE_PERSONA },
            ...newHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
            { role: "user", content: `${userPrefix}${finalPrompt}` },
          ],
          temperature: 0.7,
          max_tokens: 1200,
        }),
        signal: ac.signal,
      });
      const data = await chatRes.json().catch(() => ({}));
      reply = cleanForSpeech(data?.text || "");
    } catch (_) {}

    if (!reply) reply = "Seni dinliyorum, nasıl yardımcı olabilirim?";

    setHistory((h) => [...h, { role: "assistant", content: reply, at: Date.now() }]);
    setCaption(reply);
    onMessageAdded?.({ role: "assistant", content: reply });

    /* Seslendirme */
    setState("speaking");
    try {
      await speakNeuralUtterance(reply, voiceRef.current || "ece", speedRef.current, (liveLvl) => {
        setLevel(liveLvl);
      });
    } catch (_) {}

    if (!closedRef.current && !ac.signal.aborted) {
      isBusyRef.current = false;
      setState("listening");
      setLevel(0.25);
      setTimeout(() => {
        try {
          if (!closedRef.current && !isBusyRef.current) {
            if (recognitionRef.current) recognitionRef.current.start();
            if (mediaRecRef.current && mediaRecRef.current.state === "inactive") {
              audioChunksRef.current = [];
              mediaRecRef.current.start();
            }
          }
        } catch (_) {}
      }, 150);
    }
  }, [userName, onMessageAdded, captureFrameBase64]);

  /* ── 100% Saf & Güvenilir Groq Whisper Ses → Metin Motoru ── */
  const transcribeAudioBlob = useCallback(async (blob: Blob) => {
    if (blob.size < 3000 || isBusyRef.current || closedRef.current) return;
    try {
      const file = new File([blob], "speech.webm", { type: "audio/webm" });
      const fd = new FormData();
      fd.append("file", file);
      fd.append("model", "whisper-large-v3");
      fd.append("language", "tr");
      fd.append("temperature", "0");
      fd.append("response_format", "json");

      let recognized = "";
      try {
        const res = await fetch("/api/transcribe", { method: "POST", body: fd });
        if (res.ok) {
          const data = await res.json();
          const raw = (data?.text || "").trim();
          const clean = stripHallucinations(raw);
          if (clean && clean.length >= 2) recognized = clean;
        } else if (!recognitionRef.current) {
          toast.error("Ses metne çevrilemedi. Tarayıcı mikrofon ve konuşma iznini kontrol edin.");
        }
      } catch (_) {}

      if (recognized && recognized.length >= 2 && !isBusyRef.current && !closedRef.current) {
        setCaption(recognized);
        void converse(recognized);
      }
    } catch (_) {}
  }, [converse]);

  /* ══════════════════════════════════════════════════════════════════════
   *  MİKROFON & SES ANALİZ MOTORU (Saf Groq Whisper VAD)
   * ════════════════════════════════════════════════════════════════════ */
  const startAudioEngine = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (closedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      micStreamRef.current = stream;

      /* Web Speech fallback: transcript is shown and sent to the same chat path. */
      try {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          recognition.lang = "tr-TR";
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (event: any) => {
            const result = event.results?.[event.results.length - 1];
            const spoken = String(result?.[0]?.transcript || "").trim();
            if (spoken.length >= 2 && !isBusyRef.current && !closedRef.current) {
              setCaption(spoken);
            }
            if (result?.isFinal && spoken.length >= 2 && !isBusyRef.current && !closedRef.current) {
              if (mediaRecRef.current?.state === "recording") {
                try { mediaRecRef.current.stop(); } catch (_) {}
              }
              void converse(spoken);
            }
          };
          recognition.onerror = () => {};
          recognition.onend = () => {
            if (!closedRef.current && !isBusyRef.current) {
              try { recognition.start(); } catch (_) {}
            }
          };
          recognitionRef.current = recognition;
          recognition.start();
        }
      } catch (_) {}

      /* 1. Kesintisiz MediaRecorder */
      try {
        const mime = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm";
        const mr = new MediaRecorder(stream, { mimeType: mime });
        mediaRecRef.current = mr;
        audioChunksRef.current = [];

        mr.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            audioChunksRef.current.push(e.data);
          }
        };

        mr.onstop = () => {
          if (audioChunksRef.current.length > 0) {
            const blob = new Blob(audioChunksRef.current, { type: mime });
            audioChunksRef.current = [];
            void transcribeAudioBlob(blob);
          }
        };

        mr.start();
      } catch (_) {}

      /* 2. Web Audio Analyser & Akıllı Gürültü Filtreli VAD */
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        if (AC) {
          const ctx = new AC();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;

          const buf = new Uint8Array(analyser.frequencyBinCount);
          let speechStart = 0;

          const tickAudio = () => {
            if (closedRef.current) return;
            if (!isBusyRef.current && state !== "speaking") {
              analyser.getByteTimeDomainData(buf);
              const rms = computeRms(buf);
              const curLvl = clamp(rms / 12, 0.15, 1.2);
              setLevel((prev) => prev * 0.4 + curLvl * 0.6);

              /* Konuşma Başlangıcı (En az 3.8 RMS enerji) */
              if (rms > 3.8) {
                if (!speechDetectedRef.current) {
                  speechDetectedRef.current = true;
                  speechStart = Date.now();
                }
                if (silenceTimerRef.current) {
                  clearTimeout(silenceTimerRef.current);
                  silenceTimerRef.current = null;
                }
              } else if (speechDetectedRef.current && !silenceTimerRef.current && rms < 2.5) {
                /* Sessizlik Algılandı (600ms) */
                silenceTimerRef.current = setTimeout(() => {
                  const duration = Date.now() - speechStart;
                  speechDetectedRef.current = false;
                  silenceTimerRef.current = null;

                  if (duration >= 350 && mediaRecRef.current && mediaRecRef.current.state === "recording") {
                    try {
                      mediaRecRef.current.stop();
                      setTimeout(() => {
                        if (!closedRef.current && !isBusyRef.current && micStreamRef.current) {
                          try {
                            audioChunksRef.current = [];
                            mediaRecRef.current?.start();
                          } catch (_) {}
                        }
                      }, 200);
                    } catch (_) {}
                  } else {
                    /* Çok kısa gürültü / öksürük — temizle ve devam et */
                    audioChunksRef.current = [];
                  }
                }, 600);
              }
            }
            rafRef.current = requestAnimationFrame(tickAudio);
          };
          rafRef.current = requestAnimationFrame(tickAudio);
        }
      } catch (_) {}

      setState("listening");
    } catch (err) {
      console.error("Mic init fail:", err);
      toast.error("Mikrofon izni gerekli — lütfen tarayıcıdan izin verin");
    }
  }, [converse, transcribeAudioBlob]);

  /* Yaşam Döngüsü */
  useEffect(() => {
    if (open) {
      closedRef.current = false;
      isBusyRef.current = false;
      setState("listening");
      unlockAudioEngine();
      haptic(14);
      void startAudioEngine();
    } else {
      cleanup();
    }
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const interrupt = useCallback(() => {
    abortRef.current?.abort();
    stopNeuralSpeech();
    isBusyRef.current = false;
    setState("listening");
    setCaption("");
    haptic([8, 30, 8]);
  }, []);

  const submitText = useCallback(async () => {
    const text = textInput.trim();
    if (!text || isBusyRef.current) return;
    setTextInput("");
    await converse(text);
  }, [textInput, converse]);

  if (!open) return null;

  const isListening = state === "listening";
  const isThinking = state === "thinking";
  const isSpeaking = state === "speaking";
  const hasText = textInput.trim().length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sesli Sohbet Modu"
      className="fixed inset-0 z-[9999] flex flex-col bg-[#0a0a0c] text-white select-none animate-fade-in overflow-hidden font-sans"
    >
      {/* KAMERA VİDEO AKIŞI (DOM'da her zaman hazır durur) */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover z-0"
        style={{ display: cameraActive ? "block" : "none" }}
      />
      {cameraActive && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/75 pointer-events-none z-10" />
      )}

      {/* ÜST BAR */}
      <header className="relative shrink-0 flex items-center justify-between px-4 pt-4 h-[76px] z-20">
        {!cameraActive ? (
          <>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowTranscript(true)}
                aria-label="Konuşma geçmişini aç"
                className="w-[46px] h-[46px] rounded-full bg-[#141416]/80 backdrop-blur-md border border-zinc-800/80 shadow-sm flex items-center justify-center text-white active:scale-95 transition cursor-pointer"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="17" x2="14" y2="17" />
                </svg>
              </button>
              <div className="h-[46px] px-5 rounded-full bg-[#141416]/80 backdrop-blur-md border border-zinc-800/80 shadow-sm flex items-center gap-2">
                <span className="text-[15px] font-medium text-white tracking-tight">Live</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowVoices(true)}
                aria-label="Ses ayarlarını aç"
                className="w-[46px] h-[46px] rounded-full bg-[#141416]/80 backdrop-blur-md border border-zinc-800/80 shadow-sm flex items-center justify-center text-white active:scale-95 transition cursor-pointer"
              >
                <Volume2 className="w-5 h-5 text-blue-400" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="h-[42px] px-4 rounded-full bg-black/60 backdrop-blur-md border border-white/20 shadow-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-sm font-semibold text-white tracking-tight">Canlı Vision</span>
            </div>

            <button
              onClick={flipCamera}
              aria-label="Kamerayı çevir"
              className="w-[44px] h-[44px] rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white flex items-center justify-center active:scale-95 transition cursor-pointer"
            >
              <RotateCw className="w-5 h-5" />
            </button>
          </>
        )}
      </header>

      {/* ORTA BÖLÜM */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 min-h-0 z-20">
        {!cameraActive ? (
          <div className="relative flex items-center justify-center w-[399px] h-[399px] max-w-full aspect-square">
            <button
              onClick={() => setVizType((v) => VIZ_ORDER[(VIZ_ORDER.indexOf(v) - 1 + VIZ_ORDER.length) % VIZ_ORDER.length])}
              aria-label="Animasyonu değiştir (geri)"
              className="absolute left-1 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => setVizType((v) => VIZ_ORDER[(VIZ_ORDER.indexOf(v) + 1) % VIZ_ORDER.length])}
              aria-label="Animasyonu değiştir (ileri)"
              className="absolute right-1 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            {vizType === "orb" ? (
              <GradientOrb className="rounded-full" />
            ) : (
              <SiriWave variant={vizType} level={level} size={399} renderScale={0.7} className="w-full h-full" />
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center w-full">
            {analyzingVision && (
              <div className="px-5 py-2 rounded-full bg-black/70 backdrop-blur-xl border border-white/20 text-white text-xs font-semibold flex items-center gap-2 shadow-2xl animate-pulse">
                <Sparkles className="w-4 h-4 text-cyan-400 animate-spin" />
                <span>Kamera Analiz Ediliyor...</span>
              </div>
            )}
          </div>
        )}

        {/* Altyazı */}
        <div className="mt-6 max-w-md text-center min-h-[3.5rem] px-3">
          {caption ? (
            <p
              key={caption}
              className="text-[16px] text-zinc-100 leading-relaxed text-balance px-4 py-2 drop-shadow-md"
            >
              {caption}
            </p>
          ) : (
            <p className="text-[14px] text-zinc-400 drop-shadow-md">
              {isListening && (cameraActive ? "Kameraya göstererek konuşabilirsin" : "Dinliyorum, konuşabilirsin")}
              {isThinking && "Düşünüyorum…"}
              {isSpeaking && "Konuşuyorum — kesmek için dokun"}
            </p>
          )}
        </div>
      </main>

      {/* ALT BAR */}
      <footer className="shrink-0 w-full px-4 pb-4 pt-2 z-20">
        {/* 1. VISION MODU: SADECE 3 BUTON (Mavi Kamera / Liveye Dön + Siri Dalga + Kapat) */}
        {cameraActive ? (
          <div className="flex items-center justify-between gap-3 max-w-sm mx-auto w-full">
            {/* 1. Live'a Dönme Tuşu (Mavi Kamera) */}
            <BlueCameraButton active onClick={stopCamera} />

            {/* 2. Siri Dalga Animasyonu (Ortada parlayan kapsül - arka plansız) */}
            <div className="flex-1 h-[56px] flex items-center justify-center overflow-hidden px-2 relative">
              <SiriWave
                variant={isSpeaking ? "wave" : isThinking ? "fluid-dots" : "wave"}
                level={level}
                size={180}
                renderScale={0.65}
                className="w-full h-full scale-125"
              />
            </div>

            {/* 3. Kapatma Tuşu (X) */}
            <button
              onClick={handleClose}
              aria-label="Sesli modu kapat"
              className="w-[56px] h-[56px] rounded-full bg-white hover:bg-zinc-200 text-black flex items-center justify-center shrink-0 shadow-xl active:scale-95 transition cursor-pointer"
            >
              <X className="w-[26px] h-[26px] text-black" strokeWidth={2.4} />
            </button>
          </div>
        ) : (
          /* 2. NORMAL SESLİ MOD */
          <div className="flex items-center gap-[10px] max-w-2xl mx-auto">
            {/* Mavi Kamera Butonu */}
            <BlueCameraButton active={false} onClick={() => void startCamera(facingMode)} />

            {/* Yazı Giriş Hapı */}
            <div className="flex-1 h-[58px] rounded-full bg-[#141416] border border-zinc-800 shadow-sm flex items-center gap-1 pl-2 pr-4 min-w-0">
              <button
                aria-label="Ekle"
                className="w-[42px] h-[42px] rounded-full flex items-center justify-center text-white hover:bg-zinc-800 active:scale-95 transition shrink-0"
              >
                <Plus className="w-[22px] h-[22px]" strokeWidth={1.9} />
              </button>
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                    e.preventDefault();
                    void submitText();
                  }
                }}
                placeholder="Mini AI'ya sor"
                className="flex-1 min-w-0 bg-transparent outline-none text-[16px] text-white placeholder:text-zinc-500"
              />
              {hasText && (
                <button
                  onClick={() => void submitText()}
                  aria-label="Gönder"
                  className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shrink-0 active:scale-95 transition font-bold cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" strokeWidth={2.4} />
                </button>
              )}
            </div>

            {/* Mikrofon Butonu */}
            <button
              onClick={() => {
                if (isSpeaking) {
                  interrupt();
                  return;
                }
                try { recognitionRef.current?.start(); } catch (_) {}
              }}
              aria-label={isSpeaking ? "Sözünü kes ve konuş" : "Mikrofon"}
              className="relative w-[58px] h-[58px] rounded-full bg-[#141416] border border-zinc-800 shadow-sm flex items-center justify-center shrink-0 active:scale-95 transition text-white cursor-pointer"
            >
              <Mic className={`w-[22px] h-[22px] ${isThinking ? "text-zinc-600" : "text-white"}`} strokeWidth={1.9} />
            </button>

            {/* Kapat Butonu */}
            <button
              onClick={handleClose}
              aria-label="Sesli modu kapat"
              className="w-[58px] h-[58px] rounded-full bg-[#1c1c1f] hover:bg-[#27272a] border border-zinc-800 text-white flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition cursor-pointer"
            >
              <X className="w-[24px] h-[24px] text-white" strokeWidth={2.1} />
            </button>
          </div>
        )}

        <div className="flex justify-center pt-3 pb-1">
          <div className="w-[140px] h-[4px] rounded-full bg-slate-300/80" aria-hidden />
        </div>
      </footer>

      {/* Ses Paneli */}
      {showVoices && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md animate-fade-in"
          onClick={() => setShowVoices(false)}
        >
          <div
            className="w-full max-w-md bg-[#18181b] border border-zinc-800 rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Asistan Sesi</h3>
              <button onClick={() => setShowVoices(false)} className="p-2 text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {VOICES.map((v) => (
                <div
                  key={v.id}
                  onClick={() => {
                    setVoice(v.id);
                    haptic(8);
                    unlockAudioEngine();
                    speakNeuralUtterance(v.preview, v.id, 1).catch(() => {});
                  }}
                  className={`flex items-center justify-between p-3.5 rounded-2xl border transition cursor-pointer ${
                    v.id === voice ? "bg-zinc-800 border-blue-500" : "bg-zinc-900 border-zinc-800"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: v.tone }} />
                    <div>
                      <div className="text-sm font-semibold">{v.name}</div>
                      <div className="text-xs text-zinc-400">{v.desc}</div>
                    </div>
                  </div>
                  {v.id === voice && <Check className="w-4 h-4 text-blue-400" />}
                </div>
              ))}
            </div>
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-zinc-300">Konuşma Hızı</span>
                <span className="text-xs text-zinc-400">{speed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.6}
                step={0.05}
                value={speed}
                onChange={(e) => { setSpeed(parseFloat(e.target.value)); haptic(3); }}
                className="w-full accent-blue-500"
              />
            </div>
            <button
              onClick={() => setShowVoices(false)}
              className="w-full h-11 rounded-2xl bg-white text-black font-semibold text-sm"
            >
              Tamam
            </button>
          </div>
        </div>
      )}

      {/* Geçmiş Paneli */}
      {showTranscript && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md animate-fade-in"
          onClick={() => setShowTranscript(false)}
        >
          <div
            className="w-full max-w-lg bg-[#18181b] border border-zinc-800 rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl text-white space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Konuşma Geçmişi</h3>
              <button onClick={() => setShowTranscript(false)} className="p-2 text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3">
              {history.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-zinc-500 text-sm">
                  Henüz bir konuşma yapılmadı.
                </div>
              ) : (
                history.map((m, i) => (
                  <div key={i} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                        m.role === "user" ? "bg-blue-600 text-white" : "bg-zinc-800 text-zinc-100"
                      }`}
                    >
                      {m.content}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 px-1">
                      {m.role === "user" ? "Sen" : "Mini AI"} • {formatTime(m.at)}
                    </span>
                  </div>
                ))
              )}
            </div>
            <button
              onClick={() => setShowTranscript(false)}
              className="w-full h-11 rounded-2xl bg-zinc-800 text-white font-semibold text-sm"
            >
              Kapat
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default VoiceMode;
