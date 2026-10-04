#!/usr/bin/env bash
# CLI sürümünü derler, KAPALI KAYNAK olarak paketler (minified) ve siteye koyar.
# Böylece `curl -fsSL https://miniai-eta.vercel.app/install.sh | sh` çalışır
# ve pakette okunabilir kaynak bulunmaz.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLI="$ROOT/miniai-cli-full-work"
ESBUILD="$ROOT/node_modules/.bin/esbuild"

echo "→ CLI derleniyor…"
( cd "$CLI" && npx tsc )

echo "→ Minify ediliyor (kapalı kaynak)…"
if [ -x "$ESBUILD" ]; then
  find "$CLI/dist" -name "*.js" -print0 | while IFS= read -r -d '' f; do
    "$ESBUILD" --minify --platform=node --format=esm --allow-overwrite --outfile="$f" "$f" >/dev/null
  done
  echo "   ✓ dist/*.js minify edildi"
else
  echo "   ⚠ esbuild yok — minify atlandı ($ESBUILD)"
fi

echo "→ Paket oluşturuluyor (sadece dist)…"
( cd "$CLI" && npm pack --silent >/dev/null )

echo "→ dist/ içine kopyalanıyor…"
mkdir -p "$ROOT/dist"
cp "$CLI/miniai-cli-0.1.0.tgz" "$ROOT/dist/miniai-cli-0.1.0.tgz"
cp "$CLI/install.sh" "$ROOT/dist/install.sh"

echo "✓ Hazır:"
ls -la "$ROOT/dist/install.sh" "$ROOT/dist/miniai-cli-0.1.0.tgz"
echo
echo "Sonraki adım (deploy):  VERCEL_TOKEN=<token> node deploy_to_vercel.mjs"
