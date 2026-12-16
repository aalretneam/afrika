#!/usr/bin/env bash
# Ставит только статику карты на arm.gorelikov.ae (161.104.29.220).
# Не трогает Радар, Quiz, хаб, Расписалку: чужие каталоги/сертификаты/службы.
set -euo pipefail

DOMAIN="arm.gorelikov.ae"
WWW_DIR="/var/www/arm.gorelikov.ae"
APP_DIR="/opt/arm.gorelikov.ae"
SITE_NAME="arm.gorelikov.ae"
AVAILABLE="/etc/nginx/sites-available/${SITE_NAME}"
ENABLED="/etc/nginx/sites-enabled/${SITE_NAME}"
CERT="/etc/letsencrypt/live/${DOMAIN}/fullchain.pem"
KEY="/etc/letsencrypt/live/${DOMAIN}/privkey.pem"

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "ERROR: запустите от root"
  exit 1
fi

case "$WWW_DIR" in
  /var/www/radardoma*|/var/www/raspisalka*|/var/www/gorelikov-hub*|/var/www/quiz*)
    echo "ERROR: каталог пересекается с чужим проектом"
    exit 1
    ;;
esac

require_neighbors() {
  local unit ok=1
  for unit in radardoma-panel.service radardoma-bot.service; do
    if systemctl list-unit-files "$unit" >/dev/null 2>&1; then
      if ! systemctl is-active --quiet "$unit"; then
        echo "ERROR: ${unit} не active. nginx не перезагружаю."
        systemctl is-active "$unit" || true
        ok=0
      fi
    fi
  done
  [[ "$ok" -eq 1 ]]
}

reload_nginx() {
  if ! nginx -t; then
    echo "ERROR: nginx -t не прошёл, nginx не перезагружаю."
    return 1
  fi
  if ! require_neighbors; then
    return 1
  fi
  systemctl reload nginx
  if ! require_neighbors; then
    echo "ERROR: после reload соседние службы перестали быть active."
    return 1
  fi
}

SRC_DIR="$(cd "$(dirname "$0")/.." && pwd)"
if [[ ! -f "$SRC_DIR/dist/index.html" ]]; then
  echo "ERROR: нет $SRC_DIR/dist/index.html — сначала npm run build"
  exit 1
fi

mkdir -p "$APP_DIR" "$WWW_DIR" /var/www/certbot
rsync -a --delete \
  --exclude '.git' \
  --exclude 'node_modules' \
  --exclude 'src' \
  "$SRC_DIR/dist/" "$WWW_DIR/"
# сохранить deploy рядом для повторных запусков
mkdir -p "$APP_DIR/deploy"
rsync -a "$SRC_DIR/deploy/" "$APP_DIR/deploy/"

# --- свой счётчик посещений (Node, 127.0.0.1:4317) ---
install_counter() {
  if ! command -v node >/dev/null 2>&1; then
    echo "WARN: node не найден — счётчик не установлен. apt install -y nodejs"
    return 0
  fi
  mkdir -p /var/lib/arm-visit-counter /etc/arm-visit-counter
  chown -R www-data:www-data /var/lib/arm-visit-counter /etc/arm-visit-counter
  chmod 755 /var/lib/arm-visit-counter
  chmod 700 /etc/arm-visit-counter
  # Private country packs and licences survive every release. Only the operator
  # writes here. Files created by the CLI inherit the counter's group.
  install -d -o root -g www-data -m 2750 /var/lib/arm-business{,/packs,/licenses,/accounts}
  if [[ ! -f /etc/arm-visit-counter/token ]]; then
    # токен только на сервере; смотреть: cat /etc/arm-visit-counter/token
    openssl rand -base64 24 | tr -d '/+=' | head -c 28 > /etc/arm-visit-counter/token
    echo >> /etc/arm-visit-counter/token
    chown www-data:www-data /etc/arm-visit-counter/token
    chmod 600 /etc/arm-visit-counter/token
  fi
  install -m 644 "$APP_DIR/deploy/counter/arm-visit-counter.service" \
    /etc/systemd/system/arm-visit-counter.service
  systemctl daemon-reload
  systemctl enable --now arm-visit-counter.service
  # Перезапуск только если сменился код сервера или unit. Cron каждые 5 минут
  # иначе не роняет счётчик. telegram.env в хеш не входит: после записи файла
  # нужен systemctl restart arm-visit-counter.service
  local stamp="/var/lib/arm-visit-counter/release.sha"
  local next prev=""
  next="$(sha256sum \
    "$APP_DIR/deploy/counter/server.mjs" \
    "$APP_DIR/deploy/counter/briefContact.mjs" \
    "$APP_DIR/deploy/counter/businessAuth.mjs" \
    "$APP_DIR/deploy/counter/businessAccess.mjs" \
    "$APP_DIR/deploy/counter/arm-visit-counter.service" \
    | sha256sum | awk 'NR==1{print $1}')"
  if [[ -f "$stamp" ]]; then
    prev="$(tr -d '[:space:]' < "$stamp")"
  fi
  if [[ "$next" != "$prev" ]]; then
    systemctl restart arm-visit-counter.service || true
  fi
  if systemctl is-active --quiet arm-visit-counter.service; then
    if [[ "$next" != "$prev" ]]; then
      printf '%s\n' "$next" > "$stamp"
    fi
    echo "Счётчик: active (токен статистики: cat /etc/arm-visit-counter/token)"
  else
    echo "WARN: arm-visit-counter не active — проверьте journalctl -u arm-visit-counter"
  fi
}
install_counter

ensure_le_snippets() {
  mkdir -p /etc/letsencrypt
  if [[ ! -f /etc/letsencrypt/options-ssl-nginx.conf ]]; then
    cat > /etc/letsencrypt/options-ssl-nginx.conf <<'EOF'
ssl_session_cache shared:le_nginx_SSL:10m;
ssl_session_timeout 1440m;
ssl_session_tickets off;
ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers off;
EOF
  fi
  if [[ ! -f /etc/letsencrypt/ssl-dhparams.pem ]]; then
    local stock="/usr/lib/python3/dist-packages/certbot/ssl-dhparams.pem"
    if [[ -f "$stock" ]]; then
      cp "$stock" /etc/letsencrypt/ssl-dhparams.pem
    else
      openssl dhparam -out /etc/letsencrypt/ssl-dhparams.pem 2048
    fi
  fi
}

write_site() {
  if [[ -f "$CERT" && -f "$KEY" ]]; then
    ensure_le_snippets
    sed -e "s|__SSL_CERT__|${CERT}|g" -e "s|__SSL_KEY__|${KEY}|g" \
      "$APP_DIR/deploy/nginx-arm.gorelikov.ae.conf" > "$AVAILABLE"
  else
    cp "$APP_DIR/deploy/nginx-arm.gorelikov.ae.http.conf" "$AVAILABLE"
  fi
  ln -sfn "$AVAILABLE" "$ENABLED"
}

prev="$(mktemp)"
if [[ -f "$AVAILABLE" ]]; then cp "$AVAILABLE" "$prev"; else : > "$prev"; fi
had_link=0
[[ -e "$ENABLED" || -L "$ENABLED" ]] && had_link=1

rollback_site() {
  if [[ -s "$prev" ]]; then cp "$prev" "$AVAILABLE"; else rm -f "$AVAILABLE"; fi
  if [[ "$had_link" -eq 0 ]]; then rm -f "$ENABLED"; fi
  nginx -t || true
}

write_site
if ! nginx -t; then
  echo "ERROR: nginx -t не прошёл, конфиг arm откатываю."
  rollback_site
  exit 1
fi
if ! reload_nginx; then
  echo "ERROR: nginx не перезагружен, файл arm убираю."
  rollback_site || true
  exit 1
fi
cp "$AVAILABLE" "$prev"
had_link=1

if [[ ! -f "$CERT" || ! -f "$KEY" ]]; then
  if ! command -v certbot >/dev/null 2>&1; then
    echo "certbot не установлен — сайт пока на http://${DOMAIN}/"
  else
    certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" \
      --cert-name "$DOMAIN" --keep-until-expiring \
      --non-interactive --agree-tos -m artem@gorelikov.ae \
      --deploy-hook "nginx -t && systemctl reload nginx" || {
        echo "Сертификат не выпущен. Карта отвечает по http://${DOMAIN}/"
        exit 0
      }
    write_site
    if ! nginx -t; then
      echo "ERROR: nginx -t не прошёл после сертификата, откатываю vhost."
      rollback_site
      exit 1
    fi
    if ! reload_nginx; then
      echo "ERROR: nginx не перезагружен после сертификата, откатываю vhost."
      rollback_site
      exit 1
    fi
  fi
fi

echo "Карта ВТС: https://${DOMAIN}/"
echo "Секрет для доступа к статистике остаётся в /etc/arm-visit-counter/token"
curl -sI "https://${DOMAIN}/" | head -5 || curl -sI "http://${DOMAIN}/" | head -5 || true
