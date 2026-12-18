/**
 * Раздел РФ-Намибия для /business.
 * Товарооборот Comtrade - оценка UN Comtrade, reporter NAM, partner Russia, isReported false.
 * Цифры правительства РФ 11,7 и 18,4 млн долларов - отдельный ряд, не Comtrade.
 */
export const namRussiaAsOf = '2026-12-18'

export const namRussiaTitle = 'РФ-Намибия'

export const namRussiaLead =
  'Контекст для поставщика из России: два разных ряда двусторонней торговли, канал посольства и правовой контур ВТС. Гражданский ввоз и военные поставки идут разными правилами.'

export type RussiaFact = {
  kind: 'fact' | 'context'
  title: string
  text: string
  sourceLabel: string
  sourceUrl: string
}

export const namRussiaFacts: RussiaFact[] = [
  {
    kind: 'fact',
    title: 'Импорт Намибии из России, 2024',
    text: 'UN Comtrade, reporter 516, partner Russia, flow import: 26 447 903,01 доллара CIF. isReported = false: ряд построен как оценка, не как прямая декларация Намибии. Масса нетто в этой выгрузке равна нулю и для расчёта цены не используется.',
    sourceLabel: 'UN Comtrade · 2024, импорт NAM-RUS',
    sourceUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=M&partnerCode=643&partner2Code=0&cmdCode=TOTAL&customsCode=C00&motCode=0',
  },
  {
    kind: 'fact',
    title: 'Экспорт Намибии в Россию, 2024',
    text: 'UN Comtrade, тот же reporter и partner, flow export: 5 608 953,476 доллара FOB. isReported = false.',
    sourceLabel: 'UN Comtrade · 2024, экспорт NAM-RUS',
    sourceUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=X&partnerCode=643&partner2Code=0&cmdCode=TOTAL&customsCode=C00&motCode=0',
  },
  {
    kind: 'fact',
    title: 'Оценка Comtrade за 2025 год',
    text: 'Импорт 37 989 357,955 доллара CIF, экспорт 3 677 965,658 доллара FOB. isReported = false. Это оценка Comtrade, не закрытый таможенный год Намибии.',
    sourceLabel: 'UN Comtrade · 2025, NAM-RUS',
    sourceUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partnerCode=643&partner2Code=0&cmdCode=TOTAL&customsCode=C00&motCode=0',
  },
  {
    kind: 'fact',
    title: 'Товарооборот по данным правительства РФ',
    text: 'Правительство РФ 16.03.2026 назвало товарооборот 11,7 млн долларов за 2024 год и 18,4 млн долларов за 2025 год. Это другой охват, чем оценка Comtrade. Ряды не складывают и один другим не заменяют.',
    sourceLabel: 'Правительство РФ, 16.03.2026',
    sourceUrl: 'http://government.ru/en/news/58091/',
  },
  {
    kind: 'fact',
    title: 'Посольство РФ в Виндхуке',
    text: 'Посол - Дмитрий Лобач. Адрес, телефон и часы приёма на дату среза в открытой карточке посольства отдельно не сверены.',
    sourceLabel: 'Посольство РФ в Намибии, интервью 14.02.2025',
    sourceUrl:
      'https://namibia.mid.ru/en/press_center/news/exclusive_interview_with_h_e_mr_dmitry_lobach_ambassador_extraordinary_and_14_02_25/',
  },
  {
    kind: 'context',
    title: 'Проект Wings',
    text: 'Headspring Investments, структура Росатома, ведёт урановый проект в Омахеке. Посол 14.02.2025 назвал стоимость 0,5 млрд долларов и цель 3 тыс. т урана в год. Полевые работы останавливали в 2021 году после отзыва разрешений. Парламентский комитет в марте 2025 года рекомендовал продолжить разведку. Добыча на дату среза не подтверждена.',
    sourceLabel: 'World Nuclear News, 25.03.2025',
    sourceUrl: 'https://world-nuclear-news.org/articles/namibian-parliament-makes-uranium-exploration-recommendation',
  },
  {
    kind: 'context',
    title: 'Канал поставки военной продукции',
    text: 'Продукция военного назначения из России идёт через ФСВТС и Рособоронэкспорт. Частная компания напрямую такую продукцию поставлять не может. Подтверждённых контрактов Рособоронэкспорта с Намибией в 2025-2026 годах в открытых источниках нет. Гражданский ассортимент требует отдельной классификации по спискам экспортного контроля.',
    sourceLabel: 'Рособоронэкспорт · статус госпосредника',
    sourceUrl: 'https://www.roe.ru/about/status/',
  },
]

export const namRussiaNotes = [
  'Рабочие платёжные маршруты 2026 года для товара российского происхождения - банки Намибии, валюты, посредники - в открытых источниках не подтверждены.',
  'Ставки пошлины по пяти гражданским нишам на дату среза не сняты.',
  'Имя и прямой контакт российского атташе по вопросам обороны в Виндхуке в открытых источниках не найдены.',
  'Кто подписывает сертификат конечного пользователя Намибии - нет данных.',
]
