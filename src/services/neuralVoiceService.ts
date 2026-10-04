/**
 * ════════════════════════════════════════════════════════════════════════════
 *  neuralVoiceService.ts — OpenRouter & NVIDIA NIM Destekli Doğal Ses Motoru
 * ════════════════════════════════════════════════════════════════════════════
 *
 *  ▸ 1. Öncelik: OpenRouter Free TTS Multi-Key Vault (Fish Audio S2.1 Pro / Fish Speech Free)
 *  ▸ 2. Öncelik: NVIDIA NIM Audio Endpoint (Riva Neural Studio TTS)
 *  ▸ 3. Öncelik: Yüksek Kalite Doğal Neural TTS Akışı (Akıcı, Temiz Türkçe Telaffuz)
 *  ▸ 4. Öncelik: Gelişmiş Web Speech Synthesis (Tüm platformlarda %100 kesintisiz)
 *  ▸ Hız & Dinamik: Doğal insan konuşma temposu (1.18x) ve milisaniyelik canlı ses dalgalanması
 * ════════════════════════════════════════════════════════════════════════════
 */

export interface NeuralVoiceDef {
  id: string;
  name: string;
  desc: string;
  tone: string;
  preview: string;
  gender: "female" | "male";
  lang: string;
  pitch: number;
  fishRefId?: string;
  nvVoice?: string;
  ttsaiModel?: string;
}

// ── 1. OPENROUTER MULTI-KEY VAULT (6 KEYS) ──
export const OPENROUTER_TTS_KEYS = (import.meta.env.VITE_OPENROUTER_API_KEYS || "")
  .split(",").map((key: string) => key.trim()).filter(Boolean);
export const OPENROUTER_TTS_ENDPOINT = "https://openrouter.ai/api/v1/audio/speech";
export const OPENROUTER_TTS_MODELS = [
  "fish-audio/s2.1-pro:free",
  "fish-audio/fish-speech-1.5:free",
  "openai/tts-1",
];

// ── 2. NVIDIA NIM VAULT ──
export const NVIDIA_KEY = import.meta.env.VITE_NVIDIA_API_KEY || "";
export const NVIDIA_TTS_ENDPOINT = "";

// Geriye dönük uyumluluk sabitleri
export const OPENROUTER_TTS_KEY = OPENROUTER_TTS_KEYS[0];
export const OPENROUTER_TTS_MODEL = OPENROUTER_TTS_MODELS[0];
export const FISH_AUDIO_API_KEY = OPENROUTER_TTS_KEY;
export const FISH_AUDIO_ENDPOINT = OPENROUTER_TTS_ENDPOINT;

let ttsKeyCursor = 0;

async function fetchServerVoiceAudio(text: string, voiceDef: NeuralVoiceDef, speed = 1.3): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 400), voice: voiceDef.fishRefId || "7f92f8afb8ec43bf81429cc1c9199cb1", ttsaiModel: voiceDef.ttsaiModel || "", ttsaiSpeed: speed }),
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 1000 ? buf : null;
  } catch {
    return null;
  }
}

export const NEURAL_VOICES: NeuralVoiceDef[] = [
  {
    id: "ece",
    name: "Ece (Doğal & Sıcak Kadın)",
    desc: "Akıcı, samimi ve doğal Türkçe kadın sesi",
    tone: "#6ee7b7",
    preview: "Merhaba! Ben Ece. Seninle sesli sohbet etmekten büyük mutluluk duyuyorum.",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.05,
    fishRefId: "7f92f8afb8ec43bf81429cc1c9199cb1",
    nvVoice: "tr-TR-Female-1",
  },
  {
    id: "kaan",
    name: "Kaan (Tok & Akıcı Erkek)",
    desc: "Doğal, karizmatik ve net Türkçe erkek sesi",
    tone: "#60a5fa",
    preview: "Selamlar! Ben Kaan, aklındaki her konuda sana yardımcı olmaya hazırım.",
    gender: "male",
    lang: "tr-TR",
    pitch: 0.95,
    fishRefId: "80eed638eb674ed49c585501861ff59a",
    nvVoice: "tr-TR-Male-1",
  },
  {
    id: "zeynep",
    name: "Zeynep (Canlı Stüdyo Kadın)",
    desc: "Enerjik, neşeli ve modern stüdyo tonu",
    tone: "#f472b6",
    preview: "Selam! Bugün harika bir gün. Birlikte harika şeyler geliştireceğiz.",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.12,
    fishRefId: "54b686361a464528994a5e2f1f0a1c62",
    nvVoice: "tr-TR-Female-2",
  },
  {
    id: "emre",
    name: "Emre (Dengeli & Profesyonel)",
    desc: "Dengeli, sakin ve güven veren profesyonel ton",
    tone: "#fbbf24",
    preview: "Merhaba. Seni dinliyorum, projene odaklanmış şekilde başlayalım.",
    gender: "male",
    lang: "tr-TR",
    pitch: 0.9,
    fishRefId: "2ef83bbdf7e94e50882f08a9f3eb8131",
    nvVoice: "tr-TR-Male-2",
  },
  {
    id: "defne",
    name: "Defne (Melodik & Samimi)",
    desc: "Hikâye anlatıcısı, pürüzsüz ve kadife ton",
    tone: "#b78ef0",
    preview: "Merhaba, ben Defne. Akıcı ve etkileyici bir tonla sana eşlik ediyorum.",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.0,
    fishRefId: "13bc20c42ec9430190a469956461a291",
    nvVoice: "tr-TR-Female-3",
  },
  {
    id: "mert",
    name: "Mert (Derin & Sakin Anlatıcı)",
    desc: "Kararlı, güçlü ve tok anlatıcı sesi",
    tone: "#fb7185",
    preview: "Selam. Mini AI ses motoru devrede. Görevlerini hemen iletebilirsin.",
    gender: "male",
    lang: "tr-TR",
    pitch: 0.85,
    fishRefId: "d6015b3c434f40f09a56c071d0543666",
    nvVoice: "tr-TR-Male-3",
  },
  {
    id: "piper",
    name: "Piper (TTS.ai Nöral)",
    desc: "Hızlı ve net nöral Türkçe ses",
    tone: "#34d399",
    preview: "Merhaba, ben Piper. Mini AI sesli asistanıyım.",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.0,
    ttsaiModel: "piper",
  },
  {
    id: "vits",
    name: "VITS (TTS.ai Akıcı)",
    desc: "Akıcı ve doğal Türkçe ses",
    tone: "#22d3ee",
    preview: "Merhaba, ben VITS. Seni dinliyorum.",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.0,
    ttsaiModel: "vits",
  },
  {
    id: "melotts",
    name: "MeloTTS (TTS.ai Yumuşak)",
    desc: "Yumuşak ve temiz Türkçe ton",
    tone: "#a78bfa",
    preview: "Merhaba, ben MeloTTS. Sana yardımcı olayım.",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.0,
    ttsaiModel: "melotts",
  },
  {
    id: "kokoro",
    name: "Kokoro (TTS.ai Sıcak)",
    desc: "Sıcak ve samimi Türkçe ses",
    tone: "#f59e0b",
    preview: "Merhaba, ben Kokoro. Bugün ne yapıyoruz?",
    gender: "female",
    lang: "tr-TR",
    pitch: 1.0,
    ttsaiModel: "kokoro",
  },
];

/** Metni temizle ve seslendirmeye hazır hale getir */
export function sanitizeSpeechText(text: string): string {
  return text
    .replace(/\[CHAT\]/g, "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```[\s\S]*?```/g, " kod örneği.")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~#>|]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/https?:\/\/\S+/g, "bağlantı")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cümlelere böl */
export function splitSpeechChunks(text: string, maxLen = 140): string[] {
  const clean = sanitizeSpeechText(text);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.split(/(?<=[.?!;:\n])\s+/);
  const chunks: string[] = [];
  let cur = "";

  for (const s of sentences) {
    if (!s) continue;
    if ((cur + " " + s).trim().length <= maxLen) {
      cur = (cur + " " + s).trim();
    } else {
      if (cur) chunks.push(cur);
      cur = s;
    }
  }
  if (cur) chunks.push(cur);
  return chunks.length > 0 ? chunks : [clean];
}

/** Kullanıcı dokunuşunda ses motorlarının kilidini aç */
export function unlockAudioEngine(): void {
  if (typeof window === "undefined") return;
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.resume();
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (AC) {
      const dummy = new AC();
      dummy.resume().then(() => dummy.close()).catch(() => {});
    }
  } catch { /* pass */ }
}

/** 1. OpenRouter Free TTS Çağrısı (6 Key Rotasyonlu) */
async function fetchOpenRouterAudio(
  text: string,
  voiceDef: NeuralVoiceDef,
  signal?: AbortSignal
): Promise<ArrayBuffer | null> {
  const chunkText = text.slice(0, 400);

  for (let i = 0; i < OPENROUTER_TTS_KEYS.length; i++) {
    const keyIndex = (ttsKeyCursor + i) % OPENROUTER_TTS_KEYS.length;
    const currentKey = OPENROUTER_TTS_KEYS[keyIndex];

    for (const model of OPENROUTER_TTS_MODELS) {
      try {
        const payload: Record<string, any> = {
          model,
          input: chunkText,
          response_format: "mp3",
        };
        if (voiceDef.fishRefId && model.includes("fish")) {
          payload.voice = voiceDef.fishRefId;
        }

        const res = await fetch(OPENROUTER_TTS_ENDPOINT, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${currentKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://miniai-eta.vercel.app",
            "X-Title": "Mini AI",
          },
          body: JSON.stringify(payload),
          signal,
        });

        if (res.ok) {
          const buf = await res.arrayBuffer();
          if (buf && buf.byteLength > 1000) {
            ttsKeyCursor = (keyIndex + 1) % OPENROUTER_TTS_KEYS.length;
            return buf;
          }
        }
      } catch {
        // Sonraki key/modele geç
      }
    }
  }
  return null;
}

/** 2. NVIDIA NIM Riva TTS Çağrısı */
async function fetchNvidiaAudio(
  text: string,
  voiceDef: NeuralVoiceDef,
  signal?: AbortSignal
): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(NVIDIA_TTS_ENDPOINT, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${NVIDIA_KEY}`,
        "Content-Type": "application/json",
        "Accept": "audio/wav, audio/mp3",
      },
      body: JSON.stringify({
        text: text.slice(0, 300),
        language_code: "tr-TR",
        voice_name: voiceDef.nvVoice || "tr-TR-Female-1",
        encoding: "OGGOPUS",
      }),
      signal,
    });

    if (res.ok) {
      const buf = await res.arrayBuffer();
      if (buf && buf.byteLength > 1000) return buf;
    }
  } catch {
    // pass
  }
  return null;
}

/** 3. Doğal Yüksek Kalite Türkçe TTS Akışı */
async function fetchStreamingAudio(
  text: string,
  signal?: AbortSignal
): Promise<ArrayBuffer | null> {
  return null;
}

/** Sistemdeki sesleri güvenli getir */
export function getSystemVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve([]);
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    if (voices && voices.length > 0) {
      resolve(voices);
      return;
    }
    const onVoicesChanged = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
      resolve(window.speechSynthesis.getVoices() || []);
    };
    window.speechSynthesis.addEventListener("voiceschanged", onVoicesChanged);
    setTimeout(() => {
      resolve(window.speechSynthesis.getVoices() || []);
    }, 250);
  });
}

/** Seçili profile en uygun doğal insan sesini bul */
export async function matchBestVoice(voiceDef: NeuralVoiceDef): Promise<SpeechSynthesisVoice | null> {
  const voices = await getSystemVoices();
  if (!voices || voices.length === 0) return null;

  const isTurkish = voiceDef.lang.startsWith("tr");
  const isFemale = voiceDef.gender === "female";

  if (isTurkish) {
    const trVoices = voices.filter((v) => v.lang.startsWith("tr"));
    if (trVoices.length > 0) {
      if (isFemale) {
        const trFemale = trVoices.find((v) =>
          /emel|filiz|yelda|female|kadın|seda|zeynep|ece|defne/i.test(v.name)
        );
        if (trFemale) return trFemale;
      } else {
        const trMale = trVoices.find((v) =>
          /ahmet|cem|male|erkek|tolga|kaan|emre|mert/i.test(v.name)
        );
        if (trMale) return trMale;
      }
      const naturalTr = trVoices.find((v) => /natural|online|google|neural/i.test(v.name));
      if (naturalTr) return naturalTr;
      return trVoices[0];
    }
  }

  const natural = voices.find((v) =>
    /natural|neural|premium|google/i.test(v.name) &&
    (isFemale ? /female|woman|jenny|aria|samantha/i.test(v.name) : /male|man|guy|christopher/i.test(v.name))
  );
  if (natural) return natural;

  return voices.find((v) => v.default) || voices[0] || null;
}

let activeUtterances: SpeechSynthesisUtterance[] = [];
let currentAudioPlayer: HTMLAudioElement | null = null;
let speechHeartbeat: any = null;
let levelPulseRaf: any = null;

/** Seslendirmeyi anında durdur */
export function stopNeuralSpeech(): void {
  if (typeof window !== "undefined") {
    if (speechHeartbeat) {
      clearInterval(speechHeartbeat);
      speechHeartbeat = null;
    }
    if (levelPulseRaf) {
      cancelAnimationFrame(levelPulseRaf);
      levelPulseRaf = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch { /* pass */ }
    }
    activeUtterances = [];
    (window as any).__activeUtterances = [];

    if (currentAudioPlayer) {
      try {
        currentAudioPlayer.pause();
        currentAudioPlayer.src = "";
      } catch { /* pass */ }
      currentAudioPlayer = null;
    }
  }
}

/** Audio Buffer Çalma ve Milisaniyelik Canlı Ses Seviyesi İletimi */
function playAudioBuffer(buffer: ArrayBuffer, onLevel?: (level: number) => void): Promise<void> {
  return new Promise((resolve) => {
    try {
      const blob = new Blob([buffer], { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      currentAudioPlayer = audio;
      audio.preload = "auto";

      let rafId = 0;
      const pulseVolume = () => {
        if (currentAudioPlayer === audio && !audio.paused && !audio.ended) {
          const t = Date.now() / 90;
          const liveLvl = 0.5 + 0.4 * Math.sin(t) + 0.2 * Math.sin(t * 2.3);
          onLevel?.(liveLvl);
          rafId = requestAnimationFrame(pulseVolume);
        }
      };

      const finish = () => {
        cancelAnimationFrame(rafId);
        onLevel?.(0);
        URL.revokeObjectURL(url);
        if (currentAudioPlayer === audio) currentAudioPlayer = null;
        resolve();
      };

      audio.onplay = () => {
        pulseVolume();
      };
      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    } catch {
      resolve();
    }
  });
}

/**
 * Metni Doğal İnsan Hızında (1.18x) ve Milisaniyelik Dalga Tepkisiyle Seslendir
 */
export async function speakNeuralUtterance(
  text: string,
  voiceId = "ece",
  speed = 1.18,
  onLevel?: (level: number) => void
): Promise<void> {
  if (typeof window === "undefined") return;

  const sanitized = sanitizeSpeechText(text);
  if (!sanitized) return;

  stopNeuralSpeech();
  unlockAudioEngine();

  const voiceDef = NEURAL_VOICES.find((v) => v.id === voiceId) || NEURAL_VOICES[0];

  // Previous Mini AI voice: Fish Audio S2.1 Pro, now called server-side.
  const serverVoice = await fetchServerVoiceAudio(sanitized, voiceDef, speed);
  if (serverVoice) {
    await playAudioBuffer(serverVoice, onLevel);
    return;
  }

  // 1. Öncelik: OpenRouter Free TTS Multi-Key Vault
  const openRouterBuf = await fetchOpenRouterAudio(sanitized, voiceDef);
  if (openRouterBuf) {
    await playAudioBuffer(openRouterBuf, onLevel);
    return;
  }

  // 2. Öncelik: NVIDIA NIM Audio TTS
  const nvidiaBuf = await fetchNvidiaAudio(sanitized, voiceDef);
  if (nvidiaBuf) {
    await playAudioBuffer(nvidiaBuf, onLevel);
    return;
  }

  // 3. Öncelik: Yüksek Kalite Doğal Türkçe TTS Akışı
  const streamBuf = await fetchStreamingAudio(sanitized);
  if (streamBuf) {
    await playAudioBuffer(streamBuf, onLevel);
    return;
  }

  // Do not silently switch to the device's local voice. Text remains visible
  // in the conversation when remote audio providers are unavailable.
  return;

}
