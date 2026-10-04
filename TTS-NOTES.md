# Mini AI — Seslendirme (TTS) Entegrasyonu

## Özet
Sesli moda ("Asistan Sesi") **tts.ai nöral sesleri** eklendi. Kullanıcı sesten birini
seçince, AI yanıtları o sesle okunur; listede bir sese tıklayınca kısa bir **önizleme** çalar.

Eklenen sesler (kani HARİÇ): `piper`, `vits`, `melotts`, `kokoro`.

## Mimari
- **Frontend**
  - `src/services/neuralVoiceService.ts` → `NEURAL_VOICES` listesine yeni sesler
    (`ttsaiModel` alanı ile). `fetchServerVoiceAudio()` isteği `/api/speak`'e
    `ttsaiModel` gönderir.
  - `src/components/VoiceMode.tsx` → "Asistan Sesi" listesine 4 yeni ses; tıklayınca
    `speakNeuralUtterance(v.preview, v.id, 1)` ile önizleme; varsayılan hız **1x**.
- **Backend:** `api/speak.js`
  - Sağlayıcı sırası: **(0) tts.ai** → (1) OpenRouter Fish Audio → (2) NVIDIA → (3) boş.
  - tts.ai çağrısı `https://tts.ai/v1/audio/speech` (Bearer). **3 denemeli retry** var.
  - Anahtar `process.env.TTSAI_API_KEY`'den okunur (koda gömülü DEĞİL).

## Konuşma Hızı (speed)
- `api/speak.js` → `ttsaiSpeed` (0.5–2.0 clamp, varsayılan **1.3**) tts.ai gövdesine gider.
- `neuralVoiceService.ts` → `fetchServerVoiceAudio(text, voiceDef, speed)`, `speakNeuralUtterance` hızı iletir.
- `VoiceMode.tsx` → "Asistan Sesi" modalında **Konuşma Hızı slider'ı** (0.8–1.6). `LS_SPEED_KEY` = `voice-mode-speed-v2` (eski "1" değerini geçersiz kılmak için).
- Not: `playbackRate` kullanılmıyor; hız tts.ai'de sunucu tarafında üretiliyor (perde bozulmaz).

## Gecikme (latency) — DURUM: GERİ ALINDI
- Denendi: "Hızlı Yanıt" modu (streaming + cihazın yerleşik TTS'i ile cümle cümle anında okuma). İlk ses ~5s → ~1s'ye indi.
- **Kullanıcı isteğiyle GERİ ALINDI** ("eski haline getir"): VoiceMode eski akışına döndü (tüm cevabı al → tts.ai ile oku). Sesli mod yine doğal tts.ai sesini kullanıyor.
- Ölçümler (referans): LLM `fast` ilk-token ~0.5–1.0s · tts.ai TTS ~4–5s. ≤1s için gerçek realtime ses modeli veya Groq benzeri çok hızlı LLM gerekir.
- NOT: Aynı gün eklenen `speakLocalUtterance` / `waitForLocalSpeechEnd` fonksiyonları da kaldırıldı.

## Env
- `TTSAI_API_KEY` → `.env.local` (gizli), `.env.example` (şablon), Vercel projesi.
- Vercel'e yazmak: `VERCEL_TOKEN=... node scripts/set-vercel-env.mjs`

## Deploy
```bash
cd /root/miniai-web
npx vite build                       # frontend
VERCEL_TOKEN=... node deploy_to_vercel.mjs   # dist + api/* + alias
```

## Doğrulama (yerel)
```bash
node /tmp/test_speak.mjs   # 4 ses için handler'ı çağırır
# Beklenen: piper/vits/melotts/kokoro → code:200, provider:"ttsai-*"
```

## "Kelime yarıda kalma" düzeltmesi (streaming tail-drop)
Kök neden: hem `api/chat.js` (backend) hem `aiProviderService.ts` (frontend) streaming döngüsü, akış bittiğinde **satır sonu (`\n`) olmadan kalan son `buffer` parçasını işlemiyordu** → modelin son kelimesi/parçası kayboluyordu (bazen).
Düzeltme: döngü sonunda `decoder.decode()` ile boşaltıldı + newline'sız kalan `buffer` içindeki son `data:` satırı da işlendi.

## Durum
- [x] Kod + build + handler testi (hepsi 200)
- [ ] Canlı deploy (VERCEL_TOKEN bekleniyor)
- [ ] TTSAI_API_KEY'in Vercel'e yazılması
