/**
 * Досье только по ДР Конго и только по рядам, которые реестр допускает в PDF.
 * Числа - из записей наблюдения, ответа API WDI и цитаты закона. Скрипт ничего не оценивает сам.
 */
import { releaseForSale, seriesAllowed } from './rightsModel.mjs'

export const DOSSIER_ISO = 'COD'
export const DOSSIER_RELEASE = 'drc-dossier-2026-12'
const GROUP_SHARES = [
  ['wdi:TX.VAL.FUEL.ZS.UN', 'Топливо'],
  ['wdi:TX.VAL.FOOD.ZS.UN', 'Продовольствие'],
  ['wdi:TX.VAL.MMTL.ZS.UN', 'Руды и металлы'],
]

export function fmtNum(value, digits) {
  const negative = value < 0
  const fixed = Math.abs(value).toFixed(digits)
  const [int, frac] = fixed.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const body = frac != null && digits > 0 ? `${grouped},${frac}` : grouped
  return negative ? `−${body}` : body
}

/** Как в JSON ответа API, без лишнего округления toFixed. */
export function fmtExact(value) {
  const negative = value < 0
  const raw = JSON.stringify(Math.abs(value))
  const [int, frac] = raw.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const body = frac != null ? `${grouped},${frac}` : grouped
  return negative ? `−${body}` : body
}

function fmtShare(value) {
  return fmtNum(value, Number.isInteger(value) ? 0 : 1)
}

function roundDigits(value, digits) {
  const factor = 10 ** digits
  return Math.round((value + Number.EPSILON) * factor) / factor
}

function loiCell(loi, year, status, field) {
  const index = loi.table.columns.findIndex(
    (column) => column.year === year && column.status === status,
  )
  if (index < 0) return null
  return loi.table[field][index]
}

function growthPoints(growthFile) {
  const rows = growthFile?.api?.[1] ?? []
  return rows
    .filter((row) => row && row.value != null && row.countryiso3code === 'COD')
    .map((row) => ({
      year: Number(row.date),
      value: row.value,
      displayDigits: row.decimal,
    }))
    .sort((a, b) => a.year - b.year)
}

function observationValue(observations, indicator, year, direction) {
  const hit = (observations ?? []).find(
    (row) =>
      row.territory === DOSSIER_ISO &&
      row.indicator === indicator &&
      row.observation_year === year &&
      (direction == null || row.direction === direction) &&
      row.value != null &&
      row.status !== 'gap',
  )
  return hit ?? null
}

export function buildDossierModel({ iso, observations, growthFile, loi, registry }) {
  if (iso !== DOSSIER_ISO) return null

  const used = []
  function take(seriesId) {
    if (!seriesAllowed(registry, seriesId, 'pdf')) return false
    if (!used.includes(seriesId)) used.push(seriesId)
    return true
  }

  const comtrade = take('UN-COMTRADE')
  const baci = take('BACI-V202601')
  const accounts = take('WDI-NATIONAL-ACCOUNTS')
  const statute = take('LOI-FINANCES-RDC')

  const release = (registry.releases ?? []).find((item) => item.id === DOSSIER_RELEASE)
  const sale = releaseForSale(registry, {
    channel: 'pdf',
    seriesIds: used,
  })
  const releaseSale = release
    ? releaseForSale(registry, release)
    : { forSale: false, blockers: [{ seriesId: DOSSIER_RELEASE, reason: 'unclassified' }] }

  let concentration = null
  if (comtrade) {
    const year = 2024
    const parts = []
    for (const [indicator, name] of GROUP_SHARES) {
      const row = observationValue(observations, indicator, year, 'export')
      if (!row) continue
      parts.push({
        name,
        indicator,
        pct: row.value,
        sourceUrl: row.source_url,
        release: row.source_release,
      })
    }
    if (parts.length === 3) {
      const sum = parts.reduce((acc, part) => acc + part.pct, 0)
      const residual = 100 - sum
      const lower = parts.reduce((acc, part) => acc + (part.pct / 100) ** 2, 0)
      const upper = lower + (residual / 100) ** 2
      concentration = {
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
  }

  const partners = baci ? partnerBlock(observations, 'export') : null
  const importPartners = baci ? partnerBlock(observations, 'import') : null
  const importShares = comtrade ? importShareYears(observations) : []

  let growth = null
  if (accounts) {
    const points = growthPoints(growthFile)
    const meta = growthFile?.api?.[0] ?? {}
    growth = {
      points,
      lastupdated: meta.lastupdated ?? '',
      retrievedAt: growthFile?.retrievedAt ?? '',
      sourceUrl: growthFile?.sourceUrl ?? '',
      indicatorPage: growthFile?.indicatorPage ?? '',
    }
  }

  let statuteView = null
  if (statute && loi) {
    const column = (year, status) => ({
      year,
      status,
      growth: loiCell(loi, year, status, 'realGrowthPct'),
      fx: loiCell(loi, year, status, 'fxAvgFcPerUsd'),
    })
    const blocks = [
      loi.expenditure.currentBillionFc,
      loi.expenditure.investmentBillionFc,
      loi.expenditure.exceptionalBillionFc,
    ]
    const blockSum = blocks.reduce((acc, value) => acc + value, 0)
    const general = loi.totals.budgetGeneral2025BillionFc
    const shares = blocks.map((value) => (value / general) * 100)
    const increase =
      ((loi.totals.law2025BillionFc - loi.totals.voted2024BillionFc) /
        loi.totals.voted2024BillionFc) *
      100
    const usdFromProjection = loi.totals.law2025BillionFc / loi.prose.fxFcPerUsd
    const usdFromInitial = loi.totals.voted2024BillionFc / column(2024, 'initial').fx
    const usdFromActualise = loi.totals.voted2024BillionFc / column(2024, 'actualise').fx
    statuteView = {
      document: loi.document,
      table: loi.table,
      prose: loi.prose,
      totals: loi.totals,
      expenditure: loi.expenditure,
      columns: {
        y2023: column(2023, 'historique'),
        y2024Actualise: column(2024, 'actualise'),
        y2024Initial: column(2024, 'initial'),
        y2025: column(2025, 'projection'),
      },
      blockSum,
      shares,
      increase,
      usdFromProjection,
      usdFromInitial,
      usdFromActualise,
    }
  }

  let beside = null
  if (growth && statuteView) {
    const pairs = []
    for (const key of ['y2023', 'y2024Actualise']) {
      const column = statuteView.columns[key]
      const point = growth.points.find((item) => item.year === column.year)
      if (!point || column.growth == null || column.fx == null) continue
      pairs.push({
        year: column.year,
        status: column.status,
        lawGrowth: column.growth,
        lawFx: column.fx,
        wdi: point.value,
        wdiOneDecimal: roundDigits(point.value, point.displayDigits ?? 1),
        gap: point.value - column.growth,
      })
    }
    const gap2024 = pairs.find((pair) => pair.year === 2024) ?? null
    beside = { pairs, gap2024, growth }
  }

  const sample = gapSample(beside, statuteView, growth)
  const forSale = Boolean(sale.forSale && releaseSale.forSale && release?.offeredForSale)

  return {
    iso,
    title: 'ДР Конго: сырьевой экспорт, бюджетные доходы и валютный риск',
    version: '1',
    date: '2026-12-06',
    forSale,
    sale,
    usedSeries: used,
    metrics: {
      exportConcentration: concentration,
      budgetExecution: null,
      reservesMonths: null,
      realGrowthBesideRate: beside,
    },
    concentration,
    partners,
    importPartners,
    importShares,
    growth,
    statute: statuteView,
    sample,
    conclusions: conclusions({ concentration, partners, statuteView, beside }),
  }
}

function partnerBlock(observations, direction) {
  const rows = (observations ?? []).filter(
    (row) =>
      row.territory === DOSSIER_ISO &&
      row.direction === direction &&
      row.indicator.startsWith('trade.partner.') &&
      row.observation_year === 2024 &&
      row.value != null,
  )
  const ranked = [...rows].sort((a, b) => b.value - a.value)
  if (!ranked.length) return null
  const topSum = ranked.reduce((acc, row) => acc + row.value, 0)
  return {
    year: 2024,
    direction,
    rows: ranked.map((row) => ({
      name: row.label || row.partner_iso3,
      iso3: row.partner_iso3,
      pct: row.value,
    })),
    topSum,
    tail: 100 - topSum,
    release: ranked[0]?.source_release ?? '',
    sourceUrl: ranked[0]?.source_url ?? '',
  }
}

function importShareYears(observations) {
  const groups = [
    ['wdi:TM.VAL.FUEL.ZS.UN', 'fuel'],
    ['wdi:TM.VAL.FOOD.ZS.UN', 'food'],
  ]
  const years = new Set()
  const byKey = new Map()
  for (const [indicator, key] of groups) {
    for (const row of observations ?? []) {
      if (
        row.territory !== DOSSIER_ISO ||
        row.indicator !== indicator ||
        row.direction !== 'import' ||
        row.value == null ||
        row.status === 'gap'
      ) {
        continue
      }
      years.add(row.observation_year)
      byKey.set(`${key}:${row.observation_year}`, row.value)
    }
  }
  return [...years]
    .sort((a, b) => a - b)
    .map((year) => ({
      year,
      fuel: byKey.get(`fuel:${year}`) ?? null,
      food: byKey.get(`food:${year}`) ?? null,
    }))
}

function gapSample(beside, statuteView, growth) {
  if (!beside?.gap2024 || !statuteView || !growth) return null
  const gap = beside.gap2024
  const pair2023 = beside.pairs.find((pair) => pair.year === 2023)
  const law = fmtNum(gap.lawGrowth, 1)
  const exact = fmtExact(gap.wdi)
  const one = fmtNum(gap.wdiOneDecimal, 1)
  const earlier = fmtNum(statuteView.columns.y2024Initial.growth, 1)
  return {
    gap,
    pair2023,
    pages: [
      {
        id: 'sample-1',
        kicker: 'ДР Конго · 14 декабря 2026',
        heading: 'О чём этот выпуск',
        paragraphs: [
          'Выпуск по Демократической Республике Конго. В нём три темы: из чего состоит товарный экспорт, что записано в законе о бюджете на 2025 год и как реальный рост экономики выглядит рядом с курсом из этого закона. Кассовое исполнение и резервы в месяцах импорта здесь не посчитаны: для них нет ряда, который можно печатать в этом выпуске.',
          `Одно расхождение. В законе о финансах обновлённая колонка за 2024 год (в таблице она подписана «2024 Actualisé») называет реальный рост ${law}%. Национальные счета Всемирного банка за тот же год дают точное значение ${exact}%. Если оставить у банка один знак, получится ${one}%, а не ${law}%. Разница точного значения и цифры закона, округлённая до трёх знаков, - ${fmtNum(gap.gap, 3)} процентного пункта. Это не одна цифра, записанная с разной точностью.`,
          `В той же таблице есть более ранняя колонка за 2024 год, «2024 Initial»: ${earlier}%. После неё закон снизил оценку до ${law}%, а более поздние национальные счета показывают ${one}%. Слово «обновлённая» не значит, что цифра закона окончательная.${
            pair2023
              ? ` За 2023 год те же два источника почти сходятся: закон ${fmtNum(pair2023.lawGrowth, 1)}%, точное значение банка ${fmtExact(pair2023.wdi)}%, разница до трёх знаков ${fmtNum(pair2023.gap, 3)} процентного пункта.`
              : ''
          } Как главное расхождение оставлен только 2024 год.`,
        ],
      },
      {
        id: 'sample-2',
        kicker: 'ДР Конго · 14 декабря 2026',
        heading: 'Что в полном выпуске',
        paragraphs: [
          'Полный текст длиннее этих двух страниц и открывается отдельно. Сразу после них - доли товарного экспорта за 2024 год: топливо, продовольствие, руды и металлы. По этим трём долям посчитан интервал индекса. Это не индекс по отдельным товарам и не отдельная оценка меди или кобальта.',
          'Дальше пять крупнейших покупателей за 2024 год. Их сумма не покрывает весь экспорт: остальные страны в записи не разложены, поэтому индекс по всем покупателям не строится.',
          'Затем цитата закона о финансах: колонки роста и курса, три блока назначенных расходов и проверка, что их доли сходятся с текстом закона. Это рамка закона, не отчёт о кассе. Рядом с ростом банка стоят два курса из той же таблицы закона, за 2023 и 2024 годы. Курс Международного валютного фонда в выпуск не входит. В конце - границы этих оценок, версия и список источников.',
        ],
      },
    ],
  }
}

function conclusions({ concentration, partners, statuteView, beside }) {
  const lines = []
  if (concentration && partners) {
    const metals = concentration.parts.find((part) => part.name.startsWith('Руды'))
    const china = partners.rows[0]
    lines.push(
      `Товарный экспорт ${concentration.year} года держится на рудах и металлах: ${fmtNum(metals.pct, 1)}% при сумме трёх опубликованных групп ${fmtNum(concentration.sum, 1)}%. Индекс по этим группам лежит между ${fmtNum(concentration.lower, 3)} и ${fmtNum(concentration.upper, 3)}: нижняя граница, если остаток ${fmtNum(concentration.residual, 1)}% распылён, верхняя - если остаток одна корзина. Это не индекс по строкам HS. Крупнейший партнёр BACI ${partners.year} - ${china.name}, ${fmtShare(china.pct)}% суммы партнёров. Это концентрация покупателя, не товара.`,
    )
  }
  if (statuteView) {
    lines.push(
      `Закон о финансах 2025 свёрстан в равновесии: ${fmtNum(statuteView.totals.law2025BillionFc, 1)} млрд FC, в тексте эквивалент ${fmtNum(statuteView.totals.law2025BillionUsdStated, 1)} млрд долларов. Кассовое исполнение и резервы в месяцах импорта в выпуск не входят - допущенного ряда для них нет. Эквивалент в долларах остаётся цитатой министерства, а не пересчётом по курсу IFS.`,
    )
  }
  if (beside?.gap2024 && statuteView) {
    const y2023 = beside.pairs.find((pair) => pair.year === 2023)
    const y2024 = beside.gap2024
    lines.push(
      `Реальный рост WDI: ${fmtNum(y2023.wdiOneDecimal, 1)}% в 2023 и ${fmtNum(y2024.wdiOneDecimal, 1)}% в 2024. Рядом курс закона, не курс IFS: ${fmtNum(y2023.lawFx, 1)} FC за доллар в колонке 2023 historique и ${fmtNum(y2024.lawFx, 1)} в колонке 2024 actualisé. Колонка закона по росту 2024 года (${fmtNum(y2024.lawGrowth, 1)}%) расходится с точным WDI на ${fmtNum(y2024.gap, 3)} процентного пункта при округлении разности до трёх знаков.`,
    )
  }
  return lines
}
