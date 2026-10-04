/**
 * ════════════════════════════════════════════════════════════════════════════
 *  roboflowVisionService.ts — Resmi Roboflow & Derin Görsel Analiz Motoru
 * ════════════════════════════════════════════════════════════════════════════
 *  Roboflow credentials are server-only in /api/vision-detect.js.
 *  Multimodal Motoru: Gemini Flash Vision LPU
 * ════════════════════════════════════════════════════════════════════════════
 */

export const ROBOFLOW_API_KEY = "";
export const ROBOFLOW_MODEL = "coco";
export const ROBOFLOW_VERSION = "3";

export interface RoboflowPrediction {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  class: string;
  class_id: number;
  detection_id: string;
}

export const COCO_TRANSLATIONS_TR: Record<string, string> = {
  person: "insan/kişi",
  bicycle: "bisiklet",
  car: "araba",
  motorcycle: "motosiklet",
  airplane: "uçak",
  bus: "otobüs",
  train: "tren",
  truck: "kamyon",
  boat: "tekne",
  "traffic light": "trafik ışığı",
  "fire hydrant": "yangın musluğu",
  "stop sign": "dur tabelası",
  "parking meter": "parkmetre",
  bench: "bank",
  bird: "kuş",
  cat: "kedi",
  dog: "köpek",
  horse: "at",
  sheep: "koyun",
  cow: "inek",
  elephant: "fil",
  bear: "ayı",
  zebra: "zebra",
  giraffe: "zürafa",
  backpack: "sırt çantası",
  umbrella: "şemsiye",
  handbag: "el çantası",
  tie: "kravat",
  suitcase: "bavul",
  frisbee: "frizbi",
  skis: "kayak",
  snowboard: "snowboard",
  "sports ball": "top",
  kite: "uçurtma",
  "baseball bat": "beyzbol sopası",
  "baseball glove": "beyzbol eldiveni",
  skateboard: "kaykay",
  surfboard: "sörf tahtası",
  "tennis racket": "tenis raketi",
  bottle: "şişe",
  "wine glass": "kadeh",
  cup: "bardak/fincan",
  fork: "çatal",
  knife: "bıçak",
  spoon: "kaşık",
  bowl: "kase",
  banana: "muz",
  apple: "elma",
  sandwich: "sandviç",
  orange: "portakal",
  broccoli: "brokoli",
  carrot: "havuç",
  "hot dog": "sosisli",
  pizza: "pizza",
  donut: "donut",
  cake: "pasta/kek",
  chair: "sandalye",
  couch: "koltuk",
  "potted plant": "saksı bitkisi",
  bed: "yatak",
  "dining table": "masa",
  toilet: "tuvalet",
  tv: "televizyon/ekran",
  laptop: "dizüstü bilgisayar/laptop",
  mouse: "fare/mouse",
  remote: "kumanda",
  keyboard: "klavye",
  "cell phone": "akıllı telefon",
  microwave: "mikrodalga",
  oven: "fırın",
  toaster: "ekmek kızartma makinesi",
  sink: "lavabo",
  refrigerator: "buzdolabı",
  book: "kitap",
  clock: "saat",
  vase: "vazo",
  scissors: "makas",
  "teddy bear": "oyuncak ayı",
  "hair drier": "saç kurutma makinesi",
  toothbrush: "diş fırçası",
};

/**
 * Resmi Roboflow Serverless Inference API Çağrısı
 */
export async function runRoboflowInference(
  base64Image: string,
  confidenceThreshold = 0.40
): Promise<RoboflowPrediction[]> {
  const cleanBase64 = base64Image
    .replace(/^data:image\/[a-z]+;base64,/, "")
    .trim();

  if (!cleanBase64 || cleanBase64.length < 50) return [];

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const response = await fetch("/api/vision-detect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: cleanBase64, confidence: Math.round(confidenceThreshold * 100) }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.ok) {
      const data = await response.json();
      if (data && Array.isArray(data.predictions)) {
        return data.predictions.filter((p: any) => p.confidence >= confidenceThreshold);
      }
    }
  } catch (_) {}

  return [];
}

/**
 * Derin Canlı Görsel Sahne Analizi (Kıyafet, Yüz, Oda, Lamba, Eşyalar, Yazılar vb.)
 */
export async function runDeepVisionAnalysis(
  base64Image: string,
  userQuestion?: string
): Promise<string> {
  const cleanBase64 = base64Image
    .replace(/^data:image\/[a-z]+;base64,/, "")
    .trim();

  if (!cleanBase64 || cleanBase64.length < 50) return "";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const promptText = userQuestion
      ? `Kullanıcı canlı kamerada sana bakıyor veya kamerayı gösterip şunu soruyor: "${userQuestion}". Kamerada gördüğün kişiyi, kıyafetini, ne yaptığını, elindekileri, arka plandaki eşyaları/odayı ve ışığı doğrudan Türkçe, samimi ve net 2 cümleyle açıkla.`
      : "Kamerada gördüğün kişiyi, kıyafetini, duruşunu, elindeki veya etraftaki eşyaları, odayı ve renkleri doğrudan Türkçe 2 net cümleyle açıkla.";

    const res = await fetch("/chatrequest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "vision",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: promptText },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${cleanBase64}` } },
            ],
          },
        ],
        max_tokens: 400,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      const reply = String(data?.text || data?.choices?.[0]?.message?.content || "").trim();
      if (reply && reply.length > 0) return reply;
    }
  } catch (_) {}

  return "Kameradaki görüntüyü net çözümleyemedim.";
}

/**
 * Yüklenen fotoğraf için genel görsel analiz.
 * Roboflow nesne tespiti boş kaldığında yedek olarak kullanılır.
 */
export async function analyzeUploadedImage(base64Image: string): Promise<string> {
  const cleanBase64 = base64Image
    .replace(/^data:image\/[a-z]+;base64,/, "")
    .trim();

  if (!cleanBase64 || cleanBase64.length < 50) return "";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const res = await fetch("/chatrequest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "vision",
        messages: [{
          role: "user",
          content: [
            {
              type: "text",
              text: "Bu yüklenen fotoğrafı analiz et. Görseldeki ana nesneleri, kişileri, ortamı, yazıları ve dikkat çeken önemli ayrıntıları Türkçe, net ve kısa biçimde açıkla."
            },
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${cleanBase64}` } }
          ]
        }],
        max_tokens: 500,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      return String(data?.text || data?.choices?.[0]?.message?.content || "").trim();
    }
  } catch (_) {}

  return "";
}

/**
 * Sesli Asistan İçin Canlı Kamera Analiz Metni Oluşturucu (Roboflow + Deep Vision)
 */
export async function analyzeLiveFrame(
  base64Data: string,
  userQuestion?: string
): Promise<string> {
  const predictions = await runRoboflowInference(base64Data, 0.40);
  const visualDesc = predictions.length === 0 ? await runDeepVisionAnalysis(base64Data, userQuestion) : "";

  const uniqueClasses = Array.from(
    new Set(predictions.map((p) => COCO_TRANSLATIONS_TR[p.class] || p.class))
  );

  if (visualDesc && uniqueClasses.length > 0) {
    return `${visualDesc} (Roboflow Tespitleri: ${uniqueClasses.join(", ")})`;
  } else if (visualDesc) {
    return visualDesc;
  } else if (uniqueClasses.length > 0) {
    return `Kamerada tespit edilen nesneler (Roboflow): ${uniqueClasses.join(", ")}.`;
  }

  return "Kameradaki görüntüyü net çözümleyemedim.";
}
