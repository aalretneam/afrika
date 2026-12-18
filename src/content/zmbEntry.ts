/**
 * Общая механика ввоза и коридоры. Срез досье 17.12.2026.
 * Факты отделены от того, что нужно подтверждать на дату сделки.
 */
export type EntryStep = {
  title: string
  detail: string
}

export type CorridorRow = {
  corridor: string
  port: string
  border: string
  note: string
}

export const zmbEntryAsOf = '2026-12-17'

export const zmbEntryLead =
  'Ниже - общие правила ввоза и основные коридоры. Ставки пошлины, обязательность CoC и льготы зависят от кода HS и даты оформления: их нужно сверять в тарифе ZRA и у ZCSA перед сделкой.'

export const zmbEntrySteps: EntryStep[] = [
  {
    title: 'Регистрация и брокер',
    detail:
      'Импортёру нужен ZRA TPIN. Для партий от US$2 000 обязателен лицензированный таможенный брокер (clearing agent). Декларация SAD/CE20 подаётся электронно в ASYCUDA World с инвойсом, транспортным документом, упаковочным листом и разрешениями.',
  },
  {
    title: 'Пошлины и НДС',
    detail:
      'Таможенная стоимость - CIF в квачах. Пошлина 0-40% в зависимости от кода HS. Импортный НДС 16% начисляется на CIF + пошлину + акциз. Сельхозтехника, включая ирригационную, как правило, ввозится без пошлины, но НДС может взиматься, если нет отдельного освобождения.',
  },
  {
    title: 'Стандарты',
    detail:
      'Для товаров под обязательными стандартами ZCSA нужна оценка соответствия до или при ввозе; ZCSA может очистить партию заранее. Для регулируемых товаров - сертификат соответствия (CoC) на каждую партию через уполномоченного провайдера (например, Bureau Veritas Verigates). ZABS - испытания и добровольная сертификация.',
  },
  {
    title: 'Госзакупки',
    detail:
      'Регистрация в ZPPA e-GP: сертификат PACRA, ZRA TPIN, e-mail, сбор K300 - нужен местный юрлицо или партнёр.',
  },
]

export const zmbCorridors: CorridorRow[] = [
  {
    corridor: 'Дар-эс-Салам (Танзания)',
    port: 'Дар-эс-Салам',
    border: 'Наконде / Тундума; железная дорога TAZARA',
    note: 'Основной северный маршрут',
  },
  {
    corridor: 'Север-Юг',
    port: 'Дурбан (ЮАР)',
    border: 'Чирунду (Зимбабве); Казунгула (Ботсвана)',
    note: 'Главный южный маршрут; на Чирунду и Казунгуле очереди',
  },
  {
    corridor: 'Уолфиш-Бей (Намибия)',
    port: 'Уолфиш-Бей',
    border: 'Через Намибию',
    note: 'Западный маршрут',
  },
  {
    corridor: 'Бейра (Мозамбик)',
    port: 'Бейра',
    border: 'Через Мозамбик',
    note: 'Восточный маршрут',
  },
  {
    corridor: 'Касумбалеса',
    port: '—',
    border: 'Граница с ДРК',
    note: 'Торговля Замбия-ДРК, не морской вход; очереди',
  },
]

export const zmbEntrySources = [
  {
    label: 'ZRA · Importation of Goods',
    url: 'https://www.zra.org.zm/importation-of-goods/',
  },
  {
    label: 'ZCSA · Import Quality Monitoring',
    url: 'https://www.zcsa.org.zm/',
  },
  {
    label: 'Bureau Veritas Verigates · FAQ',
    url: 'https://verigates.bureauveritas.com/',
  },
  {
    label: 'U.S. Commercial Guide · Zambia',
    url: 'https://www.trade.gov/country-commercial-guides/zambia-market-overview',
  },
  {
    label: 'ZPPA · FAQ',
    url: 'https://www.zppa.org.zm/faq',
  },
]
