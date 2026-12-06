import journalFile from '../data/observation-journal.json'
import recordsFile from '../data/observations.json'
import type { CountryProfile, DefenseYear, MetricSeries, ShareBar } from '../types'
import { rankPartners, type RankShare } from './tradeRank'

export type ObservationDirection = 'export' | 'import' | 'none'
export type ObservationStatus = 'reported' | 'estimate' | 'gap'

/** Одна запись числа. Ключ: территория, показатель, направление, период, версия. */
export interface Observation {
  territory: string
  indicator: string
  direction: ObservationDirection
  period: string
  version: string
  value: number | null
  unit: string
  observation_year: number | null
  source_release: string
  retrieved_at: string
  source_url: string
  status: ObservationStatus
  label?: string
  partner_iso3?: string
}

export interface JournalSide {
  version: string
  value: number | null
  unit: string
  label?: string
}

export interface JournalEntry {
  territory: string
  indicator: string
  direction: ObservationDirection
  period: string
  previous: JournalSide
  next: JournalSide
  basis: string
}

const observations = recordsFile as Observation[]
const journal = journalFile.entries as JournalEntry[]

const byKey = new Map<string, Observation[]>()
for (const row of observations) {
  const key = `${row.territory}|${row.indicator}`
  const bag = byKey.get(key)
  if (bag) bag.push(row)
  else byKey.set(key, [row])
}

function rowsFor(territory: string, indicator: string): Observation[] {
  return byKey.get(`${territory}|${indicator}`) ?? []
}

export function conflictsFor(territory: string, indicator?: string): JournalEntry[] {
  return journal.filter(
    (entry) =>
      entry.territory === territory &&
      (indicator == null || entry.indicator === indicator),
  )
}

function fmtUsd(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(3).replace('.', ',')} млрд`
  if (abs >= 1e6) return `$${(value / 1e6).toFixed(1).replace('.', ',')} млн`
  return String(value)
}

function sideText(side: JournalSide): string {
  if (side.label) return side.label
  if (side.value == null) return 'нет данных'
  if (side.unit === 'USD') return fmtUsd(side.value)
  return `${side.value} ${side.unit}`.trim()
}

/** Текст конфликта для графика: прежнее, новое, основание. */
export function conflictNote(territory: string, indicator: string): string | null {
  const entries = conflictsFor(territory, indicator)
  if (!entries.length) return null
  return entries
    .map(
      (entry) =>
        `Две версии за ${entry.period}: прежнее ${sideText(entry.previous)} (${entry.previous.version}), новое ${sideText(entry.next)} (${entry.next.version}). Основание: ${entry.basis}`,
    )
    .join(' ')
}

function findRawSeries(country: CountryProfile, id: string): MetricSeries | undefined {
  return (
    country.socioeconomics?.series?.find((s) => s.id === id) ??
    country.currency?.series?.find((s) => s.id === id)
  )
}

/** График читает точки из записи наблюдения, а не из сырого ряда. */
export function readSeries(country: CountryProfile, id: string): MetricSeries | undefined {
  const raw = findRawSeries(country, id)
  const rows = rowsFor(country.iso3, id).filter(
    (row) => row.status !== 'estimate' && row.value != null && row.observation_year != null,
  )
  if (!rows.length) return raw
  const byYear = new Map<number, Observation>()
  for (const row of rows) {
    const year = row.observation_year as number
    const prev = byYear.get(year)
    if (!prev) {
      byYear.set(year, row)
      continue
    }
    const rawPoint = raw?.points.find((point) => point.year === year)
    if (
      rawPoint &&
      Math.abs((row.value ?? 0) - rawPoint.value) <
        Math.abs((prev.value ?? 0) - rawPoint.value)
    ) {
      byYear.set(year, row)
    }
  }
  const sample = [...byYear.values()][0]
  const extra = conflictNote(country.iso3, id)
  const note = [raw?.note, extra].filter(Boolean).join(' ')
  return {
    id,
    label: raw?.label || sample.label || id,
    unit: sample.unit || raw?.unit || '',
    points: [...byYear.values()]
      .sort((a, b) => (a.observation_year ?? 0) - (b.observation_year ?? 0))
      .map((row) => ({ year: row.observation_year as number, value: row.value as number })),
    asOf: raw?.asOf,
    sourceUrl: sample.source_url || raw?.sourceUrl,
    note: note || undefined,
    proxy: raw?.proxy,
  }
}

/** Бюджет обороны: точная величина — запись milex. Округление на карточке не подменяется. */
export function readDefense(country: CountryProfile): DefenseYear[] {
  return (country.defenseBudget ?? []).map((row) => {
    const year = row.observationYear ?? row.year
    const hit = rowsFor(country.iso3, 'milex').find(
      (item) =>
        item.observation_year === year &&
        item.status !== 'estimate' &&
        item.value != null &&
        (item.version.startsWith('WDI') || item.source_url === row.sourceUrl),
    )
    if (!hit || hit.value == null) return row
    return {
      ...row,
      observationYear: hit.observation_year ?? year,
      exactUsd: hit.value,
      sourceUrl: row.sourceUrl || hit.source_url,
    }
  })
}

export function readPartnerRank(
  country: CountryProfile,
  direction: 'export' | 'import',
): RankShare[] {
  const rows = observations.filter(
    (row) =>
      row.territory === country.iso3 &&
      row.direction === direction &&
      row.indicator.startsWith('trade.partner.') &&
      row.status === 'reported',
  )
  const byVersion = new Map<string, Observation[]>()
  for (const row of rows) {
    const bag = byVersion.get(row.version) ?? []
    bag.push(row)
    byVersion.set(row.version, bag)
  }
  let best: Observation[] = []
  for (const bag of byVersion.values()) {
    if (bag.length > best.length) best = bag
  }
  const trade = (country.trade ?? []).find((row) => row.role === direction)
  const ranked = rankPartners(
    best.map((row) => ({
      name: row.label || row.partner_iso3 || row.indicator,
      iso3: row.partner_iso3,
      pct: row.value,
    })),
  ).slice(0, 5)
  return ranked.map((share) => {
    const src = (trade?.partnerShares ?? []).find(
      (item) =>
        (share.iso3 && item.iso3 === share.iso3) || item.name === share.name,
    )
    const same =
      src?.pct != null &&
      share.pct != null &&
      Math.abs(src.pct - share.pct) < 0.051
    return { ...share, valueUsd: same ? src?.valueUsd : null }
  })
}

export function readPartnerSlice(
  country: CountryProfile,
  direction: 'export' | 'import',
): { year?: string; sourceUrl?: string; release?: string } {
  const ranked = observations.filter(
    (row) =>
      row.territory === country.iso3 &&
      row.direction === direction &&
      row.indicator.startsWith('trade.partner.') &&
      row.status === 'reported',
  )
  const row = ranked[0]
  if (!row) return {}
  return {
    year: row.observation_year != null ? String(row.observation_year) : row.period,
    sourceUrl: row.source_url || undefined,
    release: row.source_release,
  }
}

export function readPartnerBars(
  country: CountryProfile,
  direction: 'export' | 'import',
): ShareBar[] {
  return readPartnerRank(country, direction)
    .filter((share) => share.pct != null)
    .map((share) => ({
      name: share.name,
      pct: share.pct as number,
      valueLabel: share.valueUsd ?? undefined,
    }))
}

const COMMODITY: { indicator: string; name: string }[] = [
  { indicator: 'wdi:TX.VAL.FUEL.ZS.UN', name: 'Топливо' },
  { indicator: 'wdi:TX.VAL.FOOD.ZS.UN', name: 'Продовольствие' },
  { indicator: 'wdi:TX.VAL.MMTL.ZS.UN', name: 'Руды/металлы' },
]

export interface CommodityChart {
  bars: ShareBar[]
  asOf?: string
  sourceUrl?: string
  note: string
}

/** Столбцы структуры экспорта: один год, если он общий, иначе год у каждого столбца. */
export function readCommodityChart(country: CountryProfile): CommodityChart | null {
  const latest: { name: string; pct: number; year: number; url: string; release: string }[] = []
  for (const item of COMMODITY) {
    const points = rowsFor(country.iso3, item.indicator).filter(
      (row) => row.direction === 'export' && row.value != null && row.observation_year != null,
    )
    if (!points.length) continue
    const point = points.reduce((a, b) =>
      (a.observation_year ?? 0) >= (b.observation_year ?? 0) ? a : b,
    )
    latest.push({
      name: item.name,
      pct: point.value as number,
      year: point.observation_year as number,
      url: point.source_url,
      release: point.source_release,
    })
  }
  if (!latest.length) return null
  const years = new Set(latest.map((item) => item.year))
  const oneYear = years.size === 1
  return {
    bars: latest.map((item) => ({
      name: oneYear ? item.name : `${item.name} (${item.year})`,
      pct: item.pct,
    })),
    asOf: oneYear ? String(latest[0].year) : undefined,
    sourceUrl: latest[0].url,
    note: oneYear
      ? `${latest[0].release}. Один год: ${latest[0].year}.`
      : `${latest[0].release}. Годы столбцов не совпали: ${[...years].sort().join(', ')}.`,
  }
}

export function readFactSeries(territory: string, code: string): MetricSeries | null {
  const rows = rowsFor(territory, `wdi:${code}`).filter(
    (row) => row.status === 'reported' && row.value != null && row.observation_year != null,
  )
  if (!rows.length) return null
  const byYear = new Map<number, Observation>()
  for (const row of rows) byYear.set(row.observation_year as number, row)
  const sample = [...byYear.values()][0]
  const years = [...byYear.keys()].sort((a, b) => a - b)
  return {
    id: `wdi:${code}`,
    label: sample.label || code,
    unit: sample.unit,
    points: years.map((year) => ({ year, value: byYear.get(year)?.value as number })),
    asOf: years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0]),
    sourceUrl: sample.source_url,
    note: sample.source_release,
  }
}

export function observationCount(): number {
  return observations.length
}
