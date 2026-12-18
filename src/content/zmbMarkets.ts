// Source: UN Comtrade. Импорт CIF в текущих USD, HS 2022. См. scripts/build-zmb-markets.py.
// Доли и HHI относятся ко всем статистическим партнёрам последнего года, включая прочие территории.
// В списке показаны только три ведущие страны. estimated относится к массе нетто, kg = null при отсутствии.
export type CivilMarket = {
  hs: string
  name: string
  sector: string
  series: { year: number; usd: number; kg: number | null; estimated: boolean }[]
  partners: { name: string; share: number }[]
  supplierCount: number | null
  hhi: number | null
  note: string
  check: string
  /** Открытые покупатели / дистрибьюторы по нише (досье B2B). */
  buyers?: string
  url: string
  partnerUrl: string
  seriesUrl?: string
}

export const zmbMarkets: CivilMarket[] = [
  {
    "hs": "340250",
    "name": "Моющие средства в розничной упаковке",
    "sector": "Бытовая химия",
    "series": [
      {
        "year": 2022,
        "usd": 13362991.916,
        "kg": 12106046.23,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 13211750.074,
        "kg": 12013489.49,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 13825886.062,
        "kg": 12764844.79,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 12055903.552,
        "kg": 11320693.252,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "ЮАР",
        "share": 94.57
      },
      {
        "name": "Танзания",
        "share": 1.77
      },
      {
        "name": "Кения",
        "share": 1.72
      }
    ],
    "supplierCount": 15,
    "hhi": 8952,
    "note": "Код объединяет несколько видов средств для стирки, мытья и чистки в розничной упаковке.",
    "check": "Сравните цену одной дозы с местными марками и запросите у сети продажи по видам упаковки.",
    "buyers": "Trade Kings Group",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=340250&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=340250&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=340250&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "841850",
    "name": "Холодильные витрины и шкафы",
    "sector": "Холодовая цепь",
    "series": [
      {
        "year": 2022,
        "usd": 4542725.009,
        "kg": 832599.96,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 3807916.954,
        "kg": 726267.03,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 6946015.175,
        "kg": 1170115.32,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 4541547.355,
        "kg": 641092.716,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "ЮАР",
        "share": 68.99
      },
      {
        "name": "Китай",
        "share": 8.25
      },
      {
        "name": "Португалия",
        "share": 6.23
      }
    ],
    "supplierCount": 16,
    "hhi": 4916,
    "note": "Торговое оборудование со встроенным охлаждением или заморозкой. Холодильные склады учитываются отдельно.",
    "check": "Сопоставьте энергопотребление витрин и стоимость сервиса с оборотом охлаждённой продукции в магазине.",
    "buyers": "Zambeef Products Plc; Lactalis Zambia; Zambian Breweries; Kaylite Zambia",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "841370",
    "name": "Центробежные насосы",
    "sector": "Водоснабжение",
    "series": [
      {
        "year": 2022,
        "usd": 24647291.71,
        "kg": 2063334.48,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 26189044.195,
        "kg": 2128764.229,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 36037856.118,
        "kg": 3147139.824,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 33132263.982,
        "kg": 29704774.785,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Китай",
        "share": 28.51
      },
      {
        "name": "ЮАР",
        "share": 28.12
      },
      {
        "name": "Швеция",
        "share": 10.09
      }
    ],
    "supplierCount": 39,
    "hhi": 1829,
    "note": "В один код попадают насосы разной производительности для нескольких отраслей. В 2025 году заявленная масса выросла почти в 10 раз при снижении стоимости. Проверьте единицы до оценки цены.",
    "check": "Уточните требуемые расход и напор, наличие местного сервиса и годовые затраты на электроэнергию.",
    "buyers": "First Quantum Minerals; Barrick Lumwana Mining Company; Mopani Copper Mines Plc; Konkola Copper Mines; Davis & Shirtliff Zambia; Lusaka Water Supply and Sanitation Company; Kafubu Water and Sanitation Company; Zambian Irritech Ltd; Zambia Sugar Plc",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "842121",
    "name": "Фильтрация и очистка воды",
    "sector": "Водоснабжение",
    "series": [
      {
        "year": 2022,
        "usd": 9495891.585,
        "kg": 851013.538,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 2918282.411,
        "kg": 501132.927,
        "estimated": true
      },
      {
        "year": 2024,
        "usd": 4575384.324,
        "kg": 618536.262,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 5667342.616,
        "kg": 794435.322,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "ЮАР",
        "share": 43.45
      },
      {
        "name": "Китай",
        "share": 21.28
      },
      {
        "name": "Индия",
        "share": 21.03
      }
    ],
    "supplierCount": 38,
    "hhi": 2823,
    "note": "Включены бытовые и промышленные установки разной производительности.",
    "check": "Запросите анализ исходной воды, расход в кубометрах и цену замены фильтрующих материалов.",
    "buyers": "First Quantum Minerals; Barrick Lumwana Mining Company; Konkola Copper Mines; Davis & Shirtliff Zambia; Lusaka Water Supply and Sanitation Company; Kafubu Water and Sanitation Company",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "842482",
    "name": "Оборудование для полива и разбрызгивания",
    "sector": "Сельское хозяйство",
    "series": [
      {
        "year": 2022,
        "usd": 4384965.649,
        "kg": 900168.51,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 4402457.543,
        "kg": 1089375.39,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 6165694.638,
        "kg": 1802984.44,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 8633674.624,
        "kg": 2640645.023,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Китай",
        "share": 34.79
      },
      {
        "name": "ЮАР",
        "share": 27.38
      },
      {
        "name": "Индия",
        "share": 12.37
      }
    ],
    "supplierCount": 20,
    "hhi": 2280,
    "note": "Категория охватывает сельскохозяйственные и садоводческие устройства разного назначения.",
    "check": "Сверьте площадь полива, сезонную доступность воды и затраты на подачу воды на гектар.",
    "buyers": "Davis & Shirtliff Zambia; AFGRI Equipment Zambia; Zambian Irritech Ltd; Zambia Sugar Plc",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842482&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=842482&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842482&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "843351",
    "name": "Зерноуборочные комбайны",
    "sector": "Сельское хозяйство",
    "series": [
      {
        "year": 2022,
        "usd": 2880356.488,
        "kg": 302979.4,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 4538973.811,
        "kg": 492788.68,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 2173185.762,
        "kg": 221419.6,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 5011685.371,
        "kg": 477842.987,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "ЮАР",
        "share": 46.1
      },
      {
        "name": "Индия",
        "share": 19.99
      },
      {
        "name": "США",
        "share": 19.0
      }
    ],
    "supplierCount": 6,
    "hhi": 3052,
    "note": "Даже несколько крупных закупок меняют годовой итог. Масса техники не отражает число машин.",
    "check": "Подтвердите площадь под уборку по договорам, сроки сезона и стоимость простоя перед расчётом аренды.",
    "buyers": "AFGRI Equipment Zambia",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843351&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=843351&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843351&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "843710",
    "name": "Очистка и сортировка зерна и семян",
    "sector": "Переработка",
    "series": [
      {
        "year": 2022,
        "usd": 1437300.252,
        "kg": 159982.26,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 7972488.944,
        "kg": 590680.302,
        "estimated": true
      },
      {
        "year": 2024,
        "usd": 3235246.114,
        "kg": 413189.51,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 1841041.246,
        "kg": 231595.48,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "ЮАР",
        "share": 48.86
      },
      {
        "name": "Индия",
        "share": 15.59
      },
      {
        "name": "Китай",
        "share": 15.59
      }
    ],
    "supplierCount": 12,
    "hhi": 3038,
    "note": "Включены машины для очистки, сортировки и калибровки семян, зерна и сухих бобовых.",
    "check": "Сверьте загрузку сортировочной линии по месяцам и премию за качество в договорах с покупателями.",
    "buyers": "Food Reserve Agency; Seed Co Zambia; National Milling Corporation; Mount Meru Millers",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843710&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=843710&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843710&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "843780",
    "name": "Мукомольное и крупяное оборудование",
    "sector": "Переработка",
    "series": [
      {
        "year": 2022,
        "usd": 19890205.761,
        "kg": 1498326.425,
        "estimated": true
      },
      {
        "year": 2023,
        "usd": 19693369.842,
        "kg": null,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 49869800.825,
        "kg": 3948023.5,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 8758867.234,
        "kg": 1747527.88,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Китай",
        "share": 42.49
      },
      {
        "name": "ОАЭ",
        "share": 21.82
      },
      {
        "name": "Турция",
        "share": 21.29
      }
    ],
    "supplierCount": 15,
    "hhi": 2812,
    "note": "Код охватывает оборудование для помола и обработки зерна и сухих бобовых. Крупная установка может изменить итог года.",
    "check": "Уточните фактическую загрузку мельниц, доступность зерна и объём законтрактованного сбыта муки.",
    "buyers": "Zambeef Products Plc; National Milling Corporation",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "854143",
    "name": "Солнечные модули и панели",
    "sector": "Энергетика",
    "series": [
      {
        "year": 2022,
        "usd": 1850036.694,
        "kg": 333157.34,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 743984.261,
        "kg": null,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 1242193.607,
        "kg": 564602.68,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 1758360.616,
        "kg": 716154.797,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Китай",
        "share": 59.59
      },
      {
        "name": "Уганда",
        "share": 24.57
      },
      {
        "name": "ЮАР",
        "share": 7.05
      }
    ],
    "supplierCount": 15,
    "hhi": 4229,
    "note": "Код охватывает фотоэлементы, собранные в панели или модули. Мощность в ваттах по массе определить нельзя.",
    "check": "Сравните предложения по цене за ватт, гарантии, стоимости монтажа и ожидаемой выработке на площадке.",
    "buyers": "First Quantum Minerals; Barrick Lumwana Mining Company; Copperbelt Energy Corporation; Kalungwishi Power Corporation; MBHE Zambia Limited; Solar Saver Zambia; Muhanya Solar Limited; Empower New Energy; Star Green Energy Limited; Solar Century Africa",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=854143&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=854143&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=854143&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "630533",
    "name": "Мешки из полимерных полос",
    "sector": "Упаковка",
    "series": [
      {
        "year": 2022,
        "usd": 8313655.849,
        "kg": 4891641.66,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 4735005.761,
        "kg": 2477648.78,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 4060021.416,
        "kg": 2289914.5,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 6763214.89,
        "kg": 3346148.708,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Малави",
        "share": 34.6
      },
      {
        "name": "Индия",
        "share": 16.15
      },
      {
        "name": "Китай",
        "share": 13.24
      }
    ],
    "supplierCount": 14,
    "hhi": 2049,
    "note": "Упаковочные мешки из полос полиэтилена или полипропилена. Изменение плотности ткани влияет на массу партии.",
    "check": "Сравните цену на тысячу мешков одинаковой вместимости, плотности и прочности с предложениями местных фабрик.",
    "buyers": "Food Reserve Agency; National Milling Corporation; Mount Meru Millers; Polythene Products Zambia",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=630533&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=630533&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=630533&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "401110",
    "name": "Шины для легковых автомобилей",
    "sector": "Автотовары",
    "series": [
      {
        "year": 2022,
        "usd": 18879978.825,
        "kg": 5982731.665,
        "estimated": true
      },
      {
        "year": 2023,
        "usd": 13521137.055,
        "kg": 4467657.41,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 15931894.375,
        "kg": 5949210.7,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 18739767.481,
        "kg": 8130674.653,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Китай",
        "share": 51.18
      },
      {
        "name": "ЮАР",
        "share": 29.83
      },
      {
        "name": "Индия",
        "share": 5.32
      }
    ],
    "supplierCount": 28,
    "hhi": 3569,
    "note": "Учтены новые пневматические шины для легковых автомобилей. Стоимость зависит от типоразмера и марки.",
    "check": "Сверьте продажи дилеров по типоразмерам, сезонность, гарантийные расходы и скорость оборота запасов.",
    "buyers": "Tradebrands Zambia",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500"
  },
  {
    "hs": "843420",
    "name": "Молочное оборудование",
    "sector": "Переработка",
    "series": [
      {
        "year": 2022,
        "usd": 797248.663,
        "kg": 62452.98,
        "estimated": false
      },
      {
        "year": 2023,
        "usd": 2252148.153,
        "kg": 84463.39,
        "estimated": false
      },
      {
        "year": 2024,
        "usd": 2518624.939,
        "kg": 112280.52,
        "estimated": false
      },
      {
        "year": 2025,
        "usd": 2663726.374,
        "kg": 90512.0,
        "estimated": false
      }
    ],
    "partners": [
      {
        "name": "Китай",
        "share": 89.45
      },
      {
        "name": "Индия",
        "share": 7.83
      },
      {
        "name": "Кения",
        "share": 1.96
      }
    ],
    "supplierCount": 5,
    "hhi": 8066,
    "note": "Учтены машины для переработки молока. Доильные установки входят в другой код.",
    "check": "Подтвердите суточный объём поставок молока, затраты на охлаждение и загрузку линии в низкий сезон.",
    "buyers": "Zambeef Products Plc; Lactalis Zambia",
    "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843420&customsCode=C00&motCode=0&maxRecords=500",
    "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=894&flowCode=M&partner2Code=0&cmdCode=843420&customsCode=C00&motCode=0&maxRecords=500",
    "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=894&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843420&customsCode=C00&motCode=0&maxRecords=500"
  }
]
