// supabase/functions/_shared/memory.ts
//
// PROJE HAFIZASI — "hatırlayıp devam edebilsin" kısmı.
// Sahte hafıza yok: her şey DB'de, her tur snapshot alınır, geri yükleme
// gerçekten dosyaları sandbox'a yazar.
//
// 3 katman:
//  1. snapshot   : tüm dosya içerikleri + content hash (rollback + yeni sandbox'a restore)
//  2. facts      : kalıcı kararlar/kısıtlar (kullanıcı "mor kullanma" dediyse bir daha kullanılmaz)
//  3. digest     : modele verilecek kısa özet (token yakmadan bağlam)

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type ProjectFile = { path: string; content: string };

export type MemoryFact = {
  kind: "constraint" | "preference" | "decision" | "feature" | "bug";
  text: string;
};

async function hashFiles(files: ProjectFile[]): Promise<string> {
  const joined = files
    .slice()
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((f) => `${f.path}\u0000${f.content}`)
    .join("\u0001");
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(joined));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const SKIP = /^(node_modules|dist|build|\.git|\.next|coverage)\//;
const BINARY = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|mp4|zip)$/i;

export function filterSnapshotFiles(files: ProjectFile[]): ProjectFile[] {
  return files.filter((f) => !SKIP.test(f.path) && !BINARY.test(f.path) && f.content.length < 400_000);
}

// ------------------------------------------------------------------ snapshot

export async function saveSnapshot(opts: {
  db: SupabaseClient;
  projectId: string;
  turn: number;
  files: ProjectFile[];
  /** build gerçekten geçti mi — fake true yazma */
  buildOk: boolean;
  note: string;
}): Promise<{ snapshotId: string; hash: string; fileCount: number }> {
  const files = filterSnapshotFiles(opts.files);
  const hash = await hashFiles(files);

  const { data, error } = await opts.db
    .from("project_snapshots")
    .insert({
      project_id: opts.projectId,
      turn: opts.turn,
      content_hash: hash,
      build_ok: opts.buildOk,
      note: opts.note,
      file_count: files.length,
      files, // jsonb
    })
    .select("id")
    .single();

  if (error) throw new Error(`snapshot: ${error.message}`);
  return { snapshotId: data.id as string, hash, fileCount: files.length };
}

/** En son BAŞARILI build'i getirir. Bozuk state'e geri dönmeyi engeller. */
export async function loadLatestGoodSnapshot(
  db: SupabaseClient,
  projectId: string,
): Promise<{ id: string; turn: number; files: ProjectFile[] } | null> {
  const { data, error } = await db
    .from("project_snapshots")
    .select("id, turn, files")
    .eq("project_id", projectId)
    .eq("build_ok", true)
    .order("turn", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`snapshot load: ${error.message}`);
  if (!data) return null;
  return { id: data.id as string, turn: data.turn as number, files: data.files as ProjectFile[] };
}

/** Yeni/boş bir sandbox'a projeyi GERÇEKTEN geri yazar. */
export async function restoreSnapshot(opts: {
  files: ProjectFile[];
  writeFile: (path: string, content: string) => Promise<void>;
  onProgress?: (written: number, total: number) => void;
}): Promise<number> {
  let n = 0;
  for (const f of opts.files) {
    await opts.writeFile(f.path, f.content);
    n++;
    opts.onProgress?.(n, opts.files.length);
  }
  return n;
}

/** İki snapshot arası gerçek fark — modele "sen ne değiştirdin" diye göstermek için. */
export function diffSnapshots(
  before: ProjectFile[],
  after: ProjectFile[],
): { added: string[]; modified: string[]; deleted: string[] } {
  const b = new Map(before.map((f) => [f.path, f.content]));
  const a = new Map(after.map((f) => [f.path, f.content]));
  const added: string[] = [];
  const modified: string[] = [];
  const deleted: string[] = [];
  for (const [p, c] of a) {
    if (!b.has(p)) added.push(p);
    else if (b.get(p) !== c) modified.push(p);
  }
  for (const p of b.keys()) if (!a.has(p)) deleted.push(p);
  return { added, modified, deleted };
}

// ------------------------------------------------------------------ facts

export async function addFacts(
  db: SupabaseClient,
  projectId: string,
  facts: MemoryFact[],
): Promise<void> {
  if (facts.length === 0) return;
  const { error } = await db.from("project_memory").insert(
    facts.map((f) => ({ project_id: projectId, kind: f.kind, text: f.text })),
  );
  if (error) throw new Error(`memory insert: ${error.message}`);
}

export async function listFacts(db: SupabaseClient, projectId: string): Promise<MemoryFact[]> {
  const { data, error } = await db
    .from("project_memory")
    .select("kind, text")
    .eq("project_id", projectId)
    .is("removed_at", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`memory list: ${error.message}`);
  return (data ?? []) as MemoryFact[];
}

/**
 * Kullanıcı mesajından kalıcı kural çıkarır ("mor kullanma", "footer'ı kaldır").
 * Model karar verir, ama yazdığı her şey DB'ye kural olarak geçer ve bir daha ihlal edilmez.
 */
export async function extractFacts(opts: {
  userMessage: string;
  apiKey: string;
  baseUrl?: string;
  model?: string;
}): Promise<MemoryFact[]> {
  const base = opts.baseUrl ?? "https://api.openai.com/v1";
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
    body: JSON.stringify({
      model: opts.model ?? "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content:
            'Kullanıcı mesajından KALICI kuralları çıkar. Sadece gelecekte de geçerli olacak şeyler: reddedilen fikirler, renk/font tercihleri, iş kuralları, formüller. Tek seferlik istekleri ("bu butonu büyüt") ALMA. JSON döndür: {"facts":[{"kind":"constraint|preference|decision|feature|bug","text":"..."}]}. Hiçbiri yoksa boş dizi.',
        },
        { role: "user", content: opts.userMessage },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) return []; // hafıza çıkarımı akışı bloklamaz
  const json = await res.json();
  try {
    const parsed = JSON.parse(json.choices[0].message.content);
    return Array.isArray(parsed.facts) ? (parsed.facts as MemoryFact[]).slice(0, 10) : [];
  } catch {
    return [];
  }
}

// ------------------------------------------------------------------ digest

/**
 * Modele verilecek bağlam. Tüm projeyi değil, ÖZETİ + dosya ağacını verir.
 * Model detay isterse read_file tool'unu çağırır.
 */
export async function buildDigest(opts: {
  db: SupabaseClient;
  projectId: string;
  files: ProjectFile[];
  spec?: unknown;
}): Promise<string> {
  const facts = await listFacts(opts.db, opts.projectId);
  const tree = opts.files
    .filter((f) => !SKIP.test(f.path))
    .map((f) => `${f.path} (${f.content.length}b)`)
    .sort()
    .join("\n");

  const routes = opts.files
    .filter((f) => f.path.startsWith("src/routes/") || f.path.startsWith("src/pages/"))
    .map((f) => f.path)
    .sort();

  const parts = [
    "## MEVCUT PROJE",
    opts.spec ? `### Spec\n${JSON.stringify(opts.spec)}` : "",
    routes.length ? `### Sayfalar\n${routes.join("\n")}` : "",
    facts.length
      ? `### Kalıcı kurallar (İHLAL ETME)\n${facts.map((f) => `- [${f.kind}] ${f.text}`).join("\n")}`
      : "",
    `### Dosya ağacı\n${tree}`,
    "Dosya içeriğini görmek için read_file tool'unu kullan. Tahmin yürütme.",
  ];
  return parts.filter(Boolean).join("\n\n");
}

/** Konuşma turlarını kaydeder — "hatırlayıp devam etme" için gereken tarihçe. */
export async function appendTurn(opts: {
  db: SupabaseClient;
  projectId: string;
  role: "user" | "assistant";
  content: string;
  turn: number;
}): Promise<void> {
  const { error } = await opts.db.from("project_turns").insert({
    project_id: opts.projectId,
    turn: opts.turn,
    role: opts.role,
    content: opts.content.slice(0, 20_000),
  });
  if (error) throw new Error(`turn insert: ${error.message}`);
}

export async function nextTurnNumber(db: SupabaseClient, projectId: string): Promise<number> {
  const { data, error } = await db
    .from("project_turns")
    .select("turn")
    .eq("project_id", projectId)
    .order("turn", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`turn read: ${error.message}`);
  return ((data?.turn as number | undefined) ?? 0) + 1;
}
