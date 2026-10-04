// supabase/functions/agent-run/orchestrator.ts
//
// 07_orchestrator.ts v2 — Gerçek Çoklu Sayfa, Kalite Kapısı ve Gizlilikle Zırhlanmış Orkestratör
//
// Akış:
//   0. hafızayı yükle (önceki snapshot)
//   1. intake -> niyet ve spec (persistIntent ile güvenli kayıt)
//   2. anahtarlar -> project_api_keys + project_secrets (.env yazımı)
//   3. görseller -> gerçek görsel üretimi + diske byte doğrulaması
//   4. tasarım sistemi -> CSS tokenları ve fontlar
//   5. scaffoldPages -> (08_pages) router ve boş sayfa iskeletleri
//   6. build -> planner + self-heal (runSelfHealingBuild)
//   7. doğrulama -> verifyPages (08) + auditQuality (09) + scanLeaks (10)
//   8. ihlal varsa -> kendini onarma (self-heal)
//   9. snapshot + fact kaydet (stripSensitive ile temiz)
//
// TÜM emit çağrıları 10_privacy.ts safeEmit ile filtrelenir.

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { runIntake, applyAssumedAnswers, type ProjectSpec } from "../_shared/intake.ts";
import { loadProjectSecrets, materializeEnv, issueProjectKey } from "../_shared/keys.ts";
import {
  buildProjectImages,
  imageUsageInstruction,
  assertNoPlaceholders,
  verifyImagesUsed,
  type GeneratedImage,
} from "../_shared/images.ts";
import {
  buildDigest,
  saveSnapshot,
  loadLatestGoodSnapshot,
  restoreSnapshot,
  extractFacts,
  addFacts,
  appendTurn,
  nextTurnNumber,
  type ProjectFile,
} from "../_shared/memory.ts";
import { buildDesignSystem, findDesignViolations, violationsToPrompt } from "../_shared/design.ts";
import { planPages, scaffoldPages, verifyPages, pagesToPrompt } from "../_shared/pages.ts";
import { auditQuality } from "../_shared/quality.ts";
import { safeEmit, persistIntent, scanLeaks, leaksToPrompt, stripSensitive } from "../_shared/privacy.ts";

export type Sandbox = {
  writeFile(path: string, content: string): Promise<void>;
  writeBinary(path: string, bytes: Uint8Array): Promise<void>;
  readFile(path: string): Promise<string>;
  listFiles(): Promise<ProjectFile[]>;
  run(cmd: string): Promise<{ exitCode: number; stdout: string; stderr: string }>;
};

export type Emit = (event: string, data: unknown) => void;

export type OrchestratorInput = {
  db: SupabaseClient;
  sandbox: Sandbox;
  projectId: string;
  userMessage: string;
  answers?: Record<string, string>;
  /** Kullanıcı "varsayımlarınla devam et" dediyse true */
  autoAssume?: boolean;
  apiKey: string;
  baseUrl?: string;
  emit: Emit;
  /** agent-run/index.ts içindeki gerçek build döngüsü */
  runSelfHealingBuild: (args: {
    spec: ProjectSpec;
    extraInstructions: string;
    maxTurns: number;
  }) => Promise<{ ok: boolean; transcript: string; lastError: string }>;
};

export type OrchestratorResult =
  | { status: "need_input"; questions: unknown[] }
  | { status: "need_secrets"; missing: Array<{ env_key: string; name: string; why: string }> }
  | { status: "done"; buildOk: boolean; spec: ProjectSpec; images: GeneratedImage[]; snapshotId: string }
  | { status: "failed"; reason: string; transcript: string };

export async function orchestrate(i: OrchestratorInput): Promise<OrchestratorResult> {
  const emit = safeEmit(i.emit);
  const turn = await nextTurnNumber(i.db, i.projectId);
  await appendTurn({ db: i.db, projectId: i.projectId, role: "user", content: i.userMessage, turn });

  // ---------------------------------------------------------------- 0) hafıza
  emit("phase", { name: "memory" });
  const prior = await loadLatestGoodSnapshot(i.db, i.projectId);
  if (prior) {
    const n = await restoreSnapshot({
      files: prior.files,
      writeFile: (p, c) => i.sandbox.writeFile(p, c),
      onProgress: (w, t) => emit("restore", { written: w, total: t }),
    });
    emit("log", { stream: "system", text: `Önceki tur ${prior.turn} geri yüklendi (${n} dosya).` });
  }

  const currentFiles = await i.sandbox.listFiles();
  const { data: projRow } = await i.db
    .from("projects").select("spec").eq("id", i.projectId).maybeSingle();
  const digest = await buildDigest({
    db: i.db,
    projectId: i.projectId,
    files: currentFiles,
    spec: projRow?.spec ?? undefined,
  });

  // ---------------------------------------------------------------- 1) intake
  emit("phase", { name: "intake" });
  let intake = await runIntake({
    userPrompt: i.userMessage,
    answers: i.answers,
    memoryDigest: prior ? digest : undefined,
    apiKey: i.apiKey,
    baseUrl: i.baseUrl,
  });

  if (intake.status === "need_input") {
    if (!i.autoAssume) {
      emit("questions", { questions: intake.questions });
      return { status: "need_input", questions: intake.questions };
    }
    intake = await runIntake({
      userPrompt: i.userMessage,
      answers: applyAssumedAnswers(intake.questions),
      memoryDigest: prior ? digest : undefined,
      apiKey: i.apiKey,
      baseUrl: i.baseUrl,
    });
    if (intake.status !== "ready") return { status: "failed", reason: "intake ready olmadı", transcript: "" };
  }

  const spec = intake.spec;
  await i.db.from("projects").update({ spec, updated_at: new Date().toISOString() }).eq("id", i.projectId);
  await persistIntent(i.db, i.projectId, spec);
  emit("spec", spec);

  // ---------------------------------------------------------------- 2) anahtarlar
  emit("phase", { name: "keys" });
  const existing = await i.db
    .from("project_api_keys").select("id").eq("project_id", i.projectId).is("revoked_at", null).limit(1);
  if (!existing.data || existing.data.length === 0) {
    const issued = await issueProjectKey(i.db, i.projectId);
    emit("api_key_issued", { prefix: issued.prefix, plaintext: issued.plaintext });
  }

  const required = spec.external_apis.map((a) => ({ env_key: a.env_key, name: a.name, why: a.why }));
  const { missing } = await materializeEnv({
    db: i.db,
    projectId: i.projectId,
    required,
    writeFile: (p, c) => i.sandbox.writeFile(p, c),
  });
  if (missing.length > 0) {
    emit("need_secrets", { missing });
    return { status: "need_secrets", missing };
  }
  const secrets = await loadProjectSecrets(i.db, i.projectId);

  // ---------------------------------------------------------------- 3) görseller
  emit("phase", { name: "images" });
  let images: GeneratedImage[] = [];
  if (spec.images.length > 0) {
    images = await buildProjectImages({
      db: i.db,
      projectId: i.projectId,
      requests: spec.images,
      design: { vibe: spec.design.vibe, primary_hex: spec.design.primary_hex },
      apiKey: secrets["IMAGE_API_KEY"] ?? i.apiKey,
      baseUrl: i.baseUrl,
      writeBinary: (p, b) => i.sandbox.writeBinary(p, b),
      onProgress: (e) => emit("image", e),
    });
    for (const img of images) {
      const probe = await i.sandbox.run(`test -s ${img.filePath} && wc -c < ${img.filePath}`);
      if (probe.exitCode !== 0) {
        return { status: "failed", reason: `görsel diske yazılmadı: ${img.filePath}`, transcript: probe.stderr };
      }
      emit("log", { stream: "system", text: `${img.filePath} ${probe.stdout.trim()} byte` });
    }
  }

  // ---------------------------------------------------------------- 4) tasarım sistemi
  emit("phase", { name: "design" });
  const ds = buildDesignSystem(spec.design);
  await i.sandbox.writeFile("src/index.css", ds.css);
  await i.sandbox.writeFile(".agent/design-fonts.html", ds.fontLink);
  emit("design", { tokens: ds.tokens });

  // ---------------------------------------------------------------- 5) scaffoldPages (08_pages)
  emit("phase", { name: "scaffold_pages" });
  const pagePlan = planPages(spec);
  await scaffoldPages({
    plan: pagePlan,
    writeFile: (p, c) => i.sandbox.writeFile(p, c),
    onProgress: (scaff) => emit("page_scaffold", scaff),
  });

  // ---------------------------------------------------------------- 6) build + self-heal
  emit("phase", { name: "build" });
  const extra = [
    ds.rules,
    pagesToPrompt(pagePlan),
    `Fontlar için link etiketlerini index.html <head> içine ekle:\n${ds.fontLink}`,
    imageUsageInstruction(images),
    `src/index.css ZATEN yazıldı, üzerine yazma. Sadece token'ları kullan.`,
    `Ortam değişkenleri .env içinde hazır: ${Object.keys(secrets).join(", ") || "(yok)"}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  let build = await i.runSelfHealingBuild({ spec, extraInstructions: extra, maxTurns: 6 });

  // ---------------------------------------------------------------- 7) doğrulama & kalite kapısı
  emit("phase", { name: "verify" });
  let files = await i.sandbox.listFiles();
  const issues: string[] = [];

  try {
    assertNoPlaceholders(files);
  } catch (e) {
    issues.push(e instanceof Error ? e.message : String(e));
  }

  const pageVerification = verifyPages(pagePlan, files);
  if (!pageVerification.ok) {
    issues.push(`Eksik veya boş sayfalar: ${pageVerification.missing.join(", ")}`);
  }

  const quality = auditQuality(files, {
    imagePaths: images.map((img) => img.filePath),
    minPages: pagePlan.length,
  });
  if (quality.issues.some((q) => q.severity === "block")) {
    issues.push(`Kalite Kapısı İhlalleri:\n${quality.issues.map((q) => `- [${q.severity}] ${q.path}: ${q.rule} -> ${q.fix}`).join("\n")}`);
  }

  const leaks = scanLeaks(files);
  if (leaks.length > 0) {
    issues.push(leaksToPrompt(leaks));
  }

  const used = verifyImagesUsed(images, files);
  if (!used.ok) {
    issues.push(`Üretilen ama kullanılmayan görseller var: ${used.unused.join(", ")}`);
  }

  const violations = findDesignViolations(files);
  if (violations.length > 0) issues.push(violationsToPrompt(violations));

  if (issues.length > 0) {
    emit("verify_failed", { count: issues.length, issues });
    build = await i.runSelfHealingBuild({
      spec,
      extraInstructions: `${extra}\n\n## DÜZELTİLECEK GERÇEK İHLALLER\n${issues.join("\n\n")}`,
      maxTurns: 4,
    });
    files = await i.sandbox.listFiles();

    // A self-heal is green only if the repaired project passes the same
    // quality gates again.
    const healedPages = verifyPages(pagePlan, files);
    const healedQuality = auditQuality(files, {
      imagePaths: images.map((img) => img.filePath),
      minPages: pagePlan.length,
    });
    const healedLeaks = scanLeaks(files);
    const healedImages = verifyImagesUsed(images, files);
    const healedDesign = findDesignViolations(files);
    const remainingIssues = [
      ...(!healedPages.ok ? [`Eksik veya boş sayfalar: ${healedPages.missing.join(", ")}`] : []),
      ...healedQuality.issues
        .filter((q) => q.severity === "block")
        .map((q) => `[block] ${q.path}: ${q.rule} -> ${q.fix}`),
      ...(healedLeaks.length ? [leaksToPrompt(healedLeaks)] : []),
      ...(!healedImages.ok ? [`Üretilen ama kullanılmayan görseller var: ${healedImages.unused.join(", ")}`] : []),
      ...(healedDesign.length ? [violationsToPrompt(healedDesign)] : []),
    ];

    emit("verify", {
      remainingViolations: remainingIssues.length,
      imagesUsed: healedImages.ok,
      pagesOk: healedPages.ok,
    });

    if (remainingIssues.length > 0) {
      return {
        status: "failed",
        reason: `Self-heal sonrası kalite kapısı hâlâ başarısız: ${remainingIssues.join("\n")}`,
        transcript: build.transcript,
      };
    }
  } else {
    emit("verify", { remainingViolations: 0, imagesUsed: true, pagesOk: true });
  }

  // ---------------------------------------------------------------- 8) kaydet & snapshot
  emit("phase", { name: "persist" });
  const cleanFiles = stripSensitive(files);
  const snap = await saveSnapshot({
    db: i.db,
    projectId: i.projectId,
    turn,
    files: cleanFiles,
    buildOk: build.ok,
    note: i.userMessage.slice(0, 400),
  });

  const facts = await extractFacts({
    userMessage: i.userMessage,
    apiKey: i.apiKey,
    baseUrl: i.baseUrl,
  });
  await addFacts(i.db, i.projectId, facts);
  if (facts.length > 0) emit("memory", { facts });

  await i.db
    .from("projects")
    .update({ last_build_ok: build.ok, updated_at: new Date().toISOString() })
    .eq("id", i.projectId);

  await appendTurn({
    db: i.db,
    projectId: i.projectId,
    role: "assistant",
    content: build.ok
      ? `Build geçti. ${files.length} dosya, ${images.length} görsel. Snapshot ${snap.hash.slice(0, 8)}.`
      : `Build BAŞARISIZ: ${build.lastError.slice(0, 2000)}`,
    turn,
  });

  if (!build.ok) {
    return { status: "failed", reason: build.lastError, transcript: build.transcript };
  }
  return { status: "done", buildOk: true, spec, images, snapshotId: snap.snapshotId };
}
