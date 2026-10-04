#!/usr/bin/env bash
# mini-agent (yeni ürün) kurulum paketini üretir + siteye koyar.
# Paket: bin/mini.js (minified) + package.json + dist_bin/*.pyc + requirements.txt + install.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AG="$ROOT/mini-agent"
ESBUILD="$ROOT/node_modules/.bin/esbuild"
STAGE_ROOT="$ROOT/.release-agent"
STAGE="$STAGE_ROOT/package"   # npm tarball düzeni: package/...
VER="${MINI_AGENT_VERSION:-0.1.1}"

echo "→ Python bytecode derleniyor…"
rm -rf "$AG/dist_bin"; mkdir -p "$AG/dist_bin"
cp "$AG"/main.py "$AG"/tools.py "$AG"/config.py "$AG"/mini_client.py "$AG"/deepseek_client.py "$AG"/todo_manager.py "$AG"/remote_control.py "$AG"/performance_optimizer.py "$AG"/mini_openai.py "$AG/dist_bin/"
( cd "$AG/dist_bin" && "$AG/.venv/bin/python" -OO -m compileall -b -q . >/dev/null 2>&1 && rm -f *.py )

echo "→ Staging oluşturuluyor…"
rm -rf "$STAGE_ROOT"; mkdir -p "$STAGE/bin" "$STAGE/dist_bin"
cp "$AG/bin/mini.js" "$STAGE/bin/mini.js"
cp "$AG/bin/mini-proxy.mjs" "$STAGE/bin/mini-proxy.mjs"
cp "$AG/bin/mini.js" "$STAGE/bin/mini.js"
cp "$AG/dist_bin"/*.pyc "$STAGE/dist_bin/"
# ⚠ .pyc python sürümüne bağlı → kaynağı da gönder, kurulumda derlensin
mkdir -p "$STAGE/src_py"
cp "$AG"/main.py "$AG"/tools.py "$AG"/config.py "$AG"/mini_client.py "$AG"/deepseek_client.py \
   "$AG"/todo_manager.py "$AG"/remote_control.py "$AG"/performance_optimizer.py "$AG"/mini_openai.py "$STAGE/src_py/"
cp "$AG/requirements.txt" "$STAGE/requirements.txt"

echo "→ mini.js minify ediliyor (kapalı kaynak)…"
# (minify adımı aşağıya taşındı)

mkdir -p "$STAGE/scripts"
cat > "$STAGE/scripts/postinstall.mjs" <<'PI'
// Python ortamını (venv + bağımlılıklar) otomatik kurar.
import { execSync } from 'node:child_process'
import { mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
if (process.env.MINI_SKIP_PY === '1') process.exit(0)
const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
const pyBin = process.platform === 'win32' ? join(root, '.venv', 'Scripts', 'python.exe') : join(root, '.venv', 'bin', 'python')
try {
  if (!existsSync(pyBin)) execSync(`${py} -m venv .venv`, { cwd: root, stdio: 'ignore' })
  const pip = process.platform === 'win32' ? join(root, '.venv', 'Scripts', 'pip.exe') : join(root, '.venv', 'bin', 'pip')
  execSync(`"${pip}" install -q --upgrade pip`, { cwd: root, stdio: 'ignore' })
  execSync(`"${pip}" install -q -r requirements.txt`, { cwd: root, stdio: 'ignore' })
  // .pyc'ler python sürümüne bağlı → kaynaktan YEREL python ile derle, sonra kaynağı sil
  const srcPy = join(root, 'src_py')
  if (existsSync(srcPy)) {
    execSync(`"${pyBin}" -OO -m compileall -b -q .`, { cwd: srcPy, stdio: 'ignore' })
    const out = join(root, 'dist_bin')
    mkdirSync(out, { recursive: true })
    for (const f of readdirSync(srcPy)) {
      if (f.endsWith('.pyc')) copyFileSync(join(srcPy, f), join(out, f))
      if (f.endsWith('.py')) rmSync(join(srcPy, f), { force: true })
    }
    rmSync(srcPy, { recursive: true, force: true })   // kaynak kaldırıldı
  }
  console.log('[mini] ✓ Python ortamı hazır')
} catch (e) {
  console.warn('[mini] ⚠ Python kurulumu atlandı (elle: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt)')
}
PI
cat > "$STAGE/package.json" <<JSON
{
  "name": "mini-agent",
  "version": "$VER",
  "description": "Mini Agent — otonom terminal ajanı",
  "type": "module",
  "bin": { "mini": "./bin/mini.js" },
  "scripts": { "postinstall": "node scripts/postinstall.mjs" },
  "dependencies": {
    "chalk": "^5", "commander": "^12", "cross-spawn": "^7",
    "figlet": "^1", "inquirer": "^9", "ora": "^8"
  }
}
JSON

if [ -x "$ESBUILD" ]; then
  for f in "$STAGE/bin/mini.js" "$STAGE/bin/mini-proxy.mjs" "$STAGE/scripts/postinstall.mjs"; do
    [ -f "$f" ] && "$ESBUILD" --minify --platform=node --format=esm --allow-overwrite --outfile="$f" "$f" >/dev/null 2>&1 || true
  done
fi

echo "→ Tar arşivi oluşturuluyor (package/ kökü)…"
mkdir -p "$ROOT/dist"
( cd "$STAGE_ROOT" && COPYFILE_DISABLE=1 tar -czf "$ROOT/dist/mini-agent-$VER.tgz" package )

# Sürüm kaydı pakete (kurulum sonrası karşılaştırma için)
echo "$VER" > "$ROOT/dist/.mini_version" 2>/dev/null || true

# Otomatik güncelleme manifestosu
echo "→ Sürüm manifestosu yazılıyor…"
SHA=$(sha256sum "$ROOT/dist/mini-agent-$VER.tgz" | awk '{print $1}')
RELEASED=$(date -u +%FT%TZ)
cat > "$ROOT/dist/mini-agent-version.json" <<JSON
{ "version": "$VER", "url": "https://miniai-eta.vercel.app/mini-agent-$VER.tgz", "sha256": "$SHA", "released": "$RELEASED" }
JSON

echo "→ install.sh yazılıyor…"
cat > "$ROOT/dist/install.sh" <<'SH'
#!/bin/sh
# Mini Agent kurulumu  —  curl -fsSL https://miniai-eta.vercel.app/install.sh | sh
set -e
BASE="${MINI_BASE_URL:-https://miniai-eta.vercel.app}"
VER="${MINI_VERSION:-0.1.0}"
DIR="${MINI_HOME:-$HOME/.mini-agent}"
BIN="$HOME/.local/bin"
TGZ="$BASE/mini-agent-$VER.tgz?v=$VER-$(date +%s)"   # onbellek baypasi

G='\033[0;32m'; Y='\033[1;33m'; R='\033[0;31m'; D='\033[2m'; N='\033[0m'
info(){ printf "${G}[mini]${N} %s\n" "$1"; }
warn(){ printf "${Y}[mini]${N} %s\n" "$1"; }
err(){ printf "${R}[mini hata]${N} %s\n" "$1" >&2; exit 1; }

command -v node >/dev/null || err "Node.js 18+ gerekli (https://nodejs.org)"
NODE_MAJOR=$(node -e "process.stdout.write(String(process.versions.node.split('.')[0]))")
[ "$NODE_MAJOR" -ge 18 ] || err "Node.js $(node -v) çok eski (18+ gerekli)."
command -v python3 >/dev/null || err "Python 3.8+ gerekli."
info "Node.js $(node -v), $(python3 -V 2>&1) bulundu."

info "İndiriliyor: $TGZ"
TMP="$(mktemp "${TMPDIR:-/tmp}/mini-agent.XXXXXX.tgz")"
curl -fsSL --retry 3 -o "$TMP" "$TGZ" || err "İndirme başarısız."
gzip -t "$TMP" 2>/dev/null || err "Paket bozuk (sunucu HTML döndürmüş olabilir)."

info "Kuruluyor: $DIR"
rm -rf "$DIR"; mkdir -p "$DIR" "$BIN"
tar -xzf "$TMP" -C "$DIR" --strip-components=1; rm -f "$TMP"
[ -f "$DIR/bin/mini.js" ] || err "Paket eksik."
echo "$VER" > "$DIR/.version"   # surum kaydi (otomatik guncelleme icin)

info "Node bağımlılıkları…"
( cd "$DIR" && npm install --omit=dev --silent --no-audit --no-fund ) || err "npm install başarısız."

info "Python ortamı (venv) kuruluyor…"
python3 -m venv "$DIR/.venv" >/dev/null 2>&1 || err "venv oluşturulamadı."
"$DIR/.venv/bin/pip" install -q --upgrade pip >/dev/null 2>&1 || true
"$DIR/.venv/bin/pip" install -q -r "$DIR/requirements.txt" >/dev/null 2>&1 || err "pip install başarısız."
"$DIR/.venv/bin/python" -c "import rich, requests, yaml, prompt_toolkit" >/dev/null 2>&1 || err "Python bağımlılıkları eksik."
# ⚠ .pyc python sürümüne bağlı: kaynaktan YEREL python ile derle, kaynağı sil
if [ -d "$DIR/src_py" ]; then
  "$DIR/.venv/bin/python" -OO -m compileall -b -q "$DIR/src_py" >/dev/null 2>&1
  rm -f "$DIR"/dist_bin/*.pyc                       # eski (yanlis python surumu) .pyc'leri sil
  for _f in "$DIR"/src_py/*.pyc; do
    [ -f "$_f" ] || continue
    _b=$(basename "$_f")
    case "$_b" in *opt-*) _b="${_b%%.opt-*}.pyc" ;; esac   # main.opt-2.pyc -> main.pyc
    cp "$_f" "$DIR/dist_bin/$_b"
  done
  # kaynak korunur (kaynaktan çalıştırma için)
  info "Python modülleri bu sistemin Python'u için derlendi ($(python3 -V 2>&1))."
fi
touch "$DIR/.venv/.deps_ok"   # hizli kontrol markeri

cat > "$BIN/mini" <<WRAP
#!/bin/sh
exec node "$DIR/bin/mini.js" "\$@"
WRAP
chmod +x "$BIN/mini"
[ -d /usr/local/bin ] && [ -w /usr/local/bin ] && ln -sf "$BIN/mini" /usr/local/bin/mini 2>/dev/null || true

case ":$PATH:" in *":$BIN:"*) ;; *)
  warn "$BIN PATH'inde yok. Ekleyin: export PATH=\"\$HOME/.local/bin:\$PATH\""
  for rc in "$HOME/.bashrc" "$HOME/.zshrc"; do
    [ -f "$rc" ] && ! grep -q '.local/bin' "$rc" && echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$rc" || true
  done ;;
esac

info "Doğrulanıyor…"
"$BIN/mini" --version >/dev/null 2>&1 && info "Kuruldu: $("$BIN/mini" --version)" || err "Doğrulanamadı."
# Kurulum doğrulaması .lastcheck yazdı; ilk kullanıcı çalıştırmasında hemen kontrol etsin
rm -f "$HOME/.mini/agent/.lastcheck" 2>/dev/null || true

printf "\n${G}Mini Agent hazır!${N}\n  Başlat: ${Y}mini${N}\n  Backend: %s\n\n" "$BASE"
SH
# install.sh icindeki varsayilan surumu gercek build surumuyle degistir
sed -i "s/MINI_VERSION:-0.1.0/MINI_VERSION:-$VER/" "$ROOT/dist/install.sh" 2>/dev/null || true
chmod +x "$ROOT/dist/install.sh"

echo "✓ Hazır:"; ls -la "$ROOT/dist/install.sh" "$ROOT/dist/mini-agent-$VER.tgz"
