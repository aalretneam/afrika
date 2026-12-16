# Африка · карта ВТС и обороны

Интерактивная карта военных расходов, поставщиков и соглашений. Фокус — **ДР Конго** (данные из справок проекта + SIPRI/ООН/WITS).

Stack: Vite + React + TypeScript. Без БД; правки — в `src/data/countries.json`.

## Бизнес-возможности

Пилот по Замбии открывается по пути `/business?country=ZMB`. В нём можно сравнить импорт, проекты, прибыль от поставки и окупаемость актива. [Методика, примеры и проверки](docs/business-pilot.md) · [Вход, лицензии и закрытые выпуски](docs/business-access.md).

## Локально

```bash
npm install
npm run dev
```

Откройте http://127.0.0.1:5173

## Прод

Домен: **https://arm.gorelikov.ae/** на сервере `161.104.29.220` (рядом с Quiz/хабом).  
Инструкция: [DEPLOY.md](DEPLOY.md).

## Данные и вкладки

Вкладки панели: **Социоэкономика** · **Торговля** · **ВТС** · **Энергетика** · **АПК** · **Транспорт**. Карточка в `src/data/countries.json` (`socioeconomics`, `energy`, `agriculture`, `logistics`). ДРК — фокус; вкладка без выбора открывает ДРК. Где цифр нет — «нет данных». Подробная справка — с SVG-графиками (print/PDF).

### Обновление открытых рядов (WDI)

Скрипт тянет World Bank Indicators API (без ключа): `MS.MIL.XPND.CD`, `EG.ELC.ACCS.ZS`, `NY.GDP.PETR.RT.ZS`. Обновляет только числовые поля с WDI `sourceUrl` / asOf; qualitative (facts narratives, needs, channels, summary…) не трогает. Лог diff → `scripts/logs/`.

```bash
npm run refresh:dry      # покрытие ISO + diff, без записи
npm run refresh:apply    # запись в src/data/countries.json при наличии изменений
npm run sync-data        # обновить public/data dumps после apply
```

Нефтяная добыча в баррелях через EIA требует API key — в refresh используется keyless ряд **oil rents % GDP** (`NY.GDP.PETR.RT.ZS`).

Статический dump API: `/data/countries.json`, `/data/changelog.json`, `/data/meta.json` (см. секцию API / Data на сайте).

## Счётчик (свой, не Яндекс)

Фронт → `/api/visit`. Полная статистика: `https://arm.gorelikov.ae/stats/?token=…`  
Токен на VPS: `cat /etc/arm-visit-counter/token` (см. DEPLOY.md).

Кнопка «Заявка на аналитику» шлёт форму в Telegram. `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` и при необходимости `TELEGRAM_SOCKS` (SOCKS5h до Bot API) задаются только на сервере, см. DEPLOY.md.
