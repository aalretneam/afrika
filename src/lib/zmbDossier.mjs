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

  const sample = zambiaOpening({
    concentration,
    exportPartners,
    importPartners,
    growth,
    accounts,
  })
  const conclusions = zambiaConclusions({
    concentration,
    exportPartners,
    importPartners,
    importShares,
    growth,
    accounts,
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

function namedPart(parts, prefix) {
  return parts?.find((part) => part.name.startsWith(prefix)) ?? null
}

function importCell(importShares, year, name) {
  const row = importShares?.find((item) => item.year === year)
  return row?.cells.find((cell) => cell.name === name) ?? null
}

function zambiaOpening({ concentration, exportPartners, importPartners, growth, accounts }) {
  const g2024 = point(growth, 2024)
  const y2024 = yearRow(accounts, 2024)
  const y2023 = yearRow(accounts, 2023)
  const metals = namedPart(concentration?.parts, 'Руды')
  const fuel = namedPart(concentration?.parts, 'Топливо')
  const food = namedPart(concentration?.parts, 'Продоволь')
  if (!g2024 || !y2024?.gdp || !y2023?.gdp || !metals || !fuel || !food || !exportPartners) return null
  const buyer = exportPartners.rows[0]
  const supplier = importPartners?.rows[0]
  const fell = y2024.gdpYoy < 0
  const supplierSentence = supplier
    ? ` Крупнейший поставщик — ${supplier.name}, ${fmtShare(supplier.pct)}% импорта.`
    : ''
  return {
    pages: [
      {
        id: 'opening',
        kicker: '',
        heading: '',
        paragraphs: [
          `В ${concentration.year} году руды и металлы составили ${fmtShare(metals.pct)}% товарного экспорта Замбии. На топливо пришлось ${fmtShare(fuel.pct)}%, на продовольствие — ${fmtShare(food.pct)}%. Три группы вместе — ${fmtShare(concentration.sum)}%, остальные товары — ${fmtShare(concentration.residual)}%. Индекс концентрации по трём группам лежит между ${fmtNum(concentration.lower, 3)} и ${fmtNum(concentration.upper, 3)}.`,
          `Крупнейший покупатель — ${buyer.name}, ${fmtShare(buyer.pct)}% экспорта. Пять крупнейших покупателей вместе — ${fmtShare(exportPartners.topSum)}%, на остальные страны приходится ${fmtShare(exportPartners.tail)}%.${supplierSentence}`,
          `Экспорт товаров и услуг в ${y2024.year} году — ${fmtExact(y2024.exp)} долларов, импорт — ${fmtExact(y2024.imp)} долларов, сальдо — ${fmtExact(y2024.balance)} долларов. ВВП в текущих долларах — ${fmtExact(y2024.gdp)}. В ${y2023.year} году он был ${fmtExact(y2023.gdp)}: в долларах это ${fell ? 'снижение' : 'рост'} на ${fmtNum(Math.abs(y2024.gdpYoy), 1)}%. Реальный рост за ${g2024.year} год — ${fmtExact(g2024.value)}%, на один знак ${fmtNum(g2024.oneDecimal, 1)}%.`,
        ],
      },
    ],
  }
}

function zambiaConclusions({
  concentration,
  exportPartners,
  importPartners,
  importShares,
  growth,
  accounts,
}) {
  const lines = []
  if (concentration && exportPartners) {
    const metals = namedPart(concentration.parts, 'Руды')
    const buyer = exportPartners.rows[0]
    lines.push(
      `Товарный экспорт ${concentration.year} года на ${fmtShare(metals.pct)}% состоит из руд и металлов. Топливо, продовольствие и руды и металлы вместе — ${fmtShare(concentration.sum)}%, остальные товары — ${fmtShare(concentration.residual)}%. Индекс концентрации по трём группам лежит между ${fmtNum(concentration.lower, 3)} и ${fmtNum(concentration.upper, 3)}. Это не доля меди и не индекс отдельных товаров. Крупнейший покупатель — ${buyer.name}, ${fmtShare(buyer.pct)}%.`,
    )
  }
  const g2024 = point(growth, 2024)
  const y2024 = yearRow(accounts, 2024)
  const y2023 = yearRow(accounts, 2023)
  if (g2024 && y2024?.exp != null && y2024.imp != null && y2024.gdp != null && y2023?.gdp != null) {
    const balanceWord = y2024.balance >= 0 ? 'больше' : 'меньше'
    lines.push(
      `В ${y2024.year} году экспорт товаров и услуг — ${fmtExact(y2024.exp)} долларов, импорт — ${fmtExact(y2024.imp)}. Экспорт ${balanceWord} импорта на ${fmtExact(Math.abs(y2024.balance))} долларов. ВВП в текущих долларах — ${fmtExact(y2024.gdp)}; к ${y2023.year} году это ${y2024.gdpYoy < 0 ? 'снижение' : 'рост'} на ${fmtNum(Math.abs(y2024.gdpYoy), 1)}%. Реальный рост за ${g2024.year} год — ${fmtExact(g2024.value)}%, на один знак ${fmtNum(g2024.oneDecimal, 1)}%. Реальный рост и изменение долларового ВВП — разные величины.`,
    )
  }
  const supplier = importPartners?.rows[0]
  const fuelNow = importCell(importShares, importPartners?.year, 'Топливо')
  const foodNow = importCell(importShares, importPartners?.year, 'Продовольствие')
  const earliest = importShares?.[0]
  const fuelThen =
    earliest && earliest.year !== importPartners?.year
      ? importCell(importShares, earliest.year, 'Топливо')
      : null
  if (supplier && importPartners && fuelNow?.pct != null && foodNow?.pct != null) {
    const fuelThenText =
      fuelThen?.pct != null
        ? ` В ${earliest.year} году доля топлива была ${fmtShare(fuelThen.pct)}%.`
        : ''
    lines.push(
      `В товарном импорте ${importPartners.year} года на топливо приходится ${fmtShare(fuelNow.pct)}%, на продовольствие — ${fmtShare(foodNow.pct)}%.${fuelThenText} Крупнейший поставщик — ${supplier.name}, ${fmtShare(supplier.pct)}% импорта. Пять крупнейших поставщиков вместе — ${fmtShare(importPartners.topSum)}%, на остальные страны приходится ${fmtShare(importPartners.tail)}%.`,
    )
  }
  return lines
}
