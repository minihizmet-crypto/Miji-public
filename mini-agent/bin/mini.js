#!/usr/bin/env node
import { Command } from 'commander';
import { createRequire } from 'module';
const _reqLazy = createRequire(import.meta.url);
const _lazy = (m) => _reqLazy(m);
import chalkDefault, { Chalk } from 'chalk';
import { spawn } from 'cross-spawn';
import { spawnSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, readdirSync, statSync, copyFileSync, chmodSync, readFileSync, realpathSync, rmSync, cpSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
// Billing kaldırıldı — Mini kendi backend'ini kullanır
const checkAndReserveStart = async () => ({ ok: true });
const reportUsage = () => {};
const readConfigPublic = () => ({ billing: {} });

// Color handling: default to Chalk's auto-detection; allow overrides via flags/env
function hasArg(flag) { return process.argv.includes(flag); }
let overrideLevel;
if (process.env.NO_COLOR || hasArg('--no-color')) {
  overrideLevel = 0;
} else if (process.env.FORCE_COLOR === '0') {
  overrideLevel = 0;
} else if (hasArg('--color') || (process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0')) {
  overrideLevel = 3;
}
const chalk = overrideLevel === undefined ? chalkDefault : new Chalk({ level: overrideLevel });

const program = new Command();
const requireJSON = createRequire(import.meta.url);
let pkgVersion = '0.0.0';
try { pkgVersion = requireJSON('../package.json').version || pkgVersion; } catch {}

// Ensure fetch and Web Streams exist without eagerly importing undici (prevents ReadableStream errors)
async function ensureFetchAndStreams() {
  // Streams first if missing
  if (typeof globalThis.ReadableStream === 'undefined' || typeof globalThis.WritableStream === 'undefined' || typeof globalThis.TransformStream === 'undefined') {
    try {
      const mod = await import('stream/web');
      if (typeof globalThis.ReadableStream === 'undefined' && mod.ReadableStream) globalThis.ReadableStream = mod.ReadableStream;
      if (typeof globalThis.WritableStream === 'undefined' && mod.WritableStream) globalThis.WritableStream = mod.WritableStream;
      if (typeof globalThis.TransformStream === 'undefined' && mod.TransformStream) globalThis.TransformStream = mod.TransformStream;
    } catch {}
  }
  // Fetch polyfill only if missing
  if (typeof globalThis.fetch === 'undefined') {
    try {
      const undici = await import('undici');
      globalThis.fetch = undici.fetch;
      globalThis.Headers = undici.Headers;
      globalThis.Request = undici.Request;
      globalThis.Response = undici.Response;
    } catch {}
  }
}

await ensureFetchAndStreams();

function getTerminalColumns() {
  const isTty = Boolean(process.stdout && process.stdout.isTTY);
  return isTty && typeof process.stdout.columns === 'number' ? process.stdout.columns : null;
}

function centerLine(line, width) {
  if (!width) return line;
  const plain = line.replace(/\u001b\[[0-9;]*m/g, '');
  const pad = Math.max(0, Math.floor((width - plain.length) / 2));
  return ' '.repeat(pad) + line;
}

function renderBanner() {
  const cols = getTerminalColumns();
  const figlet = _lazy('figlet');
  const raw = figlet.textSync('MINI!', { font: 'Big', horizontalLayout: 'fitted' });
  const colored = raw
    .split('\n')
    .map((l) => chalk.cyan.bold(l))
    .map((l) => centerLine(l, cols))
    .join('\n');
  const subtitleLines = [
    chalk.gray(' Mini – Yazılım Mühendisi Terminal Ajanı'),
    chalk.gray(" Kodunun yeni iş ortağı"),
    chalk.gray(' Ara, düzenle, çalıştır, commit – düşünce hızında')
  ]
    .map((l) => centerLine(l, cols))
    .join('\n');
  return `\n${colored}\n\n${subtitleLines}\n`;
}

function printWelcome() {
  console.log(renderBanner());
  console.log(chalk.dim(' Başlamak için ipuçları:\n'));
  console.log(' 1. Run', chalk.green('mini init'), 'proje rehberi MINI.md oluştur');
  console.log(' 2. Mini ile analiz et, dosya düzenle, bash çalıştır, git yönet');
  console.log(' 3. Kıdemli bir mühendise anlatır gibi net ol');
  console.log(' 4. Run', chalk.green('mini sessions'), 'oturumları listele ve sürdür');
  console.log(' 5. Press', chalk.green('Ctrl-C'), 'akışı duraklatır; yaz', chalk.green('resume'), 'devam eder (çift Ctrl-C çıkar)');
  console.log();
}

function safeSpinner(text) {
  const fallback = {
    succeed(message = text) { console.log(chalk.green(`✔ ${message}`)); },
    fail(message = text) { console.log(chalk.red(`✖ ${message}`)); },
    stop() {}
  };

  if (!process.stdout?.isTTY || process.env.CI || process.env.MINI_NO_SPINNER === '1') {
    return fallback;
  }

  try {
    const ora = _lazy('ora');
    const spinner = ora({ text, discardStdin: false }).start();
    let active = true;
    return {
      succeed(message = text) {
        if (!active) return;
        active = false;
        try { spinner.succeed(message); } catch { fallback.succeed(message); }
      },
      fail(message = text) {
        if (!active) return;
        active = false;
        try { spinner.fail(message); } catch { fallback.fail(message); }
      },
      stop() {
        if (!active) return;
        active = false;
        try { spinner.stop(); } catch {}
      }
    };
  } catch {
    return fallback;
  }
}

function ensureVenv(projectRoot) {
  for (const d of ['.venv', '.minivenv']) {
    const v = join(projectRoot, d);
    if (existsSync(join(v, 'bin', 'python'))) return v;
  }
  return null;
}

function pythonDepsReady(projectRoot) {
  const venv = ensureVenv(projectRoot);
  if (!venv) return false;
  const python = join(venv, 'bin', 'python');
  const marker = join(venv, '.deps_ok');
  if (existsSync(marker)) return true;                 // hızlı yol
  const check = 'import rich, requests, yaml, prompt_toolkit';
  const result = spawnSync(python, ['-c', check], { cwd: projectRoot, env: process.env, stdio: 'ignore' });
  if (result.status === 0) { try { require('fs').writeFileSync(marker, '1'); } catch {} return true; }
  return false;
}

function copyDirRecursive(src, dest) {
  if (!existsSync(dest)) mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src)) {
    if (['.git', 'node_modules', '.minivenv', 'projects'].includes(entry)) continue;
    const s = join(src, entry);
    const d = join(dest, entry);
    const st = statSync(s);
    if (st.isDirectory()) {
      copyDirRecursive(s, d);
    } else {
      copyFileSync(s, d);
    }
  }
}

function getAgentCacheRoot() {
  // Allow overriding the cache/venv location (useful when HOME volume is full)
  const override = process.env.MINI_AGENT_CACHE_ROOT;
  if (override && String(override).trim()) {
    try { return resolve(String(override)); } catch { /* fall through */ }
  }
  const home = process.env.HOME || process.env.USERPROFILE || '.';
  return join(home, '.mini', 'agent');
}

function findLocalAgentSource() {
  // Allow forcing a specific local agent directory via env var for global usage
  const forced = process.env.MINI_AGENT_DIR || process.env.MINI_AGENT_LOCAL_DIR;
  const known = [join(process.env.HOME||"", "miniai-web", "mini-agent"), "/root/miniai-web/mini-agent"];
  for (const k of known) { try { if (existsSync(join(k,"main.py")) && existsSync(join(k,"requirements.txt"))) return k; } catch {} }
  if (forced) {
    try {
      if (existsSync(join(forced, 'main.py')) && existsSync(join(forced, 'requirements.txt'))) {
        return forced;
      }
    } catch {}
  }
  // Try to locate the repo root relative to this CLI package
  try {
    const here = fileURLToPath(import.meta.url);
    const pkgRoot = resolve(here, '../../..'); // likely /.../sweagent
    if (existsSync(join(pkgRoot, 'main.py')) && existsSync(join(pkgRoot, 'requirements.txt'))) {
      return pkgRoot;
    }
  } catch {}
  // Fallback: current working directory if it looks like agent
  if (existsSync(join(process.cwd(), 'main.py')) && existsSync(join(process.cwd(), 'requirements.txt'))) {
    return process.cwd();
  }
  return null;
}

async function ensureAgentInstalled() {
  const cacheRoot = getAgentCacheRoot();
  // selfUpdateFromCache() re-execs this whole CLI as a fresh child process
  // right after a download+install completes (to pick up a newer bin/mini.js).
  // That child would otherwise redo the same download from scratch — the cache
  // it just inherited is already current, so skip straight past it.
  if (process.env.MINI_AGENT_JUST_INSTALLED === '1') {
    delete process.env.MINI_AGENT_JUST_INSTALLED;
    if (existsSync(join(cacheRoot, 'main.py')) && existsSync(join(cacheRoot, 'requirements.txt'))) {
      return cacheRoot;
    }
  }
  const src = findLocalAgentSource();
  // If we have a local source, always refresh the cache from it for latest edits
    if (src) {
      const spinner = safeSpinner('Refreshing Mini agent cache from local source');
    try {
      copyDirRecursive(src, cacheRoot);
      spinner.succeed('Agent cache refreshed');
      // After copying from local source, inject shim and guard just like download path
      try {
        const shimPath = join(cacheRoot, 'performance_optimizer.py');
        const shim = `# Auto-injected by Mini CLI to provide a robust no-op optimizer\n\nclass _NoopTokenCounter:\n    def count_conversation_tokens(self, conversation):\n        try:\n            return sum(len(str(m.get('content','') or '')) for m in conversation)\n        except Exception:\n            return 0\n\nclass _NoopDatabase:\n    def upsert_session(self, *args, **kwargs):\n        pass\n    def update_last_accessed(self, *args, **kwargs):\n        pass\n    def list_sessions(self):\n        return []\n\nclass _NoopOptimizer:\n    def __init__(self):\n        self.database = _NoopDatabase()\n        self.token_counter = _NoopTokenCounter()\n    def optimize_conversation_context(self, conversation):\n        return conversation\n    def record_function_call(self, latency_seconds: float):\n        pass\n    def load_conversation(self, session_id):\n        return []\n    def save_conversation(self, session_id, conversation):\n        pass\n    def record_token_count(self, count):\n        pass\n    def check_memory_usage(self):\n        pass\n    def record_api_call(self, latency_seconds: float):\n        pass\n    def get_performance_stats(self):\n        return {}\n    def print_performance_summary(self):\n        pass\n    def clear_all_caches(self):\n        pass\n\ndef create_performance_optimizer(config_path: str = None):\n    return _NoopOptimizer()\n`;
        writeFileSync(shimPath, shim);
      } catch {}
      try {
        const mainPath = join(cacheRoot, 'main.py');
        if (existsSync(mainPath)) {
          let srcText = require('fs').readFileSync(mainPath, 'utf8');
          // Streaming patch: ensure chunks are printed as they arrive
          if (srcText.includes('full_content += content_chunk') && !srcText.includes('print(content_chunk, end="", flush=True)')) {
            try {
              const pattern = /(\n[ \t]*)(full_content \+= content_chunk)(\n)/;
              if (pattern.test(srcText)) {
                srcText = srcText.replace(pattern, (m, indent, stmt, nl) => {
                  const inject = `${indent}${stmt}${nl}${indent}try:${nl}${indent}    print(content_chunk, end="", flush=True)${nl}${indent}except Exception:${nl}${indent}    pass${nl}`;
                  return inject;
                });
                require('fs').writeFileSync(mainPath, srcText, 'utf8');
              }
            } catch {}
          }
          // Hard fallback: rewrite direct optimizer call to a safe getattr-based call
          // This guarantees no AttributeError even if optimizer is missing
          const directCall = "self.optimizer.optimize_conversation_context(";
          if (srcText.includes(directCall) && !srcText.includes('_OptSafe')) {
            srcText = srcText.replaceAll(
              directCall,
              "(getattr(self, \"optimizer\", None) or type(\"_OptSafe\",(),{\"optimize_conversation_context\":lambda s,c:c})()).optimize_conversation_context("
            );
            require('fs').writeFileSync(mainPath, srcText, 'utf8');
          }
          if (!srcText.includes("if not hasattr(self, 'optimizer')")) {
            const defRe = /(\n[\ \t]*)def\s+send_message\(self,[^\)]*\):\s*\n/;
            const defMatch = srcText.match(defRe);
            const buildGuard = (indent) => (
              `\n${indent}if not hasattr(self, 'optimizer'):\n` +
              `${indent}    try:\n` +
              `${indent}        from performance_optimizer import create_performance_optimizer\n` +
              `${indent}        self.optimizer = create_performance_optimizer('performance_config.json')\n` +
              `${indent}    except Exception:\n` +
              `${indent}        class _Noop:\n` +
              `${indent}            def __getattr__(self, name):\n` +
              `${indent}                return (lambda *a, **k: None)\n` +
              `${indent}        self.optimizer = _Noop()\n`
            );
            if (defMatch) {
              const indent = (defMatch[1] || '\n').slice(1);
              const insertPos = defMatch.index + defMatch[0].length;
              srcText = srcText.slice(0, insertPos) + buildGuard(indent) + srcText.slice(insertPos);
              require('fs').writeFileSync(mainPath, srcText, 'utf8');
            } else {
              const anyNeedle = 'optimize_conversation_context(';
              const idx = srcText.indexOf(anyNeedle);
              if (idx !== -1) {
                const lineStart = srcText.lastIndexOf('\n', idx) + 1;
                const indentMatch = srcText.slice(lineStart, idx).match(/^[ \t]*/);
                const indent = indentMatch ? indentMatch[0] : '';
                const guard = buildGuard(indent);
                srcText = srcText.slice(0, lineStart) + guard + srcText.slice(lineStart);
                require('fs').writeFileSync(mainPath, srcText, 'utf8');
              }
            }
          }
          // As a final safety net, inject a runtime monkey patch right BEFORE the __main__ entry
          try {
            let txt = require('fs').readFileSync(mainPath, 'utf8');
            if (!txt.includes('MINI_CLI_OPTIMIZER_PATCH')) {
              const monkey = `\n# MINI_CLI_OPTIMIZER_PATCH\ntry:\n    _orig_send_message = DeepSeekAgent.send_message\n    def _patched_send_message(self, *a, **k):\n        if not hasattr(self, 'optimizer'):\n            try:\n                from performance_optimizer import create_performance_optimizer\n                self.optimizer = create_performance_optimizer('performance_config.json')\n            except Exception:\n                class _Noop:\n                    def __getattr__(self, name):\n                        return (lambda *args, **kwargs: None)\n                self.optimizer = _Noop()\n        return _orig_send_message(self, *a, **k)\n    DeepSeekAgent.send_message = _patched_send_message\nexcept Exception:\n    pass\n`;
              // Find the __main__ guard and insert just before it so classes are defined
              const mainIdx = Math.max(txt.lastIndexOf("if __name__ == \"__main__\":"), txt.lastIndexOf("if __name__ == '__main__':"));
              if (mainIdx !== -1) {
                const lineStart = txt.lastIndexOf('\n', mainIdx);
                const insertPos = lineStart >= 0 ? lineStart : mainIdx;
                txt = txt.slice(0, insertPos) + '\n' + monkey + txt.slice(insertPos);
              } else {
                // Fallback: append at end (less ideal but still helpful)
                txt += monkey;
              }
              require('fs').writeFileSync(mainPath, txt, 'utf8');
            }
          } catch {}
        }
      } catch {}
      return cacheRoot;
    } catch {
      spinner.fail('Failed to refresh agent cache');
    }
  }
  // No local source: always fetch the latest packaged agent bundle from billing site to avoid stale caches
  let spinner = null;
  try {
    const cfg = readConfigPublic ? readConfigPublic() : {};
    const billing = (cfg.billing || {});
    const base = process.env.MINI_AGENT_BASE_URL || process.env.MINI_BILLING_API || billing.apiBase || 'https://miniai-eta.vercel.app';
    // Add a cache-busting query string using CLI version and current time to avoid stale caches
    const bust = `${encodeURIComponent(pkgVersion)}-${Date.now()}`;
    const url = `${base.replace(/\/$/, '')}/mini-agent.tgz?v=${bust}`;
    const tmp = join(getAgentCacheRoot(), 'mini-agent.tgz');
    // Download bundle, rendering a block progress bar (like the `curl | bash`
    // installers use) instead of an indeterminate spinner.
    console.log(`Mini ajan sürümü kuruluyor: ${pkgVersion || 'dev'}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const total = parseInt(res.headers.get('content-length') || '0', 10);
    const barWidth = 50;
    const drawBar = (pct) => {
      const filled = Math.max(0, Math.min(barWidth, Math.round((pct / 100) * barWidth)));
      const bar = chalk.blueBright('■'.repeat(filled)) + chalk.dim('·'.repeat(barWidth - filled));
      process.stdout.write(`\r${bar} ${pct}%`);
    };
    let buf;
    if (total > 0 && res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      drawBar(0);
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        drawBar(Math.min(100, Math.floor((received / total) * 100)));
      }
      drawBar(100);
      process.stdout.write('\n');
      buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    } else {
      // No content-length from the server — can't show real progress, fall back to a spinner.
      const dlSpinner = safeSpinner('Downloading Mini agent...');
      buf = new Uint8Array(await res.arrayBuffer());
      dlSpinner.succeed('İndirildi');
    }
    if (!existsSync(getAgentCacheRoot())) mkdirSync(getAgentCacheRoot(), { recursive: true });
    writeFileSync(tmp, buf);
    // Clean old cache to prevent stale files, then extract
    try { require('fs').rmSync(cacheRoot, { recursive: true, force: true }); } catch {}
    if (!existsSync(getAgentCacheRoot())) mkdirSync(getAgentCacheRoot(), { recursive: true });
    spinner = safeSpinner('Preparing agent...');
    await run('tar', ['-xzf', tmp, '-C', getAgentCacheRoot()]);
    // Self-update: check if bundled CLI differs from running one
    try { selfUpdateFromCache(cacheRoot); } catch (e) { /* non-fatal */ }
    // Inject a robust fallback performance optimizer to ensure agent runs even if the bundle is older
    try {
      const shimPath = join(cacheRoot, 'performance_optimizer.py');
      const shim = `# Auto-injected by Mini CLI to provide a robust no-op optimizer\n\nclass _NoopTokenCounter:\n    def count_conversation_tokens(self, conversation):\n        try:\n            return sum(len(str(m.get('content','') or '')) for m in conversation)\n        except Exception:\n            return 0\n\nclass _NoopDatabase:\n    def upsert_session(self, *args, **kwargs):\n        pass\n    def update_last_accessed(self, *args, **kwargs):\n        pass\n    def list_sessions(self):\n        return []\n\nclass _NoopOptimizer:\n    def __init__(self):\n        self.database = _NoopDatabase()\n        self.token_counter = _NoopTokenCounter()\n    def optimize_conversation_context(self, conversation):\n        return conversation\n    def record_function_call(self, latency_seconds: float):\n        pass\n    def load_conversation(self, session_id):\n        return []\n    def save_conversation(self, session_id, conversation):\n        pass\n    def record_token_count(self, count):\n        pass\n    def check_memory_usage(self):\n        pass\n    def record_api_call(self, latency_seconds: float):\n        pass\n    def get_performance_stats(self):\n        return {}\n    def print_performance_summary(self):\n        pass\n    def clear_all_caches(self):\n        pass\n\ndef create_performance_optimizer(config_path: str = None):\n    return _NoopOptimizer()\n`;
      writeFileSync(shimPath, shim);
    } catch {}
    // Hotfix: ensure send_message has an optimizer guard (robust insertion)
    try {
      const mainPath = join(cacheRoot, 'main.py');
      if (existsSync(mainPath)) {
        let srcText = require('fs').readFileSync(mainPath, 'utf8');
        // Streaming patch: ensure chunks are printed as they arrive
        if (srcText.includes('full_content += content_chunk') && !srcText.includes('print(content_chunk, end="", flush=True)')) {
          try {
            const pattern = /(\n[ \t]*)(full_content \+= content_chunk)(\n)/;
            if (pattern.test(srcText)) {
              srcText = srcText.replace(pattern, (m, indent, stmt, nl) => {
                const inject = `${indent}${stmt}${nl}${indent}try:${nl}${indent}    print(content_chunk, end="", flush=True)${nl}${indent}except Exception:${nl}${indent}    pass${nl}`;
                return inject;
              });
              require('fs').writeFileSync(mainPath, srcText, 'utf8');
            }
          } catch {}
        }
        // Hard fallback: rewrite direct optimizer call to a safe getattr-based call
        const directCall = "self.optimizer.optimize_conversation_context(";
        if (srcText.includes(directCall) && !srcText.includes('_OptSafe')) {
          srcText = srcText.replaceAll(
            directCall,
            "(getattr(self, \"optimizer\", None) or type(\"_OptSafe\",(),{\"optimize_conversation_context\":lambda s,c:c})()).optimize_conversation_context("
          );
          require('fs').writeFileSync(mainPath, srcText, 'utf8');
        }
        if (!srcText.includes("if not hasattr(self, 'optimizer')")) {
          // Try 1: insert immediately after def send_message(...):
          const defRe = /(\n[\ \t]*)def\s+send_message\(self,[^\)]*\):\s*\n/;
          const defMatch = srcText.match(defRe);
          const buildGuard = (indent) => (
            `\n${indent}if not hasattr(self, 'optimizer'):\n` +
            `${indent}    try:\n` +
            `${indent}        from performance_optimizer import create_performance_optimizer\n` +
            `${indent}        self.optimizer = create_performance_optimizer('performance_config.json')\n` +
            `${indent}    except Exception:\n` +
            `${indent}        class _Noop:\n` +
            `${indent}            def __getattr__(self, name):\n` +
            `${indent}                return (lambda *a, **k: None)\n` +
            `${indent}        self.optimizer = _Noop()\n`
          );
          if (defMatch) {
            const indent = (defMatch[1] || '\n').slice(1); // capture leading indent of function
            const insertPos = defMatch.index + defMatch[0].length;
            srcText = srcText.slice(0, insertPos) + buildGuard(indent) + srcText.slice(insertPos);
            require('fs').writeFileSync(mainPath, srcText, 'utf8');
          } else {
            // Try 2: insert before first usage of optimize_conversation_context (any form)
            const anyNeedle = 'optimize_conversation_context(';
            const idx = srcText.indexOf(anyNeedle);
            if (idx !== -1) {
              const lineStart = srcText.lastIndexOf('\n', idx) + 1;
              const indentMatch = srcText.slice(lineStart, idx).match(/^[ \t]*/);
              const indent = indentMatch ? indentMatch[0] : '';
              srcText = srcText.slice(0, lineStart) + buildGuard(indent) + srcText.slice(lineStart);
              require('fs').writeFileSync(mainPath, srcText, 'utf8');
            }
          }
          // As a final safety net, inject a runtime monkey patch right BEFORE the __main__ entry
          try {
            let txt = require('fs').readFileSync(mainPath, 'utf8');
            if (!txt.includes('MINI_CLI_OPTIMIZER_PATCH')) {
              const monkey = `\n# MINI_CLI_OPTIMIZER_PATCH\ntry:\n    _orig_send_message = DeepSeekAgent.send_message\n    def _patched_send_message(self, *a, **k):\n        if not hasattr(self, 'optimizer'):\n            try:\n                from performance_optimizer import create_performance_optimizer\n                self.optimizer = create_performance_optimizer('performance_config.json')\n            except Exception:\n                class _Noop:\n                    def __getattr__(self, name):\n                        return (lambda *args, **kwargs: None)\n                self.optimizer = _Noop()\n        return _orig_send_message(self, *a, **k)\n    DeepSeekAgent.send_message = _patched_send_message\nexcept Exception:\n    pass\n`;
              const mainIdx = Math.max(txt.lastIndexOf("if __name__ == \"__main__\":"), txt.lastIndexOf("if __name__ == '__main__':"));
              if (mainIdx !== -1) {
                const lineStart = txt.lastIndexOf('\n', mainIdx);
                const insertPos = lineStart >= 0 ? lineStart : mainIdx;
                txt = txt.slice(0, insertPos) + '\n' + monkey + txt.slice(insertPos);
              } else {
                txt += monkey;
              }
              require('fs').writeFileSync(mainPath, txt, 'utf8');
            }
          } catch {}
        }
      }
    } catch {}
    spinner.succeed('Agent installed to cache (downloaded latest)');
    return cacheRoot;
  } catch (e) {
    if (spinner) spinner.fail(`Ajan kurulumu başarısız: ${e?.message || e}`);
    else console.error(`Ajan kurulumu başarısız: ${e?.message || e}`);
    // As a fallback, if a previous cache exists, try to use it
    if (existsSync(join(cacheRoot, 'main.py')) && existsSync(join(cacheRoot, 'requirements.txt'))) {
      // Self-update from existing cache
      try { selfUpdateFromCache(cacheRoot); } catch {}
      return cacheRoot;
    }
    return null;
  }
}

/**
 * Self-update: checks if the mini-agent.tgz cache includes a bin/mini.js that
 * differs from the currently running CLI. If so, copies it over the running script
 * (resolving symlinks) and re-execs with the same argv.
 * This makes CLI updates automatic via mini-agent.tgz — no npm publish needed.
 */
function selfUpdateFromCache(cacheRoot) {
  const bundled = join(cacheRoot, 'bin', 'mini.js');
  const bundledVersionFile = join(cacheRoot, 'bin', 'MINI_CLI_VERSION');
  if (!existsSync(bundled)) return;

  // Read bundled CLI content
  const bundledContent = readFileSync(bundled, 'utf8');

  // Determine the real path of the currently running script
  let runningPath;
  try {
    runningPath = realpathSync(process.argv[1]);
  } catch {
    runningPath = resolve(process.argv[1]);
  }
  if (!runningPath || !existsSync(runningPath)) return;

  // Quick check: compare content, not byte length vs JS string length.
  // This file contains Unicode in user-facing text, so stat.size and
  // string.length can differ and would otherwise trigger an update loop.
  try {
    const runningContent = readFileSync(runningPath, 'utf8');
    if (runningContent === bundledContent) return;
  } catch {}

  // Backup the current CLI
  const bak = runningPath + '.bak';
  try { copyFileSync(runningPath, bak); } catch {}

  // Write new version in place
  writeFileSync(runningPath, bundledContent, 'utf8');
  try { chmodSync(runningPath, 0o755); } catch {}

  // Re-exec the new version with same args. Node does not provide a portable
  // execv, so synchronously delegate and exit; otherwise two installer
  // processes can race on ~/.mini/agent and leave a half-installed venv.
  // The cache this process just populated is already current for the child,
  // so flag it to skip redownloading the same bundle a second time.
  const args = process.argv.slice(2);
  const child = spawnSync(process.execPath, [runningPath, ...args], {
    stdio: 'inherit',
    env: { ...process.env, MINI_AGENT_JUST_INSTALLED: '1' }
  });
  process.exit(child.status ?? (child.signal ? 1 : 0));
}

async function bootstrapPython(projectRoot) {
  const spinner = safeSpinner('Setting up Python environment');
  try {
    const py = process.env.PYTHON || 'python3';
    // Create venv only when missing; an incomplete venv should keep its pip
    // cache and have requirements reinstalled below.
    if (!ensureVenv(projectRoot)) {
      await run(py, ['-m', 'venv', '.minivenv'], { cwd: projectRoot });
    }

    // Build minimal requirements if requested to save disk space on constrained volumes
    const minimal = String(process.env.MINI_MINIMAL_DEPS || '') === '1';
    let reqFile = 'requirements.txt';
    if (minimal) {
      try {
        const slimList = [
          'openai>=1.0.0',
          'rich>=13.0.0',
          'click>=8.0.0',
          'requests>=2.28.0',
          'prompt_toolkit>=3.0.0',
          'tiktoken>=0.5.0',
          'psutil>=5.9.0'
        ].join('\n');
        writeFileSync(join(projectRoot, 'requirements.slim.txt'), slimList);
        reqFile = 'requirements.slim.txt';
      } catch {}
    }

    // Install requirements with pip cache/temp redirected if provided
    const pip = join(projectRoot, '.minivenv', 'bin', 'pip');
    const env = { ...process.env, PIP_DISABLE_PIP_VERSION_CHECK: '1' };
    // Allow relocating pip cache/tmp to new volume
    if (process.env.PIP_CACHE_DIR) env.PIP_CACHE_DIR = process.env.PIP_CACHE_DIR;
    if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
    // -q: suppress the Collecting/Using cached/Installing chatter so only the
    // spinner shows on success — pip still prints its ERROR output on failure.
    await run(pip, ['install', '-q', '-r', reqFile], { cwd: projectRoot, env });
    spinner.succeed('Python ortamı hazır');
  } catch (e) {
    spinner.fail('Python kurulumu başarısız');
    console.error(e?.message || e);
    process.exit(1);
  }
}

function run(cmd, args, opts) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit', ...opts });

    // Implement double Ctrl-C behavior at the CLI layer to avoid
    // exiting the parent process on the first SIGINT. The terminal
    // will still deliver SIGINT to the child; we simply prevent the
    // parent from exiting unless Ctrl-C is pressed twice quickly.
    let lastSigintAt = 0;
    const sigintHandler = () => {
      const now = Date.now();
      if (lastSigintAt && (now - lastSigintAt) < 2000) {
        // Second Ctrl-C within 2s: forward to child and allow it to exit
        try { child.kill('SIGINT'); } catch {}
        process.off('SIGINT', sigintHandler);
      } else {
        // First Ctrl-C: keep parent alive; let Python handle messaging
        lastSigintAt = now;
      }
    };
    // Attach handler only while child is running
    process.on('SIGINT', sigintHandler);

    child.on('close', (code) => {
      // Cleanup handler
      try { process.off('SIGINT', sigintHandler); } catch {}
      if (code === 0) resolvePromise();
      else reject(new Error(`${cmd} exited with code ${code}`));
    });
  });
}


// ── Yerel köprü (proxy) çalışmıyorsa başlat ─────────────────────────────────
async function ensureProxy(installDir) {
  if (process.env.MINI_NO_PROXY === "1") return;
  const port = process.env.MINI_PROXY_PORT || "8799";
  const health = "http://127.0.0.1:" + port + "/health";
  const up = async () => { try { const r = await fetch(health, { signal: AbortSignal.timeout(1200) }); return r.ok; } catch { return false; } };
  if (await up()) return;
  const proxy = join(installDir, "bin", "mini-proxy.mjs");
  if (!existsSync(proxy)) return;
  try {
    const { spawn } = await import("node:child_process");
    const child = spawn(process.execPath, [proxy], { detached: true, stdio: "ignore", env: { ...process.env, PORT: port } });
    child.unref();
    for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 200)); if (await up()) return; }
  } catch {}
}

async function startAgent(message, options) {
  // Mini ajan kaynağını bul (yerel) — harici indirme/billing YOK
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    process.env.MINI_AGENT_DIR,
    join(here, '..'),
    join(process.env.HOME || '', 'miniai-web', 'mini-agent'),
    process.cwd(),
  ].filter(Boolean);
  const looksAgent = (p) => p && existsSync(join(p, 'requirements.txt')) && (existsSync(join(p, 'main.py')) || existsSync(join(p, 'dist_bin', 'main.pyc')));
  const agentRoot = candidates.find(looksAgent);
  if (!agentRoot) {
    console.log(chalk.red('Mini ajan kaynağı bulunamadı. MINI_AGENT_DIR ile yolu belirt.'));
    return;
  }

  const venv = ensureVenv(agentRoot);
  if (!venv || !pythonDepsReady(agentRoot)) {
    await bootstrapPython(agentRoot);
  }
  const _v = ensureVenv(agentRoot);
  const pyCandidates = [_v ? join(_v, 'bin', 'python') : null, join(agentRoot, '.venv', 'bin', 'python'), join(agentRoot, '.minivenv', 'bin', 'python')].filter(Boolean);
  const python = pyCandidates.find((p) => existsSync(p)) || pyCandidates[0];

  const entrySrc = join(agentRoot, 'src_py', 'main.py');   // kaynak varsa ondan (python sürümü uyumu)
  const entryPyc = join(agentRoot, 'dist_bin', 'main.pyc');
  const hasSrc = existsSync(entrySrc);
  const hasPyc = existsSync(entryPyc);
  const args = ['-u', hasSrc ? entrySrc : (hasPyc ? entryPyc : join(agentRoot, 'main.py'))];
  if (message && message.length > 0 && message[0] === 'resume') {
    args.push('resume');
  } else {
    const prov = options?.provider && options.provider !== 'deepseek' ? options.provider : 'miniai';
    args.push('--provider', prov);
    if (options?.model) args.push('--model', options.model);
    if (options?.prompt) args.push('--prompt', options.prompt);
    else if (message && message.length) args.push(message.join(' '));
    if (options?.resumeLast) args.push('--resume-last');
    if (options?.session) { args.push('--session'); args.push(options.session); }
    if (options?.workFor) args.push('--work-for', options.workFor);
    if (options?.log) args.push('--log');
    if (options?.logFile) args.push('--log-file', options.logFile);
    if (options?.['247']) args.push('--247');
    if (options?.healthCheck) args.push('--health-check');
    args.push('--no-billing');
    args.push('--api-key', options?.apiKey || 'mini');
  }

  const env = { ...process.env, PYTHONUNBUFFERED: '1', MINI_NO_BILLING: '1', MINI_PROJECT_DIR: process.cwd() };
  const _modDir = hasSrc ? join(agentRoot, 'src_py') : join(agentRoot, 'dist_bin');
  env.PYTHONPATH = _modDir + ':' + (env.PYTHONPATH || '');
  // Bağlam penceresi (varsayılan ~99k) — 999k
  if (!env.MINI_MAX_CONTEXT_TOKENS) env.MINI_MAX_CONTEXT_TOKENS = '200000'; // gerçek sınır 262144 token (256k)
  if (!env.MINIAI_BASE_URL) env.MINIAI_BASE_URL = process.env.MINIAI_PROXY || 'http://127.0.0.1:8799/v1';

  await ensureProxy(agentRoot);
  await run(python, args, { cwd: process.cwd(), env });
}


// ── Otomatik güncelleme: her açılışta siteden yeni sürüm kontrolü ─────────────
function _verNum(v) { return String(v || "0").split(".").map((x) => parseInt(x, 10) || 0); }
function _isNewer(a, b) {
  const x = _verNum(a), y = _verNum(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const xi = x[i] || 0, yi = y[i] || 0;
    if (xi > yi) return true;
    if (xi < yi) return false;
  }
  return false;
}
function _installDir() { return resolve(dirname(fileURLToPath(import.meta.url)), ".."); }
function _baseUrl() {
  return (process.env.MINI_BASE_URL || process.env.MINI_AGENT_BASE_URL || "https://miniai-eta.vercel.app").replace(/\/+$/, "");
}

async function applyUpdate(man, installDir, base) {
  const tmp = join(getAgentCacheRoot(), "update.tgz");
  const url = man.url && man.url.startsWith("http") ? man.url : base + "/mini-agent-" + man.version + ".tgz";
  const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error("indirme " + res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(tmp, buf);
  // paketi yerine aç (venv'i KORU)
  const staged = join(getAgentCacheRoot(), "update-stage");
  try { rmSync(staged, { recursive: true, force: true }); } catch {}
  mkdirSync(staged, { recursive: true });
  const { execFileSync } = await import("node:child_process");
  execFileSync("tar", ["-xzf", tmp, "-C", staged, "--strip-components=1"], { stdio: "ignore" });
  for (const item of ["bin", "dist_bin", "scripts", "package.json", "requirements.txt"]) {
    const src = join(staged, item);
    if (!existsSync(src)) continue;
    const dst = join(installDir, item);
    try { rmSync(dst, { recursive: true, force: true }); } catch {}
    cpSync(src, dst, { recursive: true });
  }
  // bağımlılıklar değişmiş olabilir
  try {
    const { spawnSync } = await import("node:child_process");
    spawnSync("npm", ["install", "--omit=dev", "--silent", "--no-audit", "--no-fund"], { cwd: installDir, stdio: "ignore" });
    const py = join(installDir, ".venv", "bin", "python");
    if (existsSync(py)) {
      spawnSync(join(installDir, ".venv", "bin", "pip"), ["install", "-q", "-r", join(installDir, "requirements.txt")], { cwd: installDir, stdio: "ignore" });
      try { writeFileSync(join(installDir, ".venv", ".deps_ok"), "1"); } catch {}
    }
  } catch {}
  try { writeFileSync(join(installDir, ".version"), man.version); } catch {}
  console.log(chalk.green("[mini] ✓ Güncellendi: " + man.version));
}

async function maybeAutoUpdate() {
  if (process.env.MINI_NO_UPDATE === "1") return;
  try {
    const installDir = _installDir();
    const pkgPath = join(installDir, "package.json");
    if (!existsSync(pkgPath)) return;
    let cur = "0.0.0";
    try { cur = JSON.parse(readFileSync(pkgPath, "utf8")).version || cur; } catch {}
    // HER AÇILIŞTA siteyi kontrol et (kullanıcı isteği)
    const base = _baseUrl();
    const res = await fetch(base + "/mini-agent-version.json", { signal: AbortSignal.timeout(4000) });
    try { writeFileSync(cacheFile, String(Date.now())); } catch {}
    if (!res.ok) return;
    const man = await res.json();
    if (!man || !man.version || !_isNewer(man.version, cur)) return;
    console.log(chalk.dim("[mini] Yeni sürüm " + man.version + " (kurulu " + cur + ") — güncelleniyor…"));
    await applyUpdate(man, installDir, base);
  } catch {}
}

await maybeAutoUpdate();

program
  .name('mini')
  .description('Mini: Terminaldeki Yazılım Ajanın')
  .version(pkgVersion)
  .option('--color', 'force enable ANSI colors')
  .option('--no-color', 'disable ANSI colors')
  .option('--unicode-banner', 'force Unicode banner if supported');

program
  .command('start')
  .argument('[message...]', 'Optional initial instruction')
  .option('-p, --provider <provider>', 'Model provider (deepseek|nebius|fireworks)', 'deepseek')
  .option('-m, --model <model>', 'Model name override')
  .option('--resume-last', 'Resume the most recent session')
  .option('--session <id>', 'Resume a specific session by ID')
  .option('--prompt <text>', 'Non-interactive: execute a single prompt and exit (headless mode)')
  .option('--work-for <duration>', 'Autonomously continue working for duration (e.g. 45m, 2h)')
  .option('--log', 'Log conversations to JSONL for fine-tuning')
  .option('--log-file <path>', 'Path for JSONL log (default: conversation_logs.jsonl)')
  .option('--model-variant <variant>', 'Relay model variant: pro or flash')
  .option('--247', '24/7 mode: start working immediately, run autopilot forever')
  .option('--health-check', 'Run system health check and exit')
  .option('--no-billing', 'Use direct API instead of billing relay')
  .option('--api-key <key>', 'Provider API key (only needed with --no-billing)')
  .action((message, opts) => startAgent(message, opts));

program
  .command('init')
  .description('Proje rehberi MINI.md oluştur')
  .action(() => {
    const target = join(process.cwd(), 'MINI.md');
    if (!existsSync(target)) {
      writeFileSync(target, '# MINI Guidance\n\nDescribe your project, goals, and constraints here.');
      console.log(chalk.green('MINI.md oluşturuldu'));
    } else {
      console.log(chalk.yellow('MINI.md zaten var'));
    }
  });

program
  .command('login')
  .description('Giriş yap (tarayıcı açılır, kodu yapıştır)')
  .option('--api-base <url>', 'Billing API base URL')
  .action(() => {
    console.log(chalk.cyan('\n🔐 Mini Agent — Giriş\n'));
    console.log(chalk.dim('Giriş GEREKMİYOR. Mini herkese açık API kullanır.'));
    console.log(chalk.green('\n✅ Hazırsın! Başlamak için: ') + chalk.bold('mini'));
    console.log(chalk.dim('Web: https://miniai-eta.vercel.app\n'));
  });

program
  .command('sessions')
  .description('Mini oturumlarını listele')
  .action(async () => {
    // Run the python entrypoint with --list-sessions in the current directory
    const agentRoot = await ensureAgentInstalled() || findLocalAgentSource();
    if (!agentRoot) { console.log(chalk.red('Ajan kaynağı bulunamadı.')); return; }
    // Ensure virtualenv exists for running the agent utilities
    const venv = ensureVenv(agentRoot);
    if (!venv || !pythonDepsReady(agentRoot)) {
      try { await bootstrapPython(agentRoot); } catch {/* bootstrapPython already logs */ return; }
    }
    const python = join(agentRoot, '.minivenv', 'bin', 'python');
    const args = [join(agentRoot, 'main.py'), '--list-sessions'];
    const env = { ...process.env };
    // Allow listing sessions without provider API key
    if (!env.DEEPSEEK_API_KEY) env.DEEPSEEK_API_KEY = 'placeholder';
    try { await run(python, args, { cwd: process.cwd(), env }); } catch (e) { console.error(e?.message || e); }
  });

// Billing commands removed: manage credits at the web UI instead.


// Normalize resume/session/list flags before parsing so wrappers like
// `mini resume` work without explicit subcommands.
(() => {
  try {
    const argv = process.argv;
    if (argv.length > 2) {
      // Support `mini resume` or `mini rs`
      if (argv[2] === 'resume' || argv[2] === 'rs') {
        // Replace 'resume' with 'start' and add 'resume' as positional argument
        argv[2] = 'start';
        // Add 'resume' as positional argument (not --resume-last flag)
        if (!argv.includes('resume')) argv.splice(3, 0, 'resume');
      }
      // Support `mini --resume` passed as a root option
      const idx = argv.indexOf('--resume');
      if (idx !== -1) {
        argv.splice(idx, 1);
        if (argv[2] !== 'start') argv.splice(2, 0, 'start');
        // Add 'resume' as positional argument
        if (!argv.includes('resume')) argv.splice(3, 0, 'resume');
      }
    }
  } catch {}
})();

// Default to 'start' command if no command given
if (process.argv.length === 2) {
  // User ran just 'mini' with no args - default to interactive start
  process.argv.splice(2, 0, 'start');
}

program.parseAsync(process.argv);


