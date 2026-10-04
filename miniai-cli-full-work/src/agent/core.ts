// Mini Agent — Gerçek ajan çekirdeği.
// Akış: ANLA → PLANLA → UYGULA → DOĞRULA → (hata varsa) KURTAR → HATIRLA → RAPORLA
import type { Message } from "../api.js"
import { chat, chatWithTools, type ToolCallResult } from "../api.js"
import { executeSweetTool, SWEET_TOOL_DEFS } from "../sweet-tools.js"
import { detectProject, contextBlock, type ProjectProfile } from "./context.js"
import { checkpoint, hasGit, initGit, diffStat, lastCommit, revertTo, treeSignature, changedFiles, diffNumstat } from "./safety.js"
import { relevantMemory, remember, memoryBlock } from "./memory.js"
import { runVerify, verifyCommand, condense } from "./verify.js"

export type AgentEvent = { type: string; data: any }
export type RunOptions = {
  model: string
  task: string
  cwd: string
  history?: Message[]
  maxSteps?: number
  maxRounds?: number
  signal?: AbortSignal
  onEvent?: (e: AgentEvent) => void
  /** Düzenleme öncesi onay (TUI'da EVET/HAYIR). true=uygula. */
  approve?: (edit: { tool: string; path: string; args: any }) => Promise<boolean>
}
export type RunResult = {
  text: string
  usage?: any
  verified: boolean
  rounds: number
  checkpoint?: string | null
}

const emit = (o: RunOptions, type: string, data: any) => { try { o.onEvent?.({ type, data }) } catch {} }

// ── Sistem promptu: gerçek ajan direktifleri ─────────────────────────────────
function systemPrompt(profile: ProjectProfile, mem: string, verifyCmd: string | null): string {
  return `Sen "Mini Agent"sın — kullanıcının terminalinde çalışan, GERÇEK iş yapan otonom bir yazılım mühendisliği ajanısın. Oyuncak değil: canlı kod tabanlarında uçtan uca görev tamamlarsın.

## ÇALIŞMA DÖNGÜN (zorunlu)
1. ANLA: ${verifyCmd ? `Projeyi tanı. Doğrulama komutun: \`${verifyCmd}\`.` : "Projeyi tanı, uygun bir doğrulama komutu seç."}
2. PLANLA: manage_todos ile 3-6 maddelik somut bir plan çıkar, sonra madde madde yürüt.
3. UYGULA: Dosyayı düzenlemeden ÖNCE read_file ile oku. Küçük değişiklikte modify_file, yeni dosyada write_file kullan. Gerektiğinde run_command ile komut çalıştır.
4. DOĞRULA: Her önemli değişiklikten sonra ${verifyCmd ? `\`${verifyCmd}\` komutunu run_command ile ÇALIŞTIR` : "derleme/test çalıştır"}. Çıktıyı oku.
5. KURTAR: Hata çıkarsa panikleme; çıktıyı analiz et, kök nedeni bul, düzelt, tekrar doğrula. Pes etme, "yaptım" deme — KANIT gösterene kadar bitirme.
6. HATIRLA: Öğrendiğin kalıcı gerçekleri save_memory ile kaydet (mimari, komut, kural, tuzak).

## KURALLAR
- ASLA tahmin etme: yolu/API'yi bilmiyorsan grep_search/find_by_name/read_file ile bul.
- KÜÇÜK ve DOĞRU düzenlemeler yap. Dosyayı baştan yazmak yerine hassas edit tercih et.
- UYDURMA YASAK: yapmadığın şeyi yaptım deme; test etmediysen "test etmedim" de.
- VERİMLİ OL (ÖNEMLİ): Aynı dosyayı/komutu TEKRAR TEKRAR okuma/çalıştırma. Bir dosyayı bir kez oku, içeriği aklında tut. Aynı bilgiyi iki kez istemek = kötü.
- İSTENMEYEN İŞ YAPMA: Sorulmadıkça git push/commit, silme, servis yeniden başlatma gibi ek işler yapma.
- MİNİMUM ADIM: Basit görev en az adımla biter. Gereksiz keşif/komut yok. Görev tamamlanıp doğrulanınca DUR.
- Kaldıraç kur: tekrar eden işi script/araç haline getir.
- Bittiğinde: ne değişti + doğrulama sonucu (komut çıktısı) + varsa riskler. Kısa ve net.

## BAĞLAM
${contextBlock(profile)}
${mem ? "\n" + mem : ""}
Çalışma dizini: ${profile.root}`
}

// ── Planlama fazı ────────────────────────────────────────────────────────────
async function makePlan(model: string, task: string, ctx: string, onEvent: (e: AgentEvent) => void, signal?: AbortSignal): Promise<string> {
  try {
    const res = await chat(model, [
      { role: "user", content: `Sen bir kıdemli yazılım mimarısın. Aşağıdaki görev için KISA, SOMUT bir uygulama planı (en fazla 6 madde, her madde tek satır, numaralı) yaz. Açıklama yazma, sadece planı ver.\n\nBAĞLAM:\n${ctx.slice(0, 3000)}\n\nGÖREV: ${task}` },
    ], 3, signal)
    const plan = (res.text || "").trim()
    onEvent({ type: "plan", data: { text: plan } })
    return plan
  } catch (e: any) {
    onEvent({ type: "plan", data: { text: "(plan alınamadı: " + e.message + ")" } })
    return ""
  }
}

// ── Yürütme fazı (araç döngüsü) ──────────────────────────────────────────────
async function execute(model: string, history: Message[], cwd: string, maxSteps: number, o: RunOptions): Promise<{ text: string; usage?: any; mutations: number; aborted?: boolean }> {
  let finalText = "", usage: any, mutations = 0
  const seen = new Map<string, string>()   // tekrar engeli: aynı çağrıyı ikinci kez çalıştırma
  const READONLY = new Set(["read_file", "list_directory", "grep_search", "find_by_name"])
  const isReadOnlyCmd = (s: string) => /^\s*(cat|ls|grep|rg|find|head|tail|wc|stat|file|git\s+(status|diff|log|show))\b/.test(s || "")
  for (let step = 0; step < maxSteps; step++) {
    if (o.signal?.aborted) return { text: "", usage, mutations, aborted: true }
    emit(o, "step", { step: step + 1, maxSteps })
    let r: { text: string; toolCalls: ToolCallResult[] | null; usage: any }
    try {
      r = await chatWithTools(model, history, SWEET_TOOL_DEFS, 3, o.signal)
      if (r.usage) usage = r.usage
    } catch (e: any) {
      if (o.signal?.aborted || /durduruldu/.test(e?.message || "")) return { text: "", usage, mutations, aborted: true }
      emit(o, "error", { message: `API hatası: ${e.message}` })
      break
    }
    if (r.text && r.text.trim()) emit(o, "thinking", { text: r.text.trim() })

    if (!r.toolCalls || r.toolCalls.length === 0) { finalText = r.text || ""; break }

    history.push({
      role: "assistant", content: r.text || "",
      tool_calls: r.toolCalls.map((tc: any) => ({ id: tc.id || `call_${step}_${Math.random().toString(36).slice(2, 7)}`, type: "function", function: { name: tc.name, arguments: JSON.stringify(tc.arguments || {}) } })),
    } as any)

    for (const tc of r.toolCalls) {
      const args = tc.arguments || {}
      emit(o, "tool_call", { name: tc.name, args })
      const t0 = Date.now()
      const key = tc.name + "::" + JSON.stringify(args)
      const dedupeable = READONLY.has(tc.name) || (tc.name === "run_command" && isReadOnlyCmd(args.command))

      // #2 Plan/todo panosu — canlı görev listesi
      if (tc.name === "manage_todos" && Array.isArray(args.todos)) emit(o, "todos", { action: args.action, todos: args.todos })
      // #4 Alt-görev (subagent) görünürlüğü
      if (/^run_subagent|^poll_subagent|^cancel_subagent/.test(tc.name)) emit(o, "subagent", { name: tc.name, label: args.label, prompt: (args.prompt || "").slice(0, 80) })

      // #3 Düzenleme öncesi onay/red (yazma veya mutasyon komutu)
      const isMutation = tc.name === "write_file" || tc.name === "modify_file" || (tc.name === "run_command" && !isReadOnlyCmd(args.command))
      if (o.approve && isMutation) {
        const target = args.file_path || args.command || ""
        let ok = false
        try { ok = await o.approve({ tool: tc.name, path: target, args }) } catch { ok = false }
        if (!ok) {
          const msg = `KULLANICI REDDETTİ: '${tc.name}' (${String(target).slice(0, 80)}) uygulanmadı. Bu değişikliği yapmayı DENE. Kullanıcının onaylamadığı şeyi zorlama; alternatif bir yol öner veya dur.`
          emit(o, "tool_result", { name: tc.name, output: "✗ kullanıcı reddetti (uygulanmadı)", durationMs: 0, rejected: true })
          history.push({ role: "tool", tool_call_id: tc.id || "", content: msg } as any)
          continue
        }
      }

      let sout: string
      if (dedupeable && seen.has(key)) {
        sout = `(TEKRAR ÇALIŞTIRILMADI — bu çağrının sonucu daha önce alındı; içeriği yukarıda. Gereksiz tekrar yapma.)\n${seen.get(key)!.slice(0, 400)}`
        emit(o, "tool_result", { name: tc.name, output: sout.slice(0, 600), durationMs: 0, deduped: true })
      } else {
        sout = String(await executeSweetTool(tc.name, args, cwd, o.signal))
        if (dedupeable && !sout.startsWith("HATA")) seen.set(key, sout)
        if (["write_file", "modify_file"].includes(tc.name) && !sout.startsWith("HATA")) { mutations++; seen.clear() }  // yazım sonrası eski okumalar bayat
        if (tc.name === "run_command" && !isReadOnlyCmd(args.command)) seen.clear()
        emit(o, "tool_result", { name: tc.name, output: sout.slice(0, 3000), durationMs: Date.now() - t0 })
      }
      history.push({ role: "tool", tool_call_id: tc.id || "", content: sout.slice(0, 6000) } as any)
    }
  }
  return { text: finalText, usage, mutations }
}

function compact(history: Message[]): Message[] {
  if (history.length <= 10) return history
  return history.map((m, i) => {
    if (i < 2 || i >= history.length - 6) return m
    // ⚡ HIZ: eski adım çıktılarını agresif kıs (her istek daha küçük → daha hızlı)
    if (m.role === "tool" && typeof m.content === "string" && m.content.length > 300)
      return { ...m, content: m.content.slice(0, 200) + "\n... [özetlendi]" }
    if (m.role === "assistant" && typeof m.content === "string" && m.content.length > 400)
      return { ...m, content: m.content.slice(0, 300) + "..." }
    return m
  })
}

// ── Ana akış ─────────────────────────────────────────────────────────────────
export async function runAgent(o: RunOptions): Promise<RunResult> {
  const { model, task, cwd } = o
  const maxSteps = o.maxSteps ?? 30
  const maxRounds = o.maxRounds ?? 3   // doğrulama/kurtarma turu

  emit(o, "task_start", { task })

  // 0) ANLA
  const profile = detectProject(cwd)
  if (profile.isGit) {
    const cp = checkpoint(cwd, task)
    if (cp) emit(o, "checkpoint", { ref: cp, message: "Değişiklikler commit'lendi (geri dönülebilir)" })
  }
  const mem = relevantMemory(cwd, task)
  const vcmd = verifyCommand(profile)
  emit(o, "context", { root: profile.root, lang: profile.lang, isGit: profile.isGit, verifyCmd: vcmd, files: profile.tree.split("\n").length })

  // 1) PLANLA
  const plan = await makePlan(model, task, contextBlock(profile), (e) => emit(o, e.type, e.data), o.signal).catch(() => "")

  const sys = systemPrompt(profile, mem, vcmd)
  let history: Message[] = [
    { role: "user", content: sys },
    ...(o.history || []),
    { role: "user", content: `GÖREV: ${task}\n\nÖNERİLEN PLAN:\n${plan || "(plan yok)"}\n\nBu planı manage_todos ile kaydet ve yürütmeye başla.` },
  ]

  // Görev dosya değişikliği bekliyor mu? (değişmezse "yaptım" demesini engelle)
  const wantsChange = /(ekle|olu\u015ftur|d\u00fczenle|de\u011fi\u015ftir|d\u00fczelt|kald\u0131r|sil|g\u00fcncelle|yaz|uygula|implement|add|create|fix|edit|update|refactor|remove|delete|write|patch|build|migrate)/i.test(task)
  let verified = false, rounds = 0, lastText = "", usage: any, lastCp: string | null = null, madeChange = false

  for (let round = 1; round <= maxRounds; round++) {
    rounds = round
    emit(o, "round", { round, maxRounds })
    history = compact(history)
    const sigBefore = treeSignature(cwd)
    const res = await execute(model, history, cwd, maxSteps, o)
    lastText = res.text || lastText; if (res.usage) usage = res.usage
    if (res.aborted) { emit(o, "aborted", { round }); break }

    const changed = treeSignature(cwd) !== sigBefore
    if (changed || res.mutations > 0) madeChange = true

    // ── DEĞİŞİKLİK KAPISI: görev değişiklik istiyor ama hiçbir şey değişmediyse ZORLA ──
    if (wantsChange && !madeChange) {
      emit(o, "no_change", { round, mutations: res.mutations })
      history.push({ role: "user", content: `\u26a0\ufe0f KR\u0130T\u0130K: Hi\u00e7bir dosya DE\u011e\u0130\u015eMED\u0130. Bu g\u00f6rev dosya d\u00fczenlemeyi gerektiriyor ama sen sadece okudun/komut \u00e7al\u0131\u015ft\u0131rd\u0131n. \u015e\u0130MD\u0130 GER\u00c7EKTEN UYGULA:
1) \u0130lgili dosyay\u0131 read_file ile oku.
2) modify_file veya write_file ile de\u011fi\u015fikli\u011fi YAP.
3) Do\u011frulama komutunu (${vcmd || "derleme/test"}) \u00e7al\u0131\u015ft\u0131r.
Dosya ger\u00e7ekten de\u011fi\u015fmeden "yapt\u0131m" deme.` })
      continue
    }

    // 3) DOĞRULA
    if (!vcmd) { verified = true; emit(o, "verify", { ok: true, skipped: true, cmd: "" }); break }
    const vr = await runVerify(cwd, vcmd, 300000, o.signal)
    emit(o, "verify", { ok: vr.ok, cmd: vr.cmd, durationMs: vr.durationMs, output: condense(vr.output, 1200), changed })
    if (vr.ok) { verified = true; break }

    // 4) KURTAR
    emit(o, "recover", { round, error: condense(vr.output, 800) })
    history.push({ role: "user", content: `DOĞRULAMA BAŞARISIZ (${vcmd}). Aşağıdaki hatayı düzelt ve komutu tekrar çalıştır. "Yaptım" demeden önce komutun çıktısını gör:\n\n${condense(vr.output, 3000)}` })
  }

  // DEĞİŞEN DOSYALAR ÖZETİ
  const ns = diffNumstat(cwd)
  const files = ns.files.length ? ns.files : changedFiles(cwd)
  let diff = ""
  try { diff = hasGit(cwd) ? diffStat(cwd) : "" } catch {}
  emit(o, "summary", { files, added: ns.added, removed: ns.removed, verified, rounds, diff: diff.slice(0, 2000) })

  // 5) HATIRLA
  const ds = diffStat(cwd)
  remember(cwd, verified ? "decision" : "gotcha", `Görev: ${task.slice(0, 120)} → ${verified ? "doğrulandı" : "doğrulanamadı"}${ds ? " | " + ds.split("\n").slice(-1)[0] : ""}`)
  emit(o, "memory", { saved: true })

  // 6) RAPORLA — ham dosya dökümünü "cevap" sanmasın: kısa, anlamlı özet seç
  let text = (lastText && lastText.trim()) || ""
  if (text.length > 1200) {
    const blocks = text.split(/\n{2,}/).map(b => b.trim()).filter(Boolean)
    const prose = blocks.filter(b => !b.startsWith("```") && !/^(import|export|const|function|class)\b/m.test(b))
    text = (prose[prose.length - 1] || blocks[blocks.length - 1] || text).slice(0, 1200)
  }
  if (o.signal?.aborted) text = text ? text : "⏹ Kullanıcı tarafından durduruldu."
  else if (!text) text = verified ? "Tamamlandı ve doğrulandı." : (madeChange ? "Değişiklik yapıldı ancak doğrulanamadı; inceleme gerekli." : "Hiçbir değişiklik yapılmadı.")
  emit(o, "response", { text })
  emit(o, "task_complete", { response: text, verified, rounds, checkpoint: lastCp })
  return { text, usage, verified, rounds, checkpoint: lastCp }
}

export { initGit, hasGit, lastCommit, revertTo, diffStat }
