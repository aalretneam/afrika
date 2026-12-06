import type { EconomyFact, MetricSeries, ShareBar } from '../types'
import { indicatorCode, unitForIndicator } from './indicatorUnits'
import { readFactSeries } from './observations'

/** Визуализация остатка «Показатели вне графиков»: ряды и срезы, без выдуманных чисел. */

export interface OffChartNote {
  label: string
  value: string
  asOf?: string
}

export interface OffChartBarGroup {
  id: string
  title: string
  bars: ShareBar[]
  asOf?: string
  sourceUrl?: string
  note?: string
  scale: 'share' | 'magnitude'
}

export interface OffChartVisual {
  lines: MetricSeries[]
  bars: OffChartBarGroup[]
  notes: OffChartNote[]
}

const SERIES_ORDER = [
  'gdpPpp',
  'gdpPerCapita',
  'unemployment',
  'inflation',
  'lifeExpectancy',
  'urbanisation',
]

/** Подпись факта → id ряда, который уже может быть на графике выше. */
const SERIES_LABEL: { id: string; test: (label: string) => boolean }[] = [
  {
    id: 'gdpUsd',
    test: (l) =>
      /ВВП \(текущие USD\)/i.test(l) ||
      /^Nominal GDP$/i.test(l) ||
      /^Номинальный ВВП$/i.test(l),
  },
  { id: 'gdpPpp', test: (l) => /ВВП PPP/i.test(l) },
  { id: 'gdpPerCapita', test: (l) => /ВВП на душу/i.test(l) },
  { id: 'population', test: (l) => /^Население$/i.test(l) || /^Population$/i.test(l) },
  { id: 'unemployment', test: (l) => /Безработица/i.test(l) },
  { id: 'inflation', test: (l) => /Инфляция CPI/i.test(l) },
  { id: 'lifeExpectancy', test: (l) => /продолжительность жизни/i.test(l) },
  { id: 'urbanisation', test: (l) => /Городское население/i.test(l) },
  {
    id: 'electricity',
    test: (l) => /Доступ к электроэнергии|Electricity access/i.test(l),
  },
  {
    id: 'milex',
    test: (l) => /Военные расходы|Military expenditure|\bMilex\b/i.test(l),
  },
  { id: 'hdi', test: (l) => /\bHDI\b/i.test(l) },
  { id: 'fxUsd', test: (l) => /LCU за 1 USD|Изменение к USD/i.test(l) },
]

function seriesIdForLabel(label: string): string | undefined {
  return SERIES_LABEL.find((m) => m.test(label))?.id
}

/** Чистое число: проценты, деньги со шкалой, годы жизни. Проза и «нет данных» — нет. */
export function isCleanNumeric(segment: string): boolean {
  if (/нет данных/i.test(segment)) return false
  const rest = segment
    .replace(/[≈~∼]/g, '')
    .replace(/[$€£]/g, '')
    .replace(/[-+]/g, '')
    .replace(/\d[\d\s\u00a0\u202f.,]*/g, '')
    .replace(/%/g, '')
    .replace(/трлн|млрд|млн|тыс\.?/gi, '')
    .replace(/лет/gi, '')
    .replace(/[\s.,;:()/]/g, '')
  return rest.length === 0
}

export function parseNumericToken(raw: string): number | null {
  const s = raw.trim()
  if (!s || !isCleanNumeric(s)) return null
  const m = s.match(/[-+]?\d[\d\s\u00a0\u202f.,]*/)
  if (!m) return null
  let num = m[0].replace(/[\s\u00a0\u202f]/g, '')
  if (num.includes(',') && num.includes('.')) {
    if (num.lastIndexOf(',') < num.lastIndexOf('.')) num = num.replace(/,/g, '')
    else num = num.replace(/\./g, '').replace(',', '.')
  } else if (num.includes(',')) {
    const parts = num.split(',')
    if (parts.length === 2 && parts[1].length <= 2) {
      num = `${parts[0].replace(/\./g, '')}.${parts[1]}`
    } else num = num.replace(/,/g, '')
  }
  const v = Number(num)
  if (!Number.isFinite(v)) return null
  let scale = 1
  if (/трлн/i.test(s)) scale = 1e12
  else if (/млрд/i.test(s)) scale = 1e9
  else if (/млн/i.test(s)) scale = 1e6
  else if (/тыс/i.test(s)) scale = 1e3
  return v * scale
}

function unitOf(sample: string): string {
  if (/кг\/га/.test(sample)) return 'кг/га'
  if (/балл/.test(sample)) return 'баллы (1–5)'
  if (/%/.test(sample)) return '%'
  if (/лет/i.test(sample)) return 'лет'
  if (/\$|трлн|млрд|млн|тыс/i.test(sample)) return 'USD'
  return ''
}

function unitForFact(fact: EconomyFact, sample: string): string {
  if (fact.unit) return fact.unit
  const bound = unitForIndicator(indicatorCode(fact.sourceUrl))
  if (bound) return bound
  return unitOf(sample)
}

function yearWindow(asOf?: string): { start: number; end: number } | null {
  if (!asOf) return null
  const t = asOf.trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return null
  const range = t.match(/(\d{4})\s*[–—-]\s*(\d{4})/)
  if (range) {
    const start = Number(range[1])
    const end = Number(range[2])
    if (end < start) return null
    return { start, end }
  }
  const one = t.match(/(\d{4})/)
  if (!one) return null
  return { start: Number(one[1]), end: Number(one[1]) }
}

/** Год наблюдения, не штамп выгрузки `YYYY-MM-DD`. */
export function observationYear(asOf?: string): number | null {
  if (!asOf) return null
  const t = asOf.trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return null
  if (/^\d{4}$/.test(t)) return Number(t)
  return null
}

/** Годы только если они однозначно следуют из подписи: ежегодный ряд или два края. */
function assignYears(
  window: { start: number; end: number } | null,
  n: number,
): number[] | null {
  if (!window || n < 2) return null
  if (n === window.end - window.start + 1) {
    return Array.from({ length: n }, (_, i) => window.start + i)
  }
  if (n === 2 && window.end > window.start) return [window.start, window.end]
  return null
}

function extendAsOf(asOf: string | undefined, year: number): string {
  if (!asOf) return String(year)
  const range = asOf.match(/(\d{4})\s*[–—-]\s*(\d{4})/)
  if (range) {
    const start = Math.min(Number(range[1]), year)
    const end = Math.max(Number(range[2]), year)
    return `${start}–${end}`
  }
  if (/^\d{4}$/.test(asOf.trim())) {
    const y = Number(asOf)
    if (y === year) return asOf
    return `${Math.min(y, year)}–${Math.max(y, year)}`
  }
  return asOf
}

function appendInflationPoint(
  series: MetricSeries,
  fact: EconomyFact | null | undefined,
): MetricSeries {
  if (!fact || series.id !== 'inflation' || fact.value.includes('→')) return series
  const year = observationYear(fact.asOf || fact.year)
  const value = parseNumericToken(fact.value)
  if (year == null || value == null) return series
  if (series.points.some((p) => p.year === year)) return series
  return {
    ...series,
    asOf: extendAsOf(series.asOf, year),
    points: [...series.points, { year, value }],
  }
}

/** Короткая подпись бара: полное имя не влезает в ось, точное значение — в тултипе. */
function shortLabel(label: string): string {
  if (/Бедность \(нац/.test(label)) return 'Бедность нац.'
  if (/\$3[,.]00/.test(label)) return 'Бедность $3,00'
  if (/\$4[,.]20/.test(label)) return 'Бедность $4,20'
  if (/\$2[,.]15/.test(label)) return 'Бедность $2,15'
  if (/\$3[,.]65/.test(label)) return 'Бедность $3,65'
  if (/^Госдолг/.test(label)) return 'Госдолг'
  if (/Внешний долг/.test(label)) return 'Внеш. долг'
  if (/Инфляция CPI/.test(label)) return 'Инфляция'
  if (/FDI/.test(label)) return 'FDI, % ВВП'
  if (/ВВП PPP/.test(label)) return 'ВВП PPP'
  if (/ВВП на душу/.test(label)) return 'ВВП на душу'
  if (/ВВП \(текущие/.test(label)) return 'ВВП USD'
  if (/резерв/i.test(label)) return 'Резервы'
  return label.length > 18 ? `${label.slice(0, 17)}…` : label
}

function uniq(values: (string | undefined)[]): string | undefined {
  const xs = [...new Set(values.filter((v): v is string => Boolean(v && v.trim())))]
  return xs.length === 1 ? xs[0] : undefined
}

function magnitudeBand(v: number): string {
  const a = Math.abs(v)
  if (a < 1e6) return 'small'
  if (a < 1e9) return 'm'
  if (a < 1e12) return 'b'
  return 't'
}

export function visualizeLeftoverFacts(args: {
  territory?: string
  facts: EconomyFact[]
  series?: MetricSeries[]
  /** Ряды, уже нарисованные выше — не повторять и не дублировать их факты. */
  excludeSeriesIds?: Set<string>
  /** Точечный CPI новее ряда (факт валютного блока), если год ещё не в серии. */
  appendInflation?: EconomyFact | null
  snapshotTitle: string
  levelTitle: string
}): OffChartVisual {
  const exclude = args.excludeSeriesIds ?? new Set<string>()
  const facts = args.facts ?? []
  const consumed = new Set<number>()

  const prepared = (args.series ?? [])
    .filter((s) => !exclude.has(s.id))
    .map((s) => appendInflationPoint(s, args.appendInflation))

  const plotted = prepared
    .filter((s) => (s.points?.length ?? 0) >= 2)
    .sort((a, b) => {
      const ia = SERIES_ORDER.indexOf(a.id)
      const ib = SERIES_ORDER.indexOf(b.id)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })

  const plottedIds = new Set(plotted.map((s) => s.id))

  facts.forEach((f, i) => {
    const id = seriesIdForLabel(f.label)
    if (!id) return
    if (exclude.has(id) || plottedIds.has(id)) consumed.add(i)
  })

  const lines: MetricSeries[] = plotted.map((s) => ({
    ...s,
    points: [...s.points],
  }))
  const snapshot: { fact: EconomyFact; value: number }[] = []
  const magnitudes: { fact: EconomyFact; value: number }[] = []
  const notes: OffChartNote[] = []

  const pushNote = (f: EconomyFact) => {
    notes.push({
      label: f.label,
      value: f.value || 'нет данных',
      asOf: f.asOf || f.year,
    })
  }

  facts.forEach((f, i) => {
    if (consumed.has(i)) return
    const code = indicatorCode(f.sourceUrl)
    if (args.territory && code) {
      const stored = readFactSeries(args.territory, code)
      if (stored && stored.points.length >= 2) {
        lines.push({
          ...stored,
          label: f.label,
          sourceUrl: f.sourceUrl || stored.sourceUrl,
          note: f.note || stored.note,
        })
        return
      }
      if (stored && stored.points.length === 1) {
        const only = stored.points[0]
        const stamped = { ...f, asOf: String(only.year), year: String(only.year) }
        if (stored.unit === '%') snapshot.push({ fact: stamped, value: only.value })
        else magnitudes.push({ fact: stamped, value: only.value })
        return
      }
    }
    const parts = f.value
      .split(/\s*→\s*/)
      .map((p) => p.trim())
      .filter(Boolean)
    if (!parts.length || !parts.every(isCleanNumeric)) {
      pushNote(f)
      return
    }
    const nums = parts.map(parseNumericToken)
    if (nums.some((n) => n == null)) {
      pushNote(f)
      return
    }
    const values = nums as number[]
    const unit = unitForFact(f, parts[0])
    const years = assignYears(yearWindow(f.asOf || f.year), values.length)
    if (years) {
      lines.push({
        id: `off:${i}:${f.label}`.slice(0, 96),
        label: f.label,
        unit,
        points: years.map((year, idx) => ({ year, value: values[idx] })),
        asOf: f.asOf || f.year,
        sourceUrl: f.sourceUrl,
        note: f.note,
      })
      return
    }
    if (values.length >= 2) {
      // Годы точек не восстанавливаются из диапазона — не выдумываем ось.
      pushNote(f)
      return
    }
    if (unit === '%') snapshot.push({ fact: f, value: values[0] })
    else magnitudes.push({ fact: f, value: values[0] })
  })

  const bars: OffChartBarGroup[] = []
  if (snapshot.length) {
    const yearOf = (f: EconomyFact) => (f.asOf || f.year || '').trim()
    const sameYear = uniq(snapshot.map((s) => yearOf(s.fact)))
    bars.push({
      id: 'snapshot',
      title: args.snapshotTitle,
      asOf: sameYear,
      sourceUrl: uniq(snapshot.map((s) => s.fact.sourceUrl)),
      note: uniq(snapshot.map((s) => s.fact.note)),
      scale: 'share',
      bars: snapshot.map((s) => ({
        name: shortLabel(s.fact.label),
        pct: s.value,
        valueLabel: sameYear ? undefined : yearOf(s.fact) || undefined,
      })),
    })
  }

  const groups = new Map<string, typeof magnitudes>()
  for (const item of magnitudes) {
    const key = `${unitForFact(item.fact, item.fact.value)}:${magnitudeBand(item.value)}`
    const arr = groups.get(key) ?? []
    arr.push(item)
    groups.set(key, arr)
  }
  for (const [key, items] of groups) {
    if (items.length === 1) {
      const item = items[0]
      const year = (item.fact.asOf || item.fact.year || '').trim()
      const y = observationYear(year)
      bars.push({
        id: `mag:${key}:${item.fact.label}`,
        title: item.fact.label,
        asOf: year || undefined,
        sourceUrl: item.fact.sourceUrl,
        note: item.fact.note,
        scale: 'magnitude',
        bars: [
          {
            name: item.fact.value.trim() || (y != null ? String(y) : shortLabel(item.fact.label)),
            pct: item.value,
            valueLabel: item.fact.value,
          },
        ],
      })
    } else {
      bars.push({
        id: `mag:${key}`,
        title: args.levelTitle,
        sourceUrl: uniq(items.map((s) => s.fact.sourceUrl)),
        note: uniq(items.map((s) => s.fact.note)),
        scale: 'magnitude',
        bars: items.map((item) => ({
          name: shortLabel(item.fact.label),
          pct: item.value,
          valueLabel: item.fact.value,
        })),
      })
    }
  }

  return { lines, bars, notes }
}
