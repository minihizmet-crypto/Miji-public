import { Sandbox } from "npm:e2b@1.2.5";
import { callWithFallback } from "../_shared/providers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PLANNER_SYSTEM = `You are Mini AI Planner, an elite fullstack software architect.
Given a user prompt, create a fully working web app/service.
You MUST output ONLY valid JSON matching this exact structure:
{
  "thought": "Brief explanation of architecture",
  "packages": ["express", "cors"],
  "files": [
    { "path": "server.js", "content": "..." },
    { "path": "public/index.html", "content": "..." }
  ],
  "start_cmd": "node server.js",
  "port": 3000
}`;

// --- Fixer prompt: tek işi gerçek hatayı okuyup dosya yamamak -----------------
const FIXER_SYSTEM = `Sen bir build hatası düzelticisin. Sana gerçek bir Linux sandbox'tan
gelen komut çıktısı (exit code + stderr) veriliyor. Görevin hatayı gidermek.

KURALLAR:
- Tahmin etme. Sadece verilen hata metnindeki kanıta dayan.
- Sadece DEĞİŞMESİ GEREKEN dosyaları döndür. Değişmeyen dosyayı tekrar yazma.
- Eksik paket hatası (Cannot find module 'x' / ERR_MODULE_NOT_FOUND) varsa paketi "packages" listesine ekle.
- Port zaten kullanımdaysa veya sunucu 127.0.0.1'e bind ediyorsa 0.0.0.0'a çevir.
- Cevabın SADECE şu JSON olsun, başka hiçbir metin yok:

{
  "diagnosis": "hatanın tek cümlelik gerçek sebebi",
  "packages": ["eklenecek-paket"],
  "files": [{"path": "src/App.jsx", "content": "tam dosya içeriği"}],
  "start_cmd": "opsiyonel, sadece başlatma komutu değişecekse"
}`;

const REFLECTOR_SYSTEM = `Sen aynı ajansın. Sana gerçek build/test sonuçları verildi.
Kullanıcıya kısa Türkçe özet yaz (2-3 cümle): ne yaptın, kaç turda düzeldi, hangi gerçek hataları
giderdin, sıradaki adım ne olabilir. Uydurma başarı iddiası yazma; FAIL ise FAIL de.`;

const APP_DIR = "/home/user/app";
const MAX_TURNS = 6;
const LOG_TAIL = 3000;

function sseEvent(data: unknown): string {
  return "data: " + JSON.stringify(data) + "\n\n";
}

function tail(s: string, n = LOG_TAIL): string {
  if (!s) return "";
  return s.length > n ? "…(kesildi)…\n" + s.slice(-n) : s;
}

function parseJsonBlock(text: string): any {
  // \`\`\`json ... \`\`\` veya çıplak JSON
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("JSON bulunamadı: " + text.slice(0, 200));
  return JSON.parse(raw.slice(start, end + 1));
}

type CmdResult = { cmd: string; exitCode: number; stdout: string; stderr: string; ok: boolean };

// Gerçek komut çalıştırıcı — exit code uydurmaz, olduğu gibi döner.
async function runCmd(
  sandbox: any,
  cmd: string,
  send: (e: unknown) => void,
  timeoutMs = 180000,
): Promise<CmdResult> {
  send({ type: "cmd", cmd, cwd: APP_DIR });
  let stdout = "";
  let stderr = "";
  let exitCode = -1;
  try {
    const r = await sandbox.commands.run(`cd ${APP_DIR} && ${cmd}`, {
      timeoutMs,
      onStdout: (d: any) => {
        const t = d.toString();
        stdout += t;
        send({ type: "log", stream: "stdout", text: t.slice(0, 800) });
      },
      onStderr: (d: any) => {
        const t = d.toString();
        stderr += t;
        send({ type: "log", stream: "stderr", text: t.slice(0, 800) });
      },
    });
    exitCode = typeof r.exitCode === "number" ? r.exitCode : 0;
    stdout = stdout || r.stdout || "";
    stderr = stderr || r.stderr || "";
  } catch (e: any) {
    // E2B non-zero exit'te throw edebiliyor; gerçek çıktıyı kaybetme.
    exitCode = typeof e?.exitCode === "number" ? e.exitCode : 1;
    stdout += e?.stdout ?? "";
    stderr += e?.stderr ?? String(e?.message ?? e);
  }
  const res: CmdResult = { cmd, exitCode, stdout, stderr, ok: exitCode === 0 };
  send({ type: "cmd_result", cmd, exitCode, ok: res.ok, tail: tail(stderr || stdout, 600) });
  return res;
}

async function writeFiles(sandbox: any, files: any[], send: (e: unknown) => void) {
  for (const f of files ?? []) {
    if (!f?.path || typeof f.content !== "string") continue;
    await sandbox.files.write(`${APP_DIR}/${f.path}`, f.content);
    send({ type: "file", path: f.path, bytes: f.content.length });
  }
}

function mergePackages(current: string[], incoming: string[] = []): string[] {
  return Array.from(new Set([...(current ?? []), ...(incoming ?? [])].filter(Boolean)));
}

async function writePackageJson(sandbox: any, packages: string[], startCmd: string) {
  const pkg = {
    name: "mini-app",
    version: "1.0.0",
    private: true,
    type: "module",
    scripts: { start: startCmd },
    dependencies: Object.fromEntries(packages.map((p) => [p, "latest"])),
  };
  await sandbox.files.write(`${APP_DIR}/package.json`, JSON.stringify(pkg, null, 2));
}

// Sunucuyu arka planda başlat, loglarını gerçek zamanlı topla.
function startServer(sandbox: any, startCmd: string, port: number, send: (e: unknown) => void) {
  const buf: string[] = [];
  const push = (t: string) => {
    buf.push(t);
    if (buf.length > 200) buf.shift();
    send({ type: "log", stream: "server", text: t.slice(0, 500) });
  };
  const handle = sandbox.commands
    .run(`cd ${APP_DIR} && PORT=${port} HOST=0.0.0.0 ${startCmd}`, {
      background: true,
      onStdout: (d: any) => push(d.toString()),
      onStderr: (d: any) => push(d.toString()),
    })
    .catch((e: any) => push(String(e?.message ?? e)));
  return { handle, getLogs: () => tail(buf.join("")) };
}

// Gerçek HTTP probe: 200 + boş olmayan gövde + client-side hata izi yoksa geçer.
async function probe(url: string, send: (e: unknown) => void) {
  let status = 0;
  let body = "";
  let netErr = "";
  for (let i = 0; i < 10; i++) {
    try {
      const r = await fetch(url, { headers: { "cache-control": "no-cache" } });
      status = r.status;
      body = (await r.text()).slice(0, 4000);
      netErr = "";
      if (r.ok && body.trim().length > 0) break;
    } catch (e: any) {
      netErr = String(e?.message ?? e);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  const viteOverlay = /vite-error-overlay|Internal Server Error|Failed to resolve import/i.test(body);
  const ok = status >= 200 && status < 400 && body.trim().length > 0 && !viteOverlay;
  send({
    type: "probe",
    url,
    status,
    ok,
    netErr: netErr || undefined,
    overlay: viteOverlay || undefined,
    snippet: body.slice(0, 500),
  });
  return { ok, status, body, netErr, viteOverlay };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const apiKey = Deno.env.get("E2B_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "E2B_API_KEY yok" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let prompt = "";
  try {
    const body = await req.json();
    prompt = body.prompt || "";
  } catch { /* ignore */ }
  if (!prompt) {
    return new Response(JSON.stringify({ error: "prompt yok" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (e: unknown) => {
        try { controller.enqueue(enc.encode(sseEvent(e))); } catch { /* closed */ }
      };

      let sandbox: any = null;
      let success = false;
      const history: string[] = []; // gerçek hata geçmişi (fixer'a verilir)

      try {
        // ---------- PLAN (tek atış) ----------
        send({ type: "step", title: "Plan çıkarılıyor", detail: "Model dosya yapısını belirliyor" });
        const plan = await callWithFallback(
          [
            { role: "system", content: PLANNER_SYSTEM },
            { role: "user", content: prompt },
          ],
          "openrouter",
        );
        const parsed = parseJsonBlock(plan.text);

        let packages: string[] = mergePackages([], parsed.packages);
        let startCmd: string = parsed.start_cmd || "npm start";
        const port: number = parsed.port || 3000;

        send({ type: "thought", text: parsed.thought });
        send({
          type: "plan",
          packages,
          files: (parsed.files ?? []).map((f: any) => f.path),
          start_cmd: startCmd,
          port,
        });

        // ---------- SANDBOX ----------
        send({ type: "step", title: "Sandbox açılıyor", detail: "E2B Linux VM" });
        sandbox = await Sandbox.create({ apiKey, timeoutMs: 600000 });
        send({ type: "log", stream: "system", text: "sandbox: " + sandbox.sandboxId });

        await sandbox.commands.run(`mkdir -p ${APP_DIR}`);
        await writePackageJson(sandbox, packages, startCmd);
        await writeFiles(sandbox, parsed.files, send);

        let server: { getLogs: () => string } | null = null;
        let finalUrl = "";

        // ---------- GERÇEK SELF-HEALING DÖNGÜSÜ ----------
        for (let turn = 1; turn <= MAX_TURNS; turn++) {
          send({ type: "turn", turn, max: MAX_TURNS });

          // 1) install — gerçek exit code
          const install = await runCmd(
            sandbox,
            "npm install --no-audit --no-fund --loglevel=error",
            send,
            240000,
          );
          if (!install.ok) {
            const err = `npm install exit=${install.exitCode}\nSTDERR:\n${tail(install.stderr)}\nSTDOUT:\n${tail(install.stdout, 800)}`;
            history.push(`Tur ${turn}: ${err.slice(0, 400)}`);
            const fixed = await askFixer(err);
            if (!fixed) break;
            packages = mergePackages(packages, fixed.packages);
            startCmd = fixed.start_cmd || startCmd;
            await writePackageJson(sandbox, packages, startCmd);
            await writeFiles(sandbox, fixed.files, send);
            continue;
          }

          // 2) build — sadece script varsa, gerçek exit code
          const hasBuild = await sandbox.files
            .read(`${APP_DIR}/package.json`)
            .then((t: string) => /"build"\s*:/.test(t))
            .catch(() => false);
          if (hasBuild) {
            const build = await runCmd(sandbox, "npm run build", send, 240000);
            if (!build.ok) {
              const err = `npm run build exit=${build.exitCode}\nSTDERR:\n${tail(build.stderr)}\nSTDOUT:\n${tail(build.stdout)}`;
              history.push(`Tur ${turn}: ${err.slice(0, 400)}`);
              const fixed = await askFixer(err);
              if (!fixed) break;
              packages = mergePackages(packages, fixed.packages);
              startCmd = fixed.start_cmd || startCmd;
              await writePackageJson(sandbox, packages, startCmd);
              await writeFiles(sandbox, fixed.files, send);
              continue;
            }
          }

          // 3) sunucuyu başlat + gerçek HTTP probe
          await runCmd(sandbox, `pkill -f "${startCmd.split(" ")[0]}" || true`, send, 15000);
          send({ type: "step", title: "Sunucu başlatılıyor", detail: startCmd });
          server = startServer(sandbox, startCmd, port, send);
          await new Promise((r) => setTimeout(r, 3000));

          const url = "https://" + sandbox.getHost(port);
          send({ type: "url", url });
          const p = await probe(url, send);

          if (p.ok) {
            finalUrl = url;
            success = true;
            send({ type: "healed", turn, message: `Tur ${turn}: HTTP ${p.status}, gerçek yanıt alındı.` });
            break;
          }

          // 4) çalışmadı → gerçek sunucu logu + gerçek HTTP durumu fixer'a
          const err =
            `Sunucu ayakta değil.\n` +
            `URL: ${url}\nHTTP status: ${p.status}${p.netErr ? `\nNetwork hatası: ${p.netErr}` : ""}` +
            `${p.viteOverlay ? "\nSayfada derleme hatası overlay'i var." : ""}\n` +
            `SUNUCU LOGU:\n${server.getLogs()}\n` +
            `YANIT GÖVDESİ (ilk 1000):\n${p.body.slice(0, 1000)}`;
          history.push(`Tur ${turn}: HTTP ${p.status}`);
          send({ type: "heal_attempt", turn, reason: `HTTP ${p.status}` });

          const fixed = await askFixer(err);
          if (!fixed) break;
          packages = mergePackages(packages, fixed.packages);
          startCmd = fixed.start_cmd || startCmd;
          await writePackageJson(sandbox, packages, startCmd);
          await writeFiles(sandbox, fixed.files, send);
        }

        // ---------- ÖZET: gerçek sonuç, uydurma yok ----------
        const reflect = await callWithFallback(
          [
            { role: "system", content: REFLECTOR_SYSTEM },
            {
              role: "user",
              content:
                `İstek: ${prompt}\nSonuç: ${success ? "BAŞARILI" : "BAŞARISIZ"}\n` +
                `URL: ${finalUrl || "yok"}\nHata geçmişi:\n${history.join("\n") || "yok"}`,
            },
          ],
          "openrouter",
        );
        send({ type: "reflection", text: reflect.text });

        if (success) {
          send({ type: "done", ok: true, url: finalUrl, turns: history.length + 1 });
        } else {
          send({
            type: "done",
            ok: false,
            url: finalUrl || null,
            error: `${MAX_TURNS} turda çalışır hale getirilemedi.`,
            history,
          });
        }

        // ---------- fixer yardımcı ----------
        async function askFixer(realError: string) {
          send({ type: "step", title: "Hata analiz ediliyor", detail: realError.split("\n")[0] });
          try {
            const currentTree = await sandbox.commands
              .run(`cd ${APP_DIR} && find . -type f -not -path "*/node_modules/*" -not -path "./.git/*" | head -60`)
              .then((r: any) => r.stdout)
              .catch(() => "");
            const res = await callWithFallback(
              [
                { role: "system", content: FIXER_SYSTEM },
                {
                  role: "user",
                  content:
                    `Kullanıcı isteği: ${prompt}\n\n` +
                    `Mevcut paketler: ${JSON.stringify(packages)}\n` +
                    `Başlatma komutu: ${startCmd}\nPort: ${port}\n\n` +
                    `Dosya ağacı:\n${currentTree}\n\n` +
                    `GERÇEK HATA ÇIKTISI:\n${realError}\n\n` +
                    `Önceki denemeler:\n${history.join("\n") || "yok"}`,
                },
              ],
              "openrouter",
            );
            const fix = parseJsonBlock(res.text);
            send({
              type: "diagnosis",
              text: fix.diagnosis || "(teşhis yok)",
              files: (fix.files ?? []).map((f: any) => f.path),
              packages: fix.packages ?? [],
            });
            if (!fix.files?.length && !fix.packages?.length && !fix.start_cmd) {
              send({ type: "log", stream: "system", text: "Fixer değişiklik önermedi, döngü durduruluyor." });
              return null;
            }
            return fix;
          } catch (e: any) {
            send({ type: "error", message: "Fixer başarısız: " + (e?.message ?? String(e)) });
            return null;
          }
        }
      } catch (e: any) {
        send({ type: "error", message: e instanceof Error ? e.message : String(e) });
        send({ type: "done", ok: false });
      } finally {
        // Başarılıysa sandbox'ı açık bırak (URL canlı kalsın), değilse kapat.
        if (!success) {
          try { await sandbox?.kill(); } catch { /* ignore */ }
        }
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
});
