import {
  conflictNote,
  readCommodityChart,
  readPartnerBars,
  readPartnerSlice,
  readSeries,
} from './observations'
import type { CountryProfile, DecisionMaker, MetricSeries } from '../types'

export const ND = 'нет данных'

export function hyphenate(text: string): string {
  return text
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/ {2,}/g, ' ')
    .trim()
}

export function fmtNum(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',')
}

export function fmtPct(value: number): string {
  return `${fmtNum(value, 1)}%`
}

export function fmtExactUsd(value: number): string {
  const negative = value < 0
  const cents = Math.round(Math.abs(value) * 100) / 100
  const [whole, frac] = cents.toFixed(2).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const body = frac === '00' ? grouped : `${grouped},${frac}`
  return `${negative ? '-' : ''}${body} долларов`
}

export function fmtCompactUsd(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e9) return `${sign}${fmtNum(abs / 1e9, 1)} млрд долларов`
  if (abs >= 1e6) return `${sign}${fmtNum(abs / 1e6, 1)} млн долларов`
  return fmtExactUsd(value)
}

export interface ObservedPoint {
  year: number
  value: number
  prev: { year: number; value: number } | null
  sourceUrl?: string
  unit: string
  note?: string
}

export function observed(country: CountryProfile, id: string): ObservedPoint | null {
  const series = readSeries(country, id)
  if (!series?.points.length) return null
  const points = [...series.points].sort((a, b) => a.year - b.year)
  const last = points[points.length - 1]
  const prev = points.length > 1 ? points[points.length - 2] : null
  return {
    year: last.year,
    value: last.value,
    prev,
    sourceUrl: series.sourceUrl,
    unit: series.unit,
    note: series.note,
  }
}

export function chartable(country: CountryProfile, id: string): MetricSeries | null {
  const series = readSeries(country, id)
  if (!series || series.points.length < 2) return null
  return series
}

export function seriesConflict(country: CountryProfile, id: string): string | null {
  const note = conflictNote(country.iso3, id)
  return note ? hyphenate(note) : null
}

export function topExportShare(country: CountryProfile): { name: string; pct: number; year?: string } | null {
  const chart = readCommodityChart(country)
  if (!chart?.bars.length) return null
  const top = [...chart.bars].sort((a, b) => b.pct - a.pct)[0]
  return { name: hyphenate(top.name), pct: top.pct, year: chart.asOf }
}

export function topPartner(
  country: CountryProfile,
  direction: 'export' | 'import',
): { name: string; pct: number; year?: string; sourceUrl?: string } | null {
  const bars = readPartnerBars(country, direction)
  const top = bars[0]
  if (!top) return null
  const slice = readPartnerSlice(country, direction)
  return { name: hyphenate(top.name), pct: top.pct, year: slice.year, sourceUrl: slice.sourceUrl }
}

/** Две записи карточки с одной ролью и разными именами не схлопываются. */
export function roleNameClashes(makers: DecisionMaker[] | undefined): string[] {
  const byRole = new Map<string, Set<string>>()
  for (const maker of makers ?? []) {
    const name = maker.name?.trim()
    const role = maker.role?.trim()
    if (!name || !role) continue
    const bag = byRole.get(role) ?? new Set<string>()
    bag.add(name)
    byRole.set(role, bag)
  }
  const lines: string[] = []
  for (const [role, names] of byRole) {
    if (names.size > 1) lines.push(`${hyphenate(role)}: ${[...names].map(hyphenate).join('; ')}`)
  }
  return lines
}
