/**
 * Досье только по ДР Конго и только по рядам, которые реестр допускает в PDF.
 * Числа — из записей наблюдения, ответа API WDI и цитаты закона. Скрипт ничего не оценивает сам.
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

  let partners = null
  if (baci) {
    const rows = (observations ?? []).filter(
      (row) =>
        row.territory === DOSSIER_ISO &&
        row.direction === 'export' &&
        row.indicator.startsWith('trade.partner.') &&
        row.observation_year === 2024 &&
        row.value != null,
    )
    const ranked = [...rows].sort((a, b) => b.value - a.value)
    const topSum = ranked.reduce((acc, row) => acc + row.value, 0)
    partners = {
      year: 2024,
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
    growth,
    statute: statuteView,
    sample,
    conclusions: conclusions({ concentration, partners, statuteView, beside, forSale }),
  }
}

function gapSample(beside, statuteView, growth) {
  if (!beside?.gap2024 || !statuteView || !growth) return null
  const gap = beside.gap2024
  const pair2023 = beside.pairs.find((pair) => pair.year === 2023)
  return {
    gap,
    pair2023,
    pages: [
      {
        id: 'sample-1',
        kicker: 'Образец, страница 1',
        heading: 'Одно расхождение: реальный рост 2024 года',
        paragraphs: [
          `В одном и том же названии «реальный рост 2024» здесь две опубликованные величины. Гражданский бюджет закона о финансах 2025, страница 22 (PDF, лист ${statuteView.table.pdfPage}), таблица 4.1, колонка «2024 Actualisé»: ${fmtNum(gap.lawGrowth, 1)}%. Ряд WDI NY.GDP.MKTP.KD.ZG, выпуск API с пометкой lastupdated ${growth.lastupdated}, снят ${growth.retrievedAt}: ${fmtExact(gap.wdi)}%.`,
          `Разность точного значения WDI и цифры закона, округлённая до трёх знаков: ${fmtNum(gap.gap, 3)} процентного пункта. На один знак, как у поля decimal этого показателя, WDI показывает ${fmtNum(gap.wdiOneDecimal, 1)}%, закон — ${fmtNum(gap.lawGrowth, 1)}%. Это не округление одной и той же клетки.`,
          `Колонка «2024 Initial» в той же таблице — ${fmtNum(statuteView.columns.y2024Initial.growth, 1)}%. Обновление кадража июля 2024 опустило оценку до ${fmtNum(gap.lawGrowth, 1)}%. Более поздний ряд национальных счетов вернулся к ${fmtNum(gap.wdiOneDecimal, 1)}%. Подпись «actualisé» не означает окончательную оценку.`,
        ],
      },
      {
        id: 'sample-2',
        kicker: 'Образец, страница 2',
        heading: 'Где граница этой разности',
        paragraphs: [
          pair2023
            ? `Рядом, для масштаба, 2023 год. Колонка «Historique» закона: ${fmtNum(pair2023.lawGrowth, 1)}%. Точное значение WDI: ${fmtExact(pair2023.wdi)}%, на один знак ${fmtNum(pair2023.wdiOneDecimal, 1)}%. Разность точного WDI и цифры закона, до трёх знаков: ${fmtNum(pair2023.gap, 3)} процентного пункта. Зазор 2023 года меньше зазора 2024 года и в образец как главное расхождение не берётся.`
            : 'Соседний год для сравнения в допущенных рядах не собрался.',
          `Источник строки закона назван на той же странице: «${statuteView.table.sourceLine}». Это кадр бюджета, не наблюдение WDI. Ряд WDI — оценки персонала Всемирного банка и официальная статистика, лицензия каталога CC BY 4.0. Подменять одну цифру другой нельзя: у них разные даты и разные роли.`,
          'Наблюдаемый средний курс франка к доллару (PA.NUS.FCRF, IFS МВФ) в этот образец не входит: коммерческое использование данных МВФ реестр не считает установленным. Курс, который стоит рядом с ростом ниже, — курс из той же таблицы закона.',
        ],
      },
    ],
  }
}

function conclusions({ concentration, partners, statuteView, beside, forSale }) {
  const lines = []
  if (concentration && partners) {
    const metals = concentration.parts.find((part) => part.name.startsWith('Руды'))
    const china = partners.rows[0]
    lines.push(
      `Товарный экспорт ${concentration.year} года держится на рудах и металлах: ${fmtNum(metals.pct, 1)}% при сумме трёх опубликованных групп ${fmtNum(concentration.sum, 1)}%. Индекс по этим группам лежит между ${fmtNum(concentration.lower, 3)} и ${fmtNum(concentration.upper, 3)}: нижняя граница, если остаток ${fmtNum(concentration.residual, 1)}% распылён, верхняя — если остаток одна корзина. Это не индекс по строкам HS. Крупнейший партнёр BACI ${partners.year} — ${china.name}, ${fmtShare(china.pct)}% суммы партнёров. Это концентрация покупателя, не товара.`,
    )
  }
  if (statuteView) {
    lines.push(
      `Закон о финансах 2025 свёрстан в равновесии: ${fmtNum(statuteView.totals.law2025BillionFc, 1)} млрд FC, в тексте эквивалент ${fmtNum(statuteView.totals.law2025BillionUsdStated, 1)} млрд долларов. Кассовое исполнение и резервы в месяцах импорта в выпуск не входят — допущенного ряда для них нет. Эквивалент в долларах остаётся цитатой министерства, а не пересчётом по курсу IFS.`,
    )
  }
  if (beside?.gap2024 && statuteView) {
    const y2023 = beside.pairs.find((pair) => pair.year === 2023)
    const y2024 = beside.gap2024
    lines.push(
      `Реальный рост WDI: ${fmtNum(y2023.wdiOneDecimal, 1)}% в 2023 и ${fmtNum(y2024.wdiOneDecimal, 1)}% в 2024. Рядом курс закона, не курс IFS: ${fmtNum(y2023.lawFx, 1)} FC за доллар в колонке 2023 historique и ${fmtNum(y2024.lawFx, 1)} в колонке 2024 actualisé. Колонка закона по росту 2024 года (${fmtNum(y2024.lawGrowth, 1)}%) расходится с точным WDI на ${fmtNum(y2024.gap, 3)} процентного пункта при округлении разности до трёх знаков. ${forSale ? 'Выпуск можно предлагать: каждый ряд внутри него в реестре допущен в PDF.' : 'Выпуск на продажу не выставляется: внутри остался неклассифицированный или не допущенный ряд.'}`,
    )
  }
  return lines
}
