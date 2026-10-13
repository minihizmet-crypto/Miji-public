#!/bin/sh
# Mini AI CLI kurulum scripti
#   curl -fsSL https://miniai-eta.vercel.app/install.sh | sh
#
# Kurar: ~/.miniai (kod) + ~/.local/bin/miniai (komut)
# Gereksinim: Node.js >= 18
set -e

MINIAI_VERSION="${MINIAI_VERSION:-0.1.0}"
BASE_URL="${MINIAI_BASE_URL:-https://miniai-eta.vercel.app}"
INSTALL_DIR="${MINIAI_HOME:-$HOME/.miniai}"
BIN_DIR="$HOME/.local/bin"
TGZ_URL="$BASE_URL/miniai-cli-${MINIAI_VERSION}.tgz"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; DIM='\033[2m'; RESET='\033[0m'
info()  { printf "${GREEN}[miniai]${RESET} %s\n" "$1"; }
warn()  { printf "${YELLOW}[miniai]${RESET} %s\n" "$1"; }
error() { printf "${RED}[miniai hata]${RESET} %s\n" "$1" >&2; exit 1; }
have()  { command -v "$1" >/dev/null 2>&1; }

# ── Ön koşullar ───────────────────────────────────────────────────────────────
have node || error "Node.js bulunamadı. Node.js 18+ kurun: https://nodejs.org"
NODE_MAJOR=$(node -e "process.stdout.write(String(process.versions.node.split('.')[0]))")
[ "$NODE_MAJOR" -ge 18 ] || error "Node.js $(node -v) çok eski. 18+ gerekli."
have npm  || error "npm bulunamadı (Node.js ile gelir)."
have curl || error "curl bulunamadı."
info "Node.js $(node -v) bulundu."

# ── İndir ─────────────────────────────────────────────────────────────────────
TMP_TGZ="$(mktemp "${TMPDIR:-/tmp}/miniai-cli.XXXXXX.tgz")"
trap 'rm -f "$TMP_TGZ"' EXIT
info "İndiriliyor: $TGZ_URL"
if ! curl -fsSL --retry 3 --retry-delay 2 -o "$TMP_TGZ" "$TGZ_URL"; then
  error "İndirme başarısız. İnternetini kontrol et veya $BASE_URL erişilebilir mi bak."
fi

# Gerçekten gzip mi? (sunucu HTML döndürdüyse yakala)
if ! gzip -t "$TMP_TGZ" 2>/dev/null; then
  head -c 60 "$TMP_TGZ" | grep -qi "<!doctype\|<html" && \
    error "Sunucu paket yerine HTML döndürdü (paket yayınlanmamış olabilir). Daha sonra tekrar dene." || \
    error "İndirilen dosya bozuk/eksik (gzip değil). Tekrar dene."
fi
info "Paket doğrulandı."

# ── Kur ───────────────────────────────────────────────────────────────────────
rm -rf "$INSTALL_DIR"; mkdir -p "$INSTALL_DIR" "$BIN_DIR"
tar -xzf "$TMP_TGZ" -C "$INSTALL_DIR" --strip-components=1
[ -f "$INSTALL_DIR/dist/index.js" ] || error "Paket eksik (dist/index.js yok)."

info "Bağımlılıklar kuruluyor…"
( cd "$INSTALL_DIR" && npm install --omit=dev --silent --no-audit --no-fund ) || error "npm install başarısız."

# ── Komut ─────────────────────────────────────────────────────────────────────
cat > "$BIN_DIR/miniai" <<'WRAPPER'
#!/bin/sh
exec node "$HOME/.miniai/dist/index.js" "$@"
WRAPPER
chmod +x "$BIN_DIR/miniai"

# /usr/local/bin'a da koyabiliyorsak koy (PATH garantisi)
if [ -d /usr/local/bin ] && [ -w /usr/local/bin ]; then
  ln -sf "$BIN_DIR/miniai" /usr/local/bin/miniai 2>/dev/null || true
fi

# ── PATH ──────────────────────────────────────────────────────────────────────
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *)
    warn "$BIN_DIR PATH'inde yok. Shell dosyana ekle:"
    warn "  export PATH=\"\$HOME/.local/bin:\$PATH\""
    for rc in "$HOME/.bashrc" "$HOME/.zshrc"; do
      [ -f "$rc" ] && ! grep -q '.local/bin' "$rc" && echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$rc" || true
    done
    ;;
esac

# ── Doğrula ───────────────────────────────────────────────────────────────────
if "$BIN_DIR/miniai" --version >/dev/null 2>&1; then
  info "Doğrulandı: $("$BIN_DIR/miniai" --version)"
else
  error "Kurulum doğrulanamadı. '$BIN_DIR/miniai --version' çalıştır."
fi

printf "\n${GREEN}Mini AI hazır!${RESET}\n"
printf "  Başlat:               ${YELLOW}miniai${RESET}\n"
printf "  Otonom ajan (TUI):    ${YELLOW}miniai${RESET}  → mesaj yaz\n"
printf "  Backend:              %s\n\n" "$BASE_URL"
