#!/usr/bin/env bash
# Обновление карты ВТС с git: pull → npm ci → build → install.sh
# Запускать от root на 161.104.29.220.
# Клон репозитория: /opt/arm.gorelikov.ae (корень Vite-проекта).
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/arm.gorelikov.ae}"
BRANCH="${BRANCH:-main}"
WWW_DIR="/var/www/arm.gorelikov.ae"
COUNTER_UNIT="arm-visit-counter.service"

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "ERROR: запустите от root (нужны /var/www и systemctl)"
  exit 1
fi

if [[ ! -d "$APP_DIR/.git" ]]; then
  echo "ERROR: нет git-клона в $APP_DIR"
  echo "Сначала: git clone https://github.com/aalretneam/afrika.git $APP_DIR"
  exit 1
fi

cd "$APP_DIR"

echo "==> git fetch / checkout $BRANCH / pull"
git fetch origin
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

if ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: npm не найден. Установите Node.js (apt install -y nodejs npm или nodesource)."
  exit 1
fi

echo "==> npm ci"
npm ci

echo "==> npm run build"
npm run build

if [[ ! -f "$APP_DIR/dist/index.html" ]]; then
  echo "ERROR: нет $APP_DIR/dist/index.html после build"
  exit 1
fi

INSTALL="$APP_DIR/deploy/install.sh"
if [[ -x "$INSTALL" || -f "$INSTALL" ]]; then
  echo "==> deploy/install.sh (статика + nginx + счётчик)"
  bash "$INSTALL"
else
  echo "==> install.sh отсутствует — копирую dist в $WWW_DIR"
  mkdir -p "$WWW_DIR"
  # portable: без rsync
  find "$WWW_DIR" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  cp -a "$APP_DIR/dist/." "$WWW_DIR/"
  if systemctl list-unit-files "$COUNTER_UNIT" >/dev/null 2>&1; then
    systemctl restart "$COUNTER_UNIT" || true
  fi
  if nginx -t 2>/dev/null; then
    systemctl reload nginx || true
  fi
fi

echo "OK: https://arm.gorelikov.ae/"
curl -sI "https://arm.gorelikov.ae/" | head -5 || curl -sI "http://arm.gorelikov.ae/" | head -5 || true
