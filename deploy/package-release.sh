#!/usr/bin/env bash
# Собирает dist + deploy в один tar.gz для выкладки с Mac на 161.104.29.220
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
npm run build
OUT="${1:-/tmp/arm.gorelikov.ae-release.tar.gz}"
tar -C "$ROOT" -czf "$OUT" \
  dist \
  deploy/install.sh \
  deploy/nginx-arm.gorelikov.ae.conf \
  deploy/nginx-arm.gorelikov.ae.http.conf \
  deploy/counter \
  package.json \
  README.md \
  DEPLOY.md
echo "Archive: $OUT"
ls -lh "$OUT"
