# Деплой карты ВТС на arm.gorelikov.ae

Прод: **https://arm.gorelikov.ae/**  
Сервер (Reg.ru / Ubuntu): **161.104.29.220** — тот же, где хаб, Радар, Quiz, Расписалка.  
Стек: статика Vite (`dist/`) + nginx + **свой** мини-счётчик на Node (`127.0.0.1:4317`, systemd `arm-visit-counter`).

Из среды облачного агента SSH к `161.104.29.220` недоступен (таймаут). Выкладку делает владелец из **обычного Терминала Mac** (пароль/ключ SSH), как Quiz и хаб.

## Свой счётчик посещений (не Яндекс)

`install.sh` поднимает службу `arm-visit-counter.service`. Фронт шлёт хит на `/api/visit`; в футере — публичные итоги.

**Как смотреть (лучше всего):**

```sh
ssh root@161.104.29.220 'cat /etc/arm-visit-counter/token'
# откройте в браузере:
# https://arm.gorelikov.ae/stats/?token=ТОКЕН
# JSON: https://arm.gorelikov.ae/api/stats?token=ТОКЕН
```

На странице: всего / уник. / по дням / страницы / рефереры / открытия стран в панели. Токен не светить публично.

Данные: `/var/lib/arm-visit-counter/data.json`.

## Заявка на аналитику (Telegram)

Кнопка «Заявка на аналитику» шлёт текст формы в группу через Bot API. Токен и chat id только в env процесса `arm-visit-counter`. В репозиторий, в клиентский бандл и в лог их не писать.

Файл на VPS, без кавычек и без `export`. Токен и chat id обязательны. На этом VPS исходящий Bot API часто недоступен напрямую — добавьте SOCKS-туннель (локальный SSH `-D`), как для проверки `curl -x socks5h://127.0.0.1:1080`:

```
TELEGRAM_BOT_TOKEN=ВСТАВЬТЕ_ТОКЕН
TELEGRAM_CHAT_ID=ВСТАВЬТЕ_CHAT_ID
TELEGRAM_SOCKS=socks5h://127.0.0.1:1080
```

```sh
install -d -m 700 /etc/arm-visit-counter
umask 077
printf '%s\n' \
  'TELEGRAM_BOT_TOKEN=ВСТАВЬТЕ_ТОКЕН' \
  'TELEGRAM_CHAT_ID=ВСТАВЬТЕ_CHAT_ID' \
  'TELEGRAM_SOCKS=socks5h://127.0.0.1:1080' \
  > /etc/arm-visit-counter/telegram.env
chmod 600 /etc/arm-visit-counter/telegram.env
chown root:root /etc/arm-visit-counter/telegram.env
systemctl daemon-reload
systemctl restart arm-visit-counter.service
```

Если `telegram.env` уже есть — только дописать SOCKS и перезапустить (токен в чат не копировать):

```sh
grep -q '^TELEGRAM_SOCKS=' /etc/arm-visit-counter/telegram.env \
  || printf '%s\n' 'TELEGRAM_SOCKS=socks5h://127.0.0.1:1080' >> /etc/arm-visit-counter/telegram.env
chmod 600 /etc/arm-visit-counter/telegram.env
systemctl restart arm-visit-counter.service
journalctl -u arm-visit-counter.service -n 20 --no-pager | grep telegram
# ожидайте: telegram analytics: configured; socks=on
```

`TELEGRAM_SOCKS` опционален (`socks5h://` или `socks5://`). Без него счётчик ходит на `api.telegram.org` напрямую через Node `https`. **С SOCKS** отправка идёт тем же путём, что рабочий `curl -x …` на VPS (`send=curl-socks` в journal при старте). Нужен бинарник `curl` у `www-data`. `CHAT_ID` группы — целое число, часто с минусом (`-100...`). Пока файла нет или токен/chat пустые, форма показывает «Сервер не настроен» и не рисует успех.

После `git pull` / auto-deploy обязательно убедиться, что крутится новый `server.mjs` (в journal: `send=curl-socks`), иначе один `systemctl restart` без pull оставляет старый код.

Nginx проксирует `GET /api/brief-ticket` и `POST /api/brief-request` (и устаревший `/api/analytics-request`) на `127.0.0.1:4317` (тот же `arm-visit-counter`). Путь без слова `analytics`: иначе блокировщики рекламы часто рвут `fetch` в браузере («Не удалось связаться с сервером»). Отдельный процесс не нужен. `install.sh` перезапускает службу, если изменились `deploy/counter/server.mjs`, `briefContact.mjs` или unit-файл; vhost nginx (включая `brief-ticket`) обновляется при каждом install. После правки `telegram.env` рестарт обязателен: cron сам его не делает.

**Контакт:** нужен хотя бы один рабочий канал - телефон (10-15 цифр), Telegram (`@username` / `t.me/…`) или email. Поле email отдельное; email в «Телефон или Telegram» тоже принимается. Мусор и пустые поля сервер отклоняет (`error=contact` / `invalid`).

**Антибот (без капчи и без секретов в клиенте):** honeypot `website` (скрытое поле; при заполнении ответ `ok` без Telegram), одноразовый ticket с HMAC и мин. временем заполнения (~2.5 с, `GET /api/brief-ticket`), лимит 8 заявок / 10 мин с IP, проверка `Origin` если заголовок есть (разрешены `https://arm.gorelikov.ae` и локальный Vite). Токены Telegram по-прежнему только в `telegram.env`.

После деплоя формы/антибота:

```sh
# nginx должен знать brief-ticket (install.sh копирует vhost)
curl -sS -o /dev/null -w '%{http_code}\n' https://arm.gorelikov.ae/api/brief-ticket
# ожидайте 200 и JSON { ok:true, ticket:"…" }

# заявка без ticket → 400 error=ticket (не шлёт в Telegram)
curl -sS -X POST https://arm.gorelikov.ae/api/brief-request \
  -H 'Content-Type: application/json' \
  -d '{"name":"T","contact":"+79991234567","country":"T","need":"test no ticket"}'
```

Сообщения формы (клиент):

| Текст | Когда |
| --- | --- |
| «Сервер не настроен…» | HTTP JSON `error=not_configured` |
| «Укажите телефон, Telegram…» / «Проверьте контакт…» | Нет валидного канала связи (`contact` / `invalid`) |
| «Сессия формы устарела…» | `error=ticket` (нет/просрочен/повтор) |
| «Слишком много заявок…» | `error=rate_limited` |
| «Не удалось отправить заявку…» | Ответ сервера есть, но не успех (`telegram_failed` и др.) |
| «Не удалось связаться с сервером…» | `fetch` бросил исключение (сеть, adblock, SSL) |
| «Сервер не ответил вовремя…» | `AbortSignal.timeout` (30 с) |

## 0. DNS (один раз)

В панели Reg.ru для зоны `gorelikov.ae`:

| Тип | Имя | Значение |
|---|---|---|
| A | `arm` | `161.104.29.220` |

Пока запись не указывает на сервер, certbot не выпустит сертификат.

## 1. На Mac — сборка и загрузка

Локальная копия (или свежий zip из Project store):

```sh
cd "/Users/artem/Documents/Artem/cursor all topics/DRC/africa-defense-map"
# если внутри вложенная папка africa-defense-map — зайдите в неё (где package.json)
npm install
bash deploy/package-release.sh /tmp/arm.gorelikov.ae-release.tar.gz

scp /tmp/arm.gorelikov.ae-release.tar.gz root@161.104.29.220:/tmp/
scp deploy/install.sh root@161.104.29.220:/tmp/arm-install.sh
```

## 2. На сервере (ssh root@161.104.29.220)

```sh
mkdir -p /opt/arm.gorelikov.ae
tar -C /opt/arm.gorelikov.ae -xzf /tmp/arm.gorelikov.ae-release.tar.gz
bash /opt/arm.gorelikov.ae/deploy/install.sh
# или: bash /tmp/arm-install.sh  — если скрипт скопирован отдельно,
#      но он ожидает dist рядом: лучше запускать из /opt/.../deploy/install.sh
```

Скрипт:

- кладёт статику только в `/var/www/arm.gorelikov.ae`;
- пишет vhost только `arm.gorelikov.ae`;
- перед `reload nginx` проверяет, что `radardoma-panel` / `radardoma-bot` active;
- выпускает LE-сертификат на имя `arm.gorelikov.ae` (webroot `/var/www/certbot`);
- **не** трогает конфиги/каталоги хаба, Quiz, Радара, Расписалки.

## 3. Проверка

```sh
curl -sI https://arm.gorelikov.ae/ | head
curl -sI https://quiz.gorelikov.ae/ | head
curl -sI https://gorelikov.ae/ | head
curl -sI https://radardoma.ru/ | head
```

В браузере: карта, hover по ДРК, клик — панель с потребностями/каналами/красными флагами.

## Обновление контента

Повторить п.1–2. `install.sh` с `--delete` обновляет только `/var/www/arm.gorelikov.ae`.

## Границы

| Путь | Назначение |
|---|---|
| `/var/www/arm.gorelikov.ae` | Публичная статика |
| `/opt/arm.gorelikov.ae` | Копия dist + deploy-скрипты |
| `/var/lib/arm-visit-counter` | Данные своего счётчика |
| `/etc/arm-visit-counter/token` | Секрет для /stats/ |
| `/etc/nginx/sites-*/arm.gorelikov.ae` | Только этот поддомен |
| `/etc/letsencrypt/live/arm.gorelikov.ae` | Свой сертификат |

Не трогать: `/var/www/gorelikov-hub`, `/var/www/raspisalka.ru`, `/opt/quiz.gorelikov.ae`, `/opt/radardoma*`, их systemd и сертификаты.
