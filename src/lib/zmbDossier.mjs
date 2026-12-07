/**
 * Платное досье только по Замбии и только по рядам, которые реестр допускает в PDF.
 * Числа берутся из записей наблюдения и ответа API WDI. Скрипт ничего не оценивает сам.
 * Курса, кассы, резервов в месяцах импорта, военных расходов и долларового
 * товарного итога ВТО в модели нет.
 */
import { releaseForSale, seriesAllowed } from './rightsModel.mjs'
import { fmtExact, fmtNum } from './drcDossier.mjs'

export const ZAMBIA_ISO = 'ZMB'
export const ZAMBIA_RELEASE = 'zmb-dossier-2026-12'

const EXPORT_GROUPS = [
  ['wdi:TX.VAL.FUEL.ZS.UN', 'Топливо'],
  ['wdi:TX.VAL.FOOD.ZS.UN', 'Продовольствие'],
  ['wdi:TX.VAL.MMTL.ZS.UN', 'Руды и металлы'],
]
const IMPORT_GROUPS = [
  ['wdi:TM.VAL.FUEL.ZS.UN', 'Топливо'],
  ['wdi:TM.VAL.FOOD.ZS.UN', 'Продовольствие'],
  ['wdi:TM.VAL.MMTL.ZS.UN', 'Руды и металлы'],
]

export function fmtShare(value) {
  return fmtNum(value, Number.isInteger(value) ? 0 : 1)
}

function roundDigits(value, digits) {
  const factor = 10 ** digits
  return Math.round((value + Number.EPSILON) * factor) / factor
}

function observationRows(observations, indicator, direction) {
  return (observations ?? []).filter(
    (row) =>
      row.territory === ZAMBIA_ISO &&
      row.indicator === indicator &&
      (direction == null || row.direction === direction) &&
      row.value != null &&
      row.status !== 'gap',
  )
}

function byYear(rows) {
  const map = new Map()
  for (const row of rows) map.set(row.observation_year, row)
  return map
}

function growthPoints(growthFile) {
  const rows = growthFile?.api?.[1] ?? []
  return rows
    .filter((row) => row && row.value != null && row.countryiso3code === ZAMBIA_ISO)
    .map((row) => ({
      year: Number(row.date),
      value: row.value,
      displayDigits: row.decimal,
      oneDecimal: roundDigits(row.value, row.decimal ?? 1),
    }))
    .sort((a, b) => a.year - b.year)
}

function concentrationYear(observations, year) {
  const parts = []
  for (const [indicator, name] of EXPORT_GROUPS) {
    const row = observationRows(observations, indicator, 'export').find(
      (item) => item.observation_year === year,
    )
    if (!row) return null
    parts.push({
      name,
      indicator,
      pct: row.value,
      sourceUrl: row.source_url,
      release: row.source_release,
    })
  }
  const sum = parts.reduce((acc, part) => acc + part.pct, 0)
  const residual = 100 - sum
  const lower = parts.reduce((acc, part) => acc + (part.pct / 100) ** 2, 0)
  const upper = lower + (residual / 100) ** 2
  return {
    year,
    parts,
    sum,
    residual,
    lower,
    upper,
    release: parts[0].release,
    sourceUrl: parts[0].sourceUrl,
  }
}

function partnerBlock(observations, direction, year) {
  const rows = (observations ?? []).filter(
    (row) =>
      row.territory === ZAMBIA_ISO &&
      row.direction === direction &&
      row.indicator.startsWith('trade.partner.') &&
      row.observation_year === year &&
      row.value != null,
  )
  const ranked = [...rows].sort((a, b) => b.value - a.value)
  if (!ranked.length) return null
  const topSum = ranked.reduce((acc, row) => acc + row.value, 0)
  return {
    year,
    direction,
    rows: ranked.map((row) => ({
      name: row.label || row.partner_iso3,
      iso3: row.partner_iso3,
      pct: row.value,
    })),
    topSum,
    tail: 100 - topSum,
    release: ranked[0].source_release ?? '',
    sourceUrl: ranked[0].source_url ?? '',
  }
}

function shareSeries(observations, groups, direction) {
  const years = new Set()
  const columns = groups.map(([indicator, name]) => {
    const rows = observationRows(observations, indicator, direction)
    for (const row of rows) years.add(row.observation_year)
    return { indicator, name, byYear: byYear(rows) }
  })
  return [...years]
    .sort((a, b) => a - b)
    .map((year) => ({
      year,
      cells: columns.map((column) => {
        const row = column.byYear.get(year)
        return row
          ? {
              name: column.name,
              indicator: column.indicator,
              pct: row.value,
              sourceUrl: row.source_url,
              release: row.source_release,
            }
          : { name: column.name, indicator: column.indicator, pct: null }
      }),
    }))
}

export function buildZambiaDossier({ iso, observations, growthFile, registry }) {
  if (iso !== ZAMBIA_ISO) return null

  const used = []
  function take(seriesId) {
    if (!seriesAllowed(registry, seriesId, 'pdf')) return false
    if (!used.includes(seriesId)) used.push(seriesId)
    return true
  }

  const comtrade = take('UN-COMTRADE')
  const baci = take('BACI-V202601')
  const accountsAllowed = take('WDI-NATIONAL-ACCOUNTS')

  const release = (registry.releases ?? []).find((item) => item.id === ZAMBIA_RELEASE)
  const sale = releaseForSale(registry, { channel: 'pdf', seriesIds: used })
  const releaseSale = release
    ? releaseForSale(registry, release)
    : { forSale: false, blockers: [{ seriesId: ZAMBIA_RELEASE, reason: 'unclassified' }] }
  const forSale = Boolean(sale.forSale && releaseSale.forSale && release?.offeredForSale)

  const concentrationYears = comtrade
    ? [2021, 2022, 2023, 2024].map((year) => concentrationYear(observations, year)).filter(Boolean)
    : []
  const concentration = concentrationYears.find((item) => item.year === 2024) ?? null

  const exportPartners = baci ? partnerBlock(observations, 'export', 2024) : null
  const importPartners = baci ? partnerBlock(observations, 'import', 2024) : null
  const importShares = comtrade ? shareSeries(observations, IMPORT_GROUPS, 'import') : []
  const metalsImportMissing = importShares.every((year) =>
    year.cells.some((cell) => cell.indicator === 'wdi:TM.VAL.MMTL.ZS.UN' && cell.pct == null),
  )

  let growth = null
  if (accountsAllowed) {
    const meta = growthFile?.api?.[0] ?? {}
    growth = {
      points: growthPoints(growthFile),
      lastupdated: meta.lastupdated ?? '',
      retrievedAt: growthFile?.retrievedAt ?? '',
      sourceUrl: growthFile?.sourceUrl ?? '',
      indicatorPage: growthFile?.indicatorPage ?? '',
    }
  }

  let accounts = null
  if (accountsAllowed) {
    const gdpRows = observationRows(observations, 'gdpUsd', 'none')
    const expRows = observationRows(observations, 'wdi:NE.EXP.GNFS.CD', 'export')
    const impRows = observationRows(observations, 'wdi:NE.IMP.GNFS.CD', 'import')
    const gdp = byYear(gdpRows)
    const exp = byYear(expRows)
    const imp = byYear(impRows)
    const years = [...new Set([...gdp.keys(), ...exp.keys(), ...imp.keys()])].sort((a, b) => a - b)
    const rows = years.map((year) => {
      const gdpRow = gdp.get(year) ?? null
      const expRow = exp.get(year) ?? null
      const impRow = imp.get(year) ?? null
      const prevGdp = gdp.get(year - 1)
      const prevExp = exp.get(year - 1)
      const prevImp = imp.get(year - 1)
      const balance = expRow && impRow ? expRow.value - impRow.value : null
      const openness =
        gdpRow && expRow && impRow ? ((expRow.value + impRow.value) / gdpRow.value) * 100 : null
      return {
        year,
        gdp: gdpRow?.value ?? null,
        exp: expRow?.value ?? null,
        imp: impRow?.value ?? null,
        balance,
        openness,
        gdpYoy: gdpRow && prevGdp ? ((gdpRow.value - prevGdp.value) / prevGdp.value) * 100 : null,
        expYoy: expRow && prevExp ? ((expRow.value - prevExp.value) / prevExp.value) * 100 : null,
        impYoy: impRow && prevImp ? ((impRow.value - prevImp.value) / prevImp.value) * 100 : null,
      }
    })
    const sampleRow = gdpRows[0] || expRows[0] || impRows[0]
    accounts = {
      rows,
      gdpRelease: gdpRows[0]?.source_release ?? '',
      gdpSourceUrl: gdpRows[0]?.source_url ?? '',
      expSourceUrl: expRows[0]?.source_url ?? '',
      impSourceUrl: impRows[0]?.source_url ?? '',
      release: sampleRow?.source_release ?? '',
    }
  }

  const sample = zambiaSample({ concentration, exportPartners, growth, accounts })
  const conclusions = zambiaConclusions({
    concentration,
    exportPartners,
    growth,
    accounts,
    forSale,
  })

  return {
    iso,
    title: 'Замбия: структура экспорта, партнёры и торговля рядом с ВВП',
    version: '1',
    date: '2026-12-07',
    forSale,
    usedSeries: used,
    metrics: {
      exportConcentration: concentration,
      budgetExecution: null,
      reservesMonths: null,
      fx: null,
      milex: null,
      merchandiseUsd: null,
    },
    concentrationYears,
    concentration,
    exportPartners,
    importPartners,
    importShares,
    metalsImportMissing,
    growth,
    accounts,
    sample,
    conclusions,
  }
}

function yearRow(accounts, year) {
  return accounts?.rows.find((row) => row.year === year) ?? null
}

function point(growth, year) {
  return growth?.points.find((item) => item.year === year) ?? null
}

function zambiaSample({ concentration, exportPartners, growth, accounts }) {
  const g2024 = point(growth, 2024)
  const y2024 = yearRow(accounts, 2024)
  const y2023 = yearRow(accounts, 2023)
  if (!g2024 || !y2024?.gdp || !y2023?.gdp || !concentration || !exportPartners) return null
  const buyer = exportPartners.rows[0]
  const fell = y2024.gdpYoy < 0
  return {
    pages: [
      {
        id: 'sample-1',
        kicker: 'Образец, страница 1',
        heading: 'О чём этот выпуск',
        paragraphs: [
          'Это платная справка по Замбии. В ней три темы: из чего состоит товарный экспорт, кто покупает замбийские товары и кто продаёт товары в Замбию, и как экспорт и импорт товаров и услуг стоят рядом с ВВП и с реальным ростом. Цифры взяты только из рядов, которые можно печатать в платном PDF.',
          `Двух оценок одного и того же показателя в этих рядах нет, поэтому справка не объявляет расхождение двух источников. Реальный рост за 2024 год — точное значение ${fmtExact(g2024.value)}% (на один знак ${fmtNum(g2024.oneDecimal, 1)}%). ВВП в текущих долларах за 2024 год — ${fmtExact(y2024.gdp)}. Годом раньше он был ${fmtExact(y2023.gdp)}: в долларах этого года он ${fell ? 'снизился' : 'вырос'} на ${fmtNum(Math.abs(y2024.gdpYoy), 1)}%. Это не спор двух оценок роста. Реальный рост и долларовый ВВП считают разное, а курс квачи, которым их можно было бы связать, в справку не входит.`,
          `Товарный экспорт ${concentration.year} года в разрешённой выдержке держится на рудах и металлах: ${fmtShare(concentration.parts.find((part) => part.name.startsWith('Руды')).pct)}%. Крупнейший покупатель в записи за этот год — ${buyer.name}, ${fmtShare(buyer.pct)}%. Медь внутри группы руд и металлов не выделена.`,
        ],
      },
      {
        id: 'sample-2',
        kicker: 'Образец, страница 2',
        heading: 'Что в полном выпуске',
        paragraphs: [
          'Полный текст длиннее этих двух страниц и открывается отдельно. В нём доли топлива, продовольствия, руд и металлов в экспорте за 2021–2024 годы и интервал индекса за 2024 год. Это интервал по трём опубликованным группам, не индекс по отдельным товарам.',
          `Дальше пять крупнейших покупателей и пять крупнейших поставщиков за 2024 год. Сумма покупателей ${fmtShare(exportPartners.topSum)}%, на остальные страны остаётся ${fmtShare(exportPartners.tail)}%. Индекс по всем странам не строится: хвост в записи не разложен.`,
          'Затем таблица экспорта и импорта товаров и услуг рядом с ВВП и таблица реального роста с 2015 по 2024 год. Не напечатаны курс, кассовое исполнение бюджета, резервы в месяцах импорта, военные расходы и долларовый итог только товарного экспорта: для них нет ряда с допуском в PDF. В конце — три вывода, границы оценок, версия и список источников.',
        ],
      },
    ],
  }
}

function zambiaConclusions({ concentration, exportPartners, growth, accounts, forSale }) {
  const lines = []
  if (concentration && exportPartners) {
    const metals = concentration.parts.find((part) => part.name.startsWith('Руды'))
    const buyer = exportPartners.rows[0]
    lines.push(
      `Товарный экспорт ${concentration.year} года держится на рудах и металлах: ${fmtShare(metals.pct)}% при сумме трёх опубликованных групп ${fmtShare(concentration.sum)}%. Индекс по этим группам лежит между ${fmtNum(concentration.lower, 3)} и ${fmtNum(concentration.upper, 3)}: нижняя граница, если остаток ${fmtShare(concentration.residual)}% распылён, верхняя — если остаток одна корзина. Это не индекс по отдельным товарам и не доля меди. Крупнейший покупатель — ${buyer.name}, ${fmtShare(buyer.pct)}%.`,
    )
  }
  const g2024 = point(growth, 2024)
  const y2024 = yearRow(accounts, 2024)
  const y2023 = yearRow(accounts, 2023)
  if (g2024 && y2024?.exp != null && y2024.imp != null && y2024.gdp != null && y2023?.gdp != null) {
    const balanceWord = y2024.balance >= 0 ? 'больше' : 'меньше'
    lines.push(
      `В 2024 году экспорт товаров и услуг ${fmtExact(y2024.exp)} долларов, импорт ${fmtExact(y2024.imp)}. Экспорт ${balanceWord} импорта на ${fmtExact(Math.abs(y2024.balance))} долларов. ВВП в текущих долларах ${fmtExact(y2024.gdp)}; к ${y2023.year} году это ${y2024.gdpYoy < 0 ? 'снижение' : 'рост'} на ${fmtNum(Math.abs(y2024.gdpYoy), 1)}% в тех же текущих долларах. Реальный рост за 2024 год — ${fmtExact(g2024.value)}%, на один знак ${fmtNum(g2024.oneDecimal, 1)}%. Курс для перевода одного в другое в выпуск не входит.`,
    )
  }
  lines.push(
    `Курс, кассовое исполнение, резервы в месяцах импорта, военные расходы и долларовый товарный итог не напечатаны: ряда с допуском в PDF для них нет. ${forSale ? 'Выпуск можно предлагать: каждый ряд внутри него в реестре допущен в PDF.' : 'Выпуск на продажу не выставляется: внутри остался неклассифицированный или не допущенный ряд.'}`,
  )
  return lines
}
