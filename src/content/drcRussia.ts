/**
 * Раздел РФ-ДРК для /business.
 * Товарооборот - оценка UN Comtrade, reporter COD, partner Russia, isReported false.
 * Цифры агрегаторов 250/280 млн не публикуются: часть из них относится к Республике Конго.
 */
export const drcRussiaAsOf = '2026-12-18'

export const drcRussiaTitle = 'РФ-ДРК'

export const drcRussiaLead =
  'Контекст для поставщика из России: оценка двусторонней торговли UN Comtrade, канал посольства и правовой контур ВТС. Гражданский ввоз и военные поставки идут разными правилами.'

export type RussiaFact = {
  kind: 'fact' | 'context'
  title: string
  text: string
  sourceLabel: string
  sourceUrl: string
}

export const drcRussiaFacts: RussiaFact[] = [
  {
    kind: 'fact',
    title: 'Импорт ДРК из России, 2024',
    text: 'UN Comtrade, reporter COD, partner Russia, flow import: 122 284 578 долларов CIF. isReported = false: ряд построен как оценка, не как прямая декларация ДРК. Масса нетто в этой выгрузке равна нулю и для расчёта цены не используется.',
    sourceLabel: 'UN Comtrade · 2024, импорт COD-RUS',
    sourceUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=M&partnerCode=643&partner2Code=0&cmdCode=TOTAL&customsCode=C00&motCode=0',
  },
  {
    kind: 'fact',
    title: 'Экспорт ДРК в Россию, 2024',
    text: 'UN Comtrade, тот же reporter и partner, flow export: 98 950 долларов FOB. isReported = false.',
    sourceLabel: 'UN Comtrade · 2024, экспорт COD-RUS',
    sourceUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=X&partnerCode=643&partner2Code=0&cmdCode=TOTAL&customsCode=C00&motCode=0',
  },
  {
    kind: 'fact',
    title: 'Оценка 2025 года',
    text: 'Импорт 108 350 840 долларов CIF, экспорт 281 898 долларов FOB. legacyEstimationFlag = 4, isReported = false. Это оценка Comtrade, не закрытый таможенный год ДРК.',
    sourceLabel: 'UN Comtrade · 2025, COD-RUS',
    sourceUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partnerCode=643&partner2Code=0&cmdCode=TOTAL&customsCode=C00&motCode=0',
  },
  {
    kind: 'fact',
    title: 'Посольство РФ в Киншасе',
    text: 'Посол - Тихазе Карл Карлович; советник-посланник - Токмаков Виктор Геннадьевич. 80 Av. de la Justice, Kinshasa-Gombe. Тел. +243 998 743 189; экстренный +243 858 271 983. E-mail ambrus_drc@mail.ru. Часы пн-пт 8:30-16:30.',
    sourceLabel: 'Посольство РФ в ДР Конго',
    sourceUrl: 'https://drc.mid.ru/ru/embassy/members/',
  },
  {
    kind: 'context',
    title: 'Военно-техническое сотрудничество',
    text: 'Действует конвенция 1999 года, ратифицированная Сенатом ДРК в 2018 году. В 2024 году правительство РФ одобрило проект нового соглашения; подписание Киншасой в открытых источниках не подтверждено. 19.11.2025 министру обороны ДРК представили российского атташе по вопросам обороны; ФИО в открытых источниках не названо. Сообщения о переговорах с Республикой Конго (Браззавиль) к ДРК не относятся.',
    sourceLabel: 'Radio Okapi, 2018; congo-actu.net, 20.11.2025',
    sourceUrl:
      'https://www.radiookapi.net/2018/06/14/actualite/securite/rdc-le-projet-de-loi-sur-la-cooperation-militaire-avec-la-russie',
  },
  {
    kind: 'context',
    title: 'Канал поставки военной продукции',
    text: 'Продукция военного назначения из России идёт через ФСВТС и Рособоронэкспорт. Частная компания напрямую такую продукцию поставлять не может. Подтверждённых контрактов Рособоронэкспорта с ДРК в 2025-2026 годах в открытых источниках нет. Гражданский ассортимент для баз требует отдельной классификации по спискам экспортного контроля.',
    sourceLabel: 'Рособоронэкспорт · статус госпосредника',
    sourceUrl: 'https://www.roe.ru/about/status/',
  },
]

export const drcRussiaNotes = [
  'Рабочие платёжные маршруты 2026 года для товара российского происхождения - банки ДРК, валюты, посредники - в открытых источниках не подтверждены.',
  'Готовность майнеров платить за российский товар зависит от комплаенса конкретной компании и из этой справки не следует.',
  'Кто выдаёт сертификат предотгрузочной инспекции с 01.01.2027 и какой порядок для отгрузок из РФ/ЕАЭС - нет данных.',
  'Допуск к тендерам Всемирного банка зависит от правил конкретной закупки.',
]
