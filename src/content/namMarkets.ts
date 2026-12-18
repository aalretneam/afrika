// Source: UN Comtrade preview. Импорт, reporter 516, HS 2022, classification H6.
// isReported = false: ряд построен как оценка Comtrade, не как закрытая декларация Намибии.
// Доли и HHI относятся ко всем статистическим партнёрам 2025 года. В списке три ведущие строки.
import type { CivilMarket } from './zmbMarkets'

export const namMarkets: CivilMarket[] = [
  {
    hs: '401110',
    name: 'Шины для легковых автомобилей',
    sector: 'Автотовары',
    series: [
      { year: 2024, usd: 25069335.607, kg: 6604833.277, estimated: false },
      { year: 2025, usd: 26665878.788, kg: 21993348.443, estimated: false },
    ],
    partners: [
      { name: 'ЮАР', share: 30.83 },
      { name: 'неуточнённые территории', share: 22.66 },
      { name: 'Китай', share: 22.29 },
    ],
    supplierCount: 39,
    hhi: 2032,
    note: 'Учтены новые пневматические шины для легковых автомобилей. Стоимость зависит от типоразмера и марки. В числе партнёров есть отдельная строка неуточнённых территорий. В 2025 году заявленная масса выросла более чем втрое при слабом росте стоимости. Проверьте единицы до оценки цены. isReported = false.',
    check: 'Сверьте продажи дилеров по типоразмерам, сезонность, гарантийные расходы и скорость оборота запасов.',
    buyers:
      'Прямые контакты шинных дистрибьюторов Намибии в открытых источниках на дату среза не собраны. Крупный канал ввоза по оценке Comtrade - ЮАР.',
    url: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500',
    partnerUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500',
    seriesUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500',
  },
  {
    hs: '841370',
    name: 'Центробежные насосы',
    sector: 'Водоснабжение',
    series: [
      { year: 2024, usd: 11536825.611, kg: 405410.61, estimated: false },
      { year: 2025, usd: 11930157.808, kg: 555778.177, estimated: false },
    ],
    partners: [
      { name: 'ЮАР', share: 54.79 },
      { name: 'Мексика', share: 11.15 },
      { name: 'Китай', share: 7.85 },
    ],
    supplierCount: 33,
    hhi: 3251,
    note: 'В один код попадают насосы разной производительности для нескольких отраслей. isReported = false.',
    check: 'Уточните требуемые расход и напор, наличие местного сервиса и годовые затраты на электроэнергию.',
    buyers:
      'NamWater - национальный водоканал. NamPower и рудники Эронго и Карас также покупают насосное оборудование. Объёмы закупок каждого заказчика в открытых источниках не найдены.',
    url: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500',
    partnerUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500',
    seriesUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500',
  },
  {
    hs: '842121',
    name: 'Фильтрация и очистка воды',
    sector: 'Водоснабжение',
    series: [
      { year: 2024, usd: 6352327.53, kg: 374306.405, estimated: false },
      { year: 2025, usd: 4722902.181, kg: 314994.98, estimated: false },
    ],
    partners: [
      { name: 'ЮАР', share: 65.18 },
      { name: 'Нидерланды', share: 10.19 },
      { name: 'Китай', share: 6.97 },
    ],
    supplierCount: 44,
    hhi: 4426,
    note: 'Включены бытовые и промышленные установки разной производительности. isReported = false.',
    check: 'Запросите анализ исходной воды, расход в кубометрах и цену замены фильтрующих материалов.',
    buyers:
      'NamWater и муниципалитеты. Для рудников Эронго очистка воды связана с оборотным водоснабжением. Прямые контакты закупок в открытых источниках не найдены.',
    url: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500',
    partnerUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500',
    seriesUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500',
  },
  {
    hs: '841850',
    name: 'Холодильные витрины и шкафы',
    sector: 'Холодовая цепь',
    series: [
      { year: 2024, usd: 5532497.717, kg: 710695.603, estimated: false },
      { year: 2025, usd: 4345521.278, kg: 725822.638, estimated: false },
    ],
    partners: [
      { name: 'ЮАР', share: 72.27 },
      { name: 'Австрия', share: 11.64 },
      { name: 'Китай', share: 6.93 },
    ],
    supplierCount: 18,
    hhi: 5426,
    note: 'Торговое оборудование со встроенным охлаждением или заморозкой. Холодильные склады учитываются отдельно. isReported = false.',
    check: 'Сопоставьте энергопотребление витрин и стоимость сервиса с оборотом охлаждённой продукции в магазине.',
    buyers:
      'Розничные сети Виндхука и рыбопереработка Уолфиш-Бея. Имена и контакты отделов закупок сетей в открытых источниках на дату среза не подтверждены.',
    url: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500',
    partnerUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500',
    seriesUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500',
  },
  {
    hs: '843780',
    name: 'Мукомольное и крупяное оборудование',
    sector: 'Переработка',
    series: [
      { year: 2024, usd: 1307641.899, kg: 199980.94, estimated: false },
      { year: 2025, usd: 1116314.77, kg: 211621.874, estimated: false },
    ],
    partners: [
      { name: 'ЮАР', share: 49.74 },
      { name: 'Германия', share: 28.7 },
      { name: 'Китай', share: 19.32 },
    ],
    supplierCount: 9,
    hhi: 3674,
    note: 'Код охватывает оборудование для помола и обработки зерна и сухих бобовых. Крупная установка может изменить итог года. isReported = false.',
    check: 'Уточните фактическую загрузку мельниц, доступность зерна и объём законтрактованного сбыта муки.',
    buyers:
      'Мукомольные предприятия Намибии в открытых источниках на дату среза поимённо с контактами закупок не установлены.',
    url: 'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500',
    partnerUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=516&flowCode=M&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500',
    seriesUrl:
      'https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=516&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500',
  },
]
