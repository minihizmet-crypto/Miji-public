// supabase/functions/_shared/intake.ts
//
// GERÇEK niyet çözümleme + eksik bilgi sorma katmanı.
// Model, structured output (strict JSON schema) ile cevap verir.
// Hiçbir yerde regex tahmini yok, hiçbir yerde "sanırım kullanıcı X istedi" yok.
//
// Akış:
//   runIntake() -> { status: "need_input", questions[] }  => UI soruları gösterir, cevap toplar
//   runIntake(answers) -> { status: "ready", spec }        => spec planner'a gider
//
// spec deterministiktir: aynı spec = aynı proje iskeleti.

export type IntakeQuestion = {
  id: string;
  question: string;
  /** "choice" ise options doludur; "text" ise boş dizi. */
  kind: "choice" | "text";
  options: string[];
  /** Model kendi tahminini yazar; kullanıcı cevap vermezse bu kullanılır. */
  assumed_answer: string;
};

export type ProjectSpec = {
  project_name: string;
  one_liner: string;
  audience: string;
  language: string; // "tr" | "en" | ...
  /** Her sayfa gerçek bir route dosyasına dönüşür. */
  pages: Array<{
    path: string; // "/", "/pricing", "/blog/$slug"
    title: string;
    purpose: string;
    sections: string[];
  }>;
  features: string[];
  needs_auth: boolean;
  needs_database: boolean;
  data_models: Array<{ name: string; fields: Array<{ name: string; type: string }> }>;
  /** Üretilecek görseller. images.ts bunları gerçekten üretir. */
  images: Array<{ slot: string; prompt: string; aspect: "16:9" | "1:1" | "4:3" | "3:4" }>;
  external_apis: Array<{ name: string; env_key: string; why: string }>;
  design: {
    vibe: string;
    primary_hex: string;
    background_hex: string;
    font_heading: string;
    font_body: string;
    dark_mode: boolean;
  };
};

export type IntakeResult =
  | { status: "need_input"; questions: IntakeQuestion[]; draft_spec: ProjectSpec }
  | { status: "ready"; spec: ProjectSpec };

const INTAKE_SYSTEM = `Sen bir yazılım analistisin. Kullanıcının serbest metnini uygulanabilir bir proje spesifikasyonuna çevirirsin.

Kurallar:
- Asla kod yazma. Sadece spec üret.
- Kullanıcı ne demek istediğini net söylemediyse SOR, ama en fazla 4 soru sor ve her soru için kendi en makul varsayımını da yaz.
- Zaten anlaşılan hiçbir şeyi sorma (örn. kullanıcı "kahve dükkanı sitesi" dediyse sektörü sorma).
- Teknik iç detay sorma (tablo adı, dosya yolu, framework). Bunlara sen karar ver.
- Sayfa listesi gerçek olsun: her sayfanın ayrı bir amacı olmalı. Tek sayfa + hash anchor yapma.
- images[] kısmına sitede GERÇEKTEN kullanılacak görselleri yaz (hero, ürün kartı, ekip fotoğrafı...). Süs için 20 tane isteme, 2-5 tane iste.
- design.primary_hex jenerik olmasın: mor/indigo gradient ve Inter fontu YASAK, sektöre uygun karakterli bir palet seç.
- external_apis sadece gerçekten gerekliyse doldurulur (harita, hava durumu, ödeme...). env_key BÜYÜK_SNAKE olsun.`;

const SPEC_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["status", "questions", "spec"],
  properties: {
    status: { type: "string", enum: ["need_input", "ready"] },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "question", "kind", "options", "assumed_answer"],
        properties: {
          id: { type: "string" },
          question: { type: "string" },
          kind: { type: "string", enum: ["choice", "text"] },
          options: { type: "array", items: { type: "string" } },
          assumed_answer: { type: "string" },
        },
      },
    },
    spec: {
      type: "object",
      additionalProperties: false,
      required: [
        "project_name", "one_liner", "audience", "language", "pages", "features",
        "needs_auth", "needs_database", "data_models", "images", "external_apis", "design",
      ],
      properties: {
        project_name: { type: "string" },
        one_liner: { type: "string" },
        audience: { type: "string" },
        language: { type: "string" },
        pages: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["path", "title", "purpose", "sections"],
            properties: {
              path: { type: "string" },
              title: { type: "string" },
              purpose: { type: "string" },
              sections: { type: "array", items: { type: "string" } },
            },
          },
        },
        features: { type: "array", items: { type: "string" } },
        needs_auth: { type: "boolean" },
        needs_database: { type: "boolean" },
        data_models: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "fields"],
            properties: {
              name: { type: "string" },
              fields: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["name", "type"],
                  properties: { name: { type: "string" }, type: { type: "string" } },
                },
              },
            },
          },
        },
        images: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["slot", "prompt", "aspect"],
            properties: {
              slot: { type: "string" },
              prompt: { type: "string" },
              aspect: { type: "string", enum: ["16:9", "1:1", "4:3", "3:4"] },
            },
          },
        },
        external_apis: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "env_key", "why"],
            properties: {
              name: { type: "string" },
              env_key: { type: "string" },
              why: { type: "string" },
            },
          },
        },
        design: {
          type: "object",
          additionalProperties: false,
          required: ["vibe", "primary_hex", "background_hex", "font_heading", "font_body", "dark_mode"],
          properties: {
            vibe: { type: "string" },
            primary_hex: { type: "string" },
            background_hex: { type: "string" },
            font_heading: { type: "string" },
            font_body: { type: "string" },
            dark_mode: { type: "boolean" },
          },
        },
      },
    },
  },
} as const;

export type IntakeInput = {
  userPrompt: string;
  /** Önceki turdan gelen cevaplar: { question_id: "cevap" } */
  answers?: Record<string, string>;
  /** Devam eden proje varsa memory.ts'ten gelen özet. */
  memoryDigest?: string;
  apiKey: string;
  model?: string;
  baseUrl?: string;
};

export async function runIntake(input: IntakeInput): Promise<IntakeResult> {
  const base = input.baseUrl ?? "https://api.openai.com/v1";
  const model = input.model ?? "gpt-4.1";

  const parts: string[] = [`KULLANICI İSTEĞİ:\n${input.userPrompt}`];
  if (input.memoryDigest) {
    parts.push(
      `MEVCUT PROJE HAFIZASI (bu bir devam isteği — sıfırdan proje uydurma, mevcut spec'i güncelle):\n${input.memoryDigest}`,
    );
  }
  if (input.answers && Object.keys(input.answers).length > 0) {
    parts.push(
      `KULLANICININ SORULARA CEVAPLARI:\n${Object.entries(input.answers)
        .map(([k, v]) => `- ${k}: ${v}`)
        .join("\n")}\nBu cevaplar yeterli. status="ready" döndür, questions boş dizi olsun.`,
    );
  }

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: INTAKE_SYSTEM },
        { role: "user", content: parts.join("\n\n---\n\n") },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "intake", strict: true, schema: SPEC_SCHEMA },
      },
    }),
  });

  if (!res.ok) {
    // Gerçek hata, gerçek metin. Yutulmuyor.
    throw new Error(`intake ${res.status}: ${(await res.text()).slice(0, 2000)}`);
  }

  const json = await res.json();
  const raw = json?.choices?.[0]?.message?.content;
  if (typeof raw !== "string") throw new Error("intake: model boş içerik döndürdü");

  const parsed = JSON.parse(raw) as {
    status: "need_input" | "ready";
    questions: IntakeQuestion[];
    spec: ProjectSpec;
  };

  if (parsed.status === "need_input" && parsed.questions.length > 0) {
    return { status: "need_input", questions: parsed.questions.slice(0, 4), draft_spec: parsed.spec };
  }
  return { status: "ready", spec: parsed.spec };
}

/** Kullanıcı soruları cevaplamadan "devam" derse: modelin kendi varsayımlarını uygula. */
export function applyAssumedAnswers(questions: IntakeQuestion[]): Record<string, string> {
  return Object.fromEntries(questions.map((q) => [q.id, q.assumed_answer]));
}
