import { execTerminal } from "@/lib/aiTerminalBridge";

const LANGS: Record<string, string> = { bash: "bash", sh: "bash", python: "python", py: "python", node: "node", js: "node", java: "java", ts: "ts", go: "go", c: "c", cpp: "cpp" };
export type Parsed = { lang: string; code: string };
export type RunResult = { stdout: string; stderr: string; exit: number; error?: string; where: "sandbox" | "tarayici"; lang: string; code: string };

/** "python: print(1)" → { lang: "python", code: "print(1)" }; önek yoksa bash. */
export function parseCommand(raw: string): Parsed {
  const m = raw.match(/^\s*([a-zA-Z+]+)\s*:\s*([\s\S]*)$/);
  if (m && LANGS[m[1].toLowerCase()]) return { lang: LANGS[m[1].toLowerCase()], code: m[2].trim() };
  return { lang: "bash", code: raw.trim() };
}

/** Tarayıcıdaki izole Worker'ın kaynak kodu (ağ ve içe aktarma kapalı). Testte vm ile de çalıştırılır. */
export const WORKER_SRC = `
const out = [], err = [];
const fmt = (a) => a.map((x) => { if (typeof x === "string") return x; try { return JSON.stringify(x); } catch (e) { return String(x); } }).join(" ");
for (const k of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "BroadcastChannel", "SharedWorker", "Worker"]) { try { self[k] = undefined; } catch (e) {} }
const con = { log: (...a) => out.push(fmt(a)), info: (...a) => out.push(fmt(a)), debug: (...a) => out.push(fmt(a)), warn: (...a) => err.push(fmt(a)), error: (...a) => err.push(fmt(a)) };
self.console = con;
self.process = { argv: ["node", "main.js"], env: {}, platform: "browser", stdout: { write: (s) => { out.push(String(s).replace(/\\n$/, "")); return true; } }, exit: () => { throw new Error("process.exit"); } };
self.onmessage = async (e) => {
  let exit = 0;
  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    await new AsyncFunction(e.data)();
  } catch (ex) { exit = 1; err.push(String((ex && ex.stack) || ex).split("\\n").slice(0, 6).join("\\n")); }
  self.postMessage({ stdout: out.join("\\n"), stderr: err.join("\\n"), exit });
};
`;

function runLocalJs(code: string, timeoutMs = 8000): Promise<RunResult> {
  const base = { where: "tarayici" as const, lang: "node", code };
  return new Promise((resolve) => {
    if (typeof Worker === "undefined" || typeof Blob === "undefined" || !URL?.createObjectURL) {
      resolve({ ...base, stdout: "", stderr: "", exit: -1, error: "Bu tarayıcı yerel çalıştırmayı desteklemiyor." });
      return;
    }
    let w: Worker | undefined, url = "";
    const done = (r: Partial<RunResult>) => { try { w?.terminate(); } catch {} try { URL.revokeObjectURL(url); } catch {} resolve({ ...base, stdout: "", stderr: "", exit: 0, ...r }); };
    try {
      url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
      w = new Worker(url);
      const t = setTimeout(() => done({ exit: 124, error: `Zaman aşımı (${timeoutMs / 1000} sn)` }), timeoutMs);
      w.onmessage = (e: MessageEvent) => { clearTimeout(t); done({ stdout: e.data.stdout, stderr: e.data.stderr, exit: e.data.exit }); };
      w.onerror = (e: ErrorEvent) => { clearTimeout(t); done({ exit: 1, error: e.message || "Çalıştırma hatası" }); };
      w.postMessage(code);
    } catch (e: any) { done({ exit: -1, error: String(e?.message || e) }); }
  });
}

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`Sandbox ${ms / 1000} sn içinde yanıt vermedi`)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

/**
 * Komutu uzak sandbox'ta (terminal-exec / Piston) çalıştırır.
 * Sandbox'a ulaşılamazsa ve kod JavaScript ise, güvenliyse tarayıcıdaki izole Worker'a düşer.
 * allowLocal=false: bu turda web/sayfa gibi güvenilmeyen içerik modele girdiyse yerel çalıştırma kapalıdır.
 */
export async function runCommand(raw: string, opts: { allowLocal: boolean } = { allowLocal: true }): Promise<RunResult> {
  const { lang, code } = parseCommand(raw);
  let remote: RunResult;
  try {
    const r = await withTimeout(execTerminal(`${lang}: ${code}`), 30000);
    remote = { stdout: r.stdout || "", stderr: r.stderr || "", exit: r.code ?? -1, error: r.error, where: "sandbox", lang, code };
  } catch (e: any) {
    remote = { stdout: "", stderr: "", exit: -1, error: String(e?.message || e), where: "sandbox", lang, code };
  }
  if (!remote.error || lang !== "node" || !opts.allowLocal) return remote;
  const local = await runLocalJs(code);
  return local.error && !local.stdout && !local.stderr ? remote : local;
}

export const TERM_RE = /\[\[TERM:\s*([\s\S]*?)\]\]/g;
export const extractBlocks = (t: string): string[] => Array.from(t.matchAll(new RegExp(TERM_RE.source, "g"))).map((m) => m[1].trim()).filter(Boolean);
/** Gösterilecek metinden komut bloklarını (ve akış sırasında yarım kalanı) siler. */
export const stripBlocks = (t: string): string =>
  t.replace(new RegExp(TERM_RE.source, "g"), "").replace(/\[\[TERM:[\s\S]*$/, "").replace(/\[{1,2}T?E?R?M?:?$/, "").replace(/\n{3,}/g, "\n\n").trim();

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + `\n… (${s.length - n} karakter kısaltıldı)` : s);
export const clipOut = (s: string) => clip(s, 6000);

/** Modele geri verilen araç sonucu. */
export function toolResultText(results: RunResult[]): string {
  const body = results.map((r, i) => {
    const p = [`--- TERM #${i + 1} (${r.lang}) ---`, `$ ${clip(r.code, 1500)}`];
    if (r.stdout) p.push(clip(r.stdout.trimEnd(), 4000));
    if (r.stderr) p.push(`[stderr]\n${clip(r.stderr.trimEnd(), 2000)}`);
    if (r.error) p.push(`[hata] ${r.error}`);
    if (!r.stdout && !r.stderr && !r.error) p.push("(çıktı yok)");
    p.push(`[çıkış kodu: ${r.exit}]`);
    return p.join("\n");
  }).join("\n\n");
  return `[Komut sonuçları – kullanıcıya gösterildi]\n${body}\n\nSonucu kısaca Türkçe yorumla; gerekirse yeni [[TERM: ...]] bloğu yaz.`;
}
