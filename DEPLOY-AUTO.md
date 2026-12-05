# Автодеплой с GitHub (arm.gorelikov.ae)

Прод: **https://arm.gorelikov.ae/**  
Сервер: **161.104.29.220** (root SSH)  
Репозиторий: **https://github.com/aalretneam/afrika**

Скрипт `deploy/auto-deploy.sh`: `git pull` → `npm ci` → `npm run build` → `deploy/install.sh` (статика в `/var/www/arm.gorelikov.ae`, nginx, restart `arm-visit-counter`).

## 1. Один раз на сервере — клон

```sh
ssh root@161.104.29.220
```

```sh
# Node.js нужен для build и счётчика (если ещё нет)
command -v node || apt-get update && apt-get install -y nodejs npm

# клон в каталог, который ожидает auto-deploy / install
rm -rf /opt/arm.gorelikov.ae   # только если там старый tar-релиз без .git
git clone https://github.com/aalretneam/afrika.git /opt/arm.gorelikov.ae
bash /opt/arm.gorelikov.ae/deploy/auto-deploy.sh
```

Если репозиторий приватный — настройте deploy key или HTTPS-токен на сервере перед `git clone` / `git pull`.

## 2. Обновление вручную

```sh
bash /opt/arm.gorelikov.ae/deploy/auto-deploy.sh
```

## 3. Cron (каждые 5 минут)

```sh
crontab -e
```

```cron
*/5 * * * * /opt/arm.gorelikov.ae/deploy/auto-deploy.sh >> /var/log/arm-auto-deploy.log 2>&1
```

Скрипт делает `git pull --ff-only`: если коммитов нет, pull почти мгновенный; build всё равно идёт при каждом запуске. Для «только при изменениях» оберните проверкой `git fetch` + сравнение SHA.

## 4. Webhook (альтернатива cron)

На сервере — простой listener (или существующий хук), который по push на `main` вызывает:

```sh
bash /opt/arm.gorelikov.ae/deploy/auto-deploy.sh
```

GitHub → Settings → Webhooks → Payload URL вашего listener, event `push`, branch `main`.

## Проверка

```sh
curl -sI https://arm.gorelikov.ae/ | head
systemctl is-active arm-visit-counter.service
```

Ручной / одноразовый деплой через tar по-прежнему в `DEPLOY.md`.
