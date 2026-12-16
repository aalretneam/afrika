// Source: UN Comtrade. Импорт CIF в текущих USD, HS 2022. См. scripts/build-zmb-markets.py.
// Доли и HHI относятся ко всем статистическим партнёрам последнего года, включая прочие территории.
// В списке показаны только три ведущие страны. estimated относится к массе нетто, kg = null при отсутствии.
import type { CivilMarket } from './zmbMarkets'

export const demoMarkets: Record<string, CivilMarket[]> = {
  "COD": [
    {
      "hs": "401110",
      "name": "Шины для легковых автомобилей",
      "sector": "Автотовары",
      "series": [
        {
          "year": 2024,
          "usd": 7080050.559,
          "kg": 2798588.9,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 5784214.926,
          "kg": 967364.645,
          "estimated": true
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 90.84
        },
        {
          "name": "США",
          "share": 3.87
        },
        {
          "name": "Индия",
          "share": 1.01
        }
      ],
      "supplierCount": 16,
      "hhi": 8270,
      "note": "Учтены новые пневматические шины для легковых автомобилей. Стоимость зависит от типоразмера и марки.",
      "check": "Сверьте продажи дилеров по типоразмерам, сезонность, гарантийные расходы и скорость оборота запасов.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "841370",
      "name": "Центробежные насосы",
      "sector": "Водоснабжение",
      "series": [
        {
          "year": 2024,
          "usd": 64943998.11,
          "kg": 5165496.83,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 87274413.987,
          "kg": 3949857.2,
          "estimated": true
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 64.97
        },
        {
          "name": "ЮАР",
          "share": 21.55
        },
        {
          "name": "Швеция",
          "share": 3.26
        }
      ],
      "supplierCount": 39,
      "hhi": 4709,
      "note": "В один код попадают насосы разной производительности для нескольких отраслей. В числе партнёров есть отдельная строка неуточнённых территорий.",
      "check": "Уточните требуемые расход и напор, наличие местного сервиса и годовые затраты на электроэнергию.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "842121",
      "name": "Фильтрация и очистка воды",
      "sector": "Водоснабжение",
      "series": [
        {
          "year": 2024,
          "usd": 18388222.612,
          "kg": 2245550.51,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 17515331.635,
          "kg": 753476.033,
          "estimated": true
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 43.97
        },
        {
          "name": "Индия",
          "share": 18.93
        },
        {
          "name": "Бельгия",
          "share": 13.57
        }
      ],
      "supplierCount": 30,
      "hhi": 2609,
      "note": "Включены бытовые и промышленные установки разной производительности.",
      "check": "Запросите анализ исходной воды, расход в кубометрах и цену замены фильтрующих материалов.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "841850",
      "name": "Холодильные витрины и шкафы",
      "sector": "Холодовая цепь",
      "series": [
        {
          "year": 2024,
          "usd": 3758679.962,
          "kg": 669190.0,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 2693626.626,
          "kg": 275568.023,
          "estimated": true
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 28.13
        },
        {
          "name": "ЮАР",
          "share": 19.77
        },
        {
          "name": "Таиланд",
          "share": 19.28
        }
      ],
      "supplierCount": 16,
      "hhi": 1747,
      "note": "Торговое оборудование со встроенным охлаждением или заморозкой. Холодильные склады учитываются отдельно.",
      "check": "Сопоставьте энергопотребление витрин и стоимость сервиса с оборотом охлаждённой продукции в магазине.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "843780",
      "name": "Мукомольное и крупяное оборудование",
      "sector": "Переработка",
      "series": [
        {
          "year": 2024,
          "usd": 9372694.303,
          "kg": 7562025.0,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 7208484.877,
          "kg": 515325.472,
          "estimated": true
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 92.58
        },
        {
          "name": "ЮАР",
          "share": 1.99
        },
        {
          "name": "Франция",
          "share": 1.3
        }
      ],
      "supplierCount": 13,
      "hhi": 8580,
      "note": "Код охватывает оборудование для помола и обработки зерна и сухих бобовых. Крупная установка может изменить итог года.",
      "check": "Уточните фактическую загрузку мельниц, доступность зерна и объём законтрактованного сбыта муки.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=180&flowCode=M&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=180&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500"
    }
  ],
  "TZA": [
    {
      "hs": "401110",
      "name": "Шины для легковых автомобилей",
      "sector": "Автотовары",
      "series": [
        {
          "year": 2024,
          "usd": 39276572.695,
          "kg": 17750518.43,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 33223056.939,
          "kg": 16120897.804,
          "estimated": false
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 60.18
        },
        {
          "name": "ЮАР",
          "share": 8.95
        },
        {
          "name": "Таиланд",
          "share": 8.9
        }
      ],
      "supplierCount": 27,
      "hhi": 3873,
      "note": "Учтены новые пневматические шины для легковых автомобилей. Стоимость зависит от типоразмера и марки.",
      "check": "Сверьте продажи дилеров по типоразмерам, сезонность, гарантийные расходы и скорость оборота запасов.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=401110&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "841370",
      "name": "Центробежные насосы",
      "sector": "Водоснабжение",
      "series": [
        {
          "year": 2024,
          "usd": 22561197.579,
          "kg": 2713097.03,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 30283790.757,
          "kg": 4243319.153,
          "estimated": false
        }
      ],
      "partners": [
        {
          "name": "Великобритания",
          "share": 23.26
        },
        {
          "name": "Китай",
          "share": 21.38
        },
        {
          "name": "Индия",
          "share": 14.44
        }
      ],
      "supplierCount": 44,
      "hhi": 1427,
      "note": "В один код попадают насосы разной производительности для нескольких отраслей.",
      "check": "Уточните требуемые расход и напор, наличие местного сервиса и годовые затраты на электроэнергию.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841370&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "842121",
      "name": "Фильтрация и очистка воды",
      "sector": "Водоснабжение",
      "series": [
        {
          "year": 2024,
          "usd": 12238661.196,
          "kg": null,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 15678387.964,
          "kg": 1615182.07,
          "estimated": false
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 38.16
        },
        {
          "name": "Индия",
          "share": 22.1
        },
        {
          "name": "ЮАР",
          "share": 6.54
        }
      ],
      "supplierCount": 42,
      "hhi": 2114,
      "note": "Включены бытовые и промышленные установки разной производительности.",
      "check": "Запросите анализ исходной воды, расход в кубометрах и цену замены фильтрующих материалов.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=842121&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "841850",
      "name": "Холодильные витрины и шкафы",
      "sector": "Холодовая цепь",
      "series": [
        {
          "year": 2024,
          "usd": 1994056.597,
          "kg": null,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 2669023.31,
          "kg": 415568.031,
          "estimated": false
        }
      ],
      "partners": [
        {
          "name": "Люксембург",
          "share": 32.42
        },
        {
          "name": "Турция",
          "share": 20.08
        },
        {
          "name": "Китай",
          "share": 20.04
        }
      ],
      "supplierCount": 25,
      "hhi": 2007,
      "note": "Торговое оборудование со встроенным охлаждением или заморозкой. Холодильные склады учитываются отдельно.",
      "check": "Сопоставьте энергопотребление витрин и стоимость сервиса с оборотом охлаждённой продукции в магазине.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=841850&customsCode=C00&motCode=0&maxRecords=500"
    },
    {
      "hs": "843780",
      "name": "Мукомольное и крупяное оборудование",
      "sector": "Переработка",
      "series": [
        {
          "year": 2024,
          "usd": 14109235.466,
          "kg": 2055535.18,
          "estimated": false
        },
        {
          "year": 2025,
          "usd": 5453109.922,
          "kg": 1592236.63,
          "estimated": false
        }
      ],
      "partners": [
        {
          "name": "Китай",
          "share": 59.94
        },
        {
          "name": "Индия",
          "share": 27.01
        },
        {
          "name": "ЮАР",
          "share": 6.27
        }
      ],
      "supplierCount": 17,
      "hhi": 4374,
      "note": "Код охватывает оборудование для помола и обработки зерна и сухих бобовых. Крупная установка может изменить итог года.",
      "check": "Уточните фактическую загрузку мельниц, доступность зерна и объём законтрактованного сбыта муки.",
      "url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500",
      "partnerUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2025&reporterCode=834&flowCode=M&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500",
      "seriesUrl": "https://comtradeapi.un.org/public/v1/preview/C/A/HS?period=2024&reporterCode=834&flowCode=M&partnerCode=0&partner2Code=0&cmdCode=843780&customsCode=C00&motCode=0&maxRecords=500"
    }
  ]
}
