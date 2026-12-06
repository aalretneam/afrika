import recordsFile from '../data/observations.json'
import type { Observation, ObservationDirection } from './observations'

/** Показатели, которые не красят карту: партнёрские доли и разовые факты. */
const SKIP_PREFIX = ['trade.partner.', 'fact:']

export interface IndicatorUnit {
  unit: string
  years: number[]
  territories: number
}

export interface IndicatorChoice {
  key: string
  indicator: string
  direction: ObservationDirection
  label: string
  units: IndicatorUnit[]
}

export interface MapCell {
  iso3: string
  value: number
  unit: string
  year: number
  sourceUrl: string
  sourceRelease: string
  label: string
}

export interface AlignedCell {
  iso3: string
  value: number | null
  sourceUrl: string | null
  sourceRelease: string | null
  latestYear: number | null
}

export interface Alignment {
  year: number
  unit: string
  label: string
  cells: AlignedCell[]
  /** max(последний год) − min(последний год). null, если сравнивать нечего. */
  gap: number | null
  gapFrom: number | null
  gapTo: number | null
}

interface Bucket {
  indicator: string
  direction: ObservationDirection
  label: string
  /** unit → year → territory → reported observation */
  grid: Map<string, Map<number, Map<string, Observation>>>
}

const records = recordsFile as Observation[]

function indicatorKey(indicator: string, direction: ObservationDirection): string {
  return `${indicator}|${direction}`
}

function isSkipped(indicator: string): boolean {
  return SKIP_PREFIX.some((prefix) => indicator.startsWith(prefix))
}

const buckets = new Map<string, Bucket>()
/** Ячейки, где две reported-величины разошлись: не выбираем одну из них. */
const conflicts = new Set<string>()

for (const row of records) {
  if (row.status !== 'reported' || row.value == null || row.observation_year == null) continue
  if (isSkipped(row.indicator)) continue
  const key = indicatorKey(row.indicator, row.direction)
  let bucket = buckets.get(key)
  if (!bucket) {
    bucket = {
      indicator: row.indicator,
      direction: row.direction,
      label: row.label?.trim() || row.indicator,
      grid: new Map(),
    }
    buckets.set(key, bucket)
  } else if (row.label?.trim() && bucket.label === bucket.indicator) {
    bucket.label = row.label.trim()
  }
  const unit = row.unit
  let byYear = bucket.grid.get(unit)
  if (!byYear) {
    byYear = new Map()
    bucket.grid.set(unit, byYear)
  }
  const year = row.observation_year
  let byTerritory = byYear.get(year)
  if (!byTerritory) {
    byTerritory = new Map()
    byYear.set(year, byTerritory)
  }
  const cellKey = `${key}|${unit}|${year}|${row.territory}`
  if (conflicts.has(cellKey)) continue
  const prev = byTerritory.get(row.territory)
  if (prev && prev.value !== row.value) {
    byTerritory.delete(row.territory)
    conflicts.add(cellKey)
    continue
  }
  if (!prev) byTerritory.set(row.territory, row)
}

function territoryCount(byYear: Map<number, Map<string, Observation>>): number {
  const ids = new Set<string>()
  for (const byTerritory of byYear.values()) {
    for (const iso of byTerritory.keys()) ids.add(iso)
  }
  return ids.size
}

function buildChoices(): IndicatorChoice[] {
  const raw: IndicatorChoice[] = []
  for (const [key, bucket] of buckets) {
    const units: IndicatorUnit[] = []
    for (const [unit, byYear] of bucket.grid) {
      const territories = territoryCount(byYear)
      if (territories < 1) continue
      units.push({
        unit,
        years: [...byYear.keys()].sort((a, b) => b - a),
        territories,
      })
    }
    const covered = new Set<string>()
    for (const byYear of bucket.grid.values()) {
      for (const byTerritory of byYear.values()) {
        for (const iso of byTerritory.keys()) covered.add(iso)
      }
    }
    if (covered.size < 2 || !units.length) continue
    units.sort((a, b) => b.territories - a.territories || a.unit.localeCompare(b.unit, 'ru'))
    raw.push({
      key,
      indicator: bucket.indicator,
      direction: bucket.direction,
      label: bucket.label,
      units,
    })
  }
  const labelCount = new Map<string, number>()
  for (const choice of raw) {
    labelCount.set(choice.label, (labelCount.get(choice.label) ?? 0) + 1)
  }
  for (const choice of raw) {
    if ((labelCount.get(choice.label) ?? 0) > 1) {
      choice.label = `${choice.label} · ${choice.indicator}`
    }
  }
  raw.sort((a, b) => a.label.localeCompare(b.label, 'ru'))
  return raw
}

const choices = buildChoices()
const byKey = new Map(choices.map((choice) => [choice.key, choice]))

export function indicatorChoices(): IndicatorChoice[] {
  return choices
}

export function choiceByKey(key: string): IndicatorChoice | undefined {
  return byKey.get(key)
}

export function defaultIndicatorSelection(): { key: string; unit: string; year: number } {
  const electricity = byKey.get('electricity|none')
  const choice = electricity ?? choices[0]
  const unit = choice?.units[0]
  return {
    key: choice?.key ?? '',
    unit: unit?.unit ?? '',
    year: unit?.years[0] ?? 0,
  }
}

export function selectionFor(key: string, unit?: string): { unit: string; year: number } | null {
  const choice = byKey.get(key)
  if (!choice || !choice.units.length) return null
  const picked = choice.units.find((item) => item.unit === unit) ?? choice.units[0]
  return { unit: picked.unit, year: picked.years[0] ?? 0 }
}

function gridAt(key: string, unit: string, year: number): Map<string, Observation> | undefined {
  return buckets.get(key)?.grid.get(unit)?.get(year)
}

export function cellsFor(key: string, year: number, unit: string): MapCell[] {
  const byTerritory = gridAt(key, unit, year)
  if (!byTerritory) return []
  const cells: MapCell[] = []
  for (const [iso3, row] of byTerritory) {
    if (row.value == null) continue
    cells.push({
      iso3,
      value: row.value,
      unit: row.unit,
      year: row.observation_year ?? year,
      sourceUrl: row.source_url,
      sourceRelease: row.source_release,
      label: row.label?.trim() || choiceByKey(key)?.label || key,
    })
  }
  return cells
}

export function alignCountries(
  iso3s: string[],
  key: string,
  year: number,
  unit: string,
): Alignment {
  const choice = choiceByKey(key)
  const byYear = buckets.get(key)?.grid.get(unit)
  const atYear = byYear?.get(year)
  const cells: AlignedCell[] = iso3s.map((iso3) => {
    const row = atYear?.get(iso3)
    let latestYear: number | null = null
    if (byYear) {
      for (const [y, byTerritory] of byYear) {
        if (!byTerritory.has(iso3)) continue
        if (latestYear == null || y > latestYear) latestYear = y
      }
    }
    return {
      iso3,
      value: row?.value ?? null,
      sourceUrl: row?.source_url ?? null,
      sourceRelease: row?.source_release ?? null,
      latestYear,
    }
  })
  const latest = cells
    .map((cell) => cell.latestYear)
    .filter((y): y is number => y != null)
  let gap: number | null = null
  let gapFrom: number | null = null
  let gapTo: number | null = null
  if (latest.length >= 2) {
    gapFrom = Math.min(...latest)
    gapTo = Math.max(...latest)
    gap = gapTo - gapFrom
    if (gap === 0) gap = null
  }
  return {
    year,
    unit,
    label: choice?.label ?? key,
    cells,
    gap,
    gapFrom,
    gapTo,
  }
}

/** Число из записи, без нового округления до «красивого» класса. */
export function formatObserved(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const neg = value < 0
  const text = Math.abs(value).toLocaleString('en-US', {
    maximumFractionDigits: 10,
    useGrouping: false,
  })
  const [intPart, frac] = text.split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const body = frac ? `${grouped},${frac}` : grouped
  return neg ? `−${body}` : body
}

/**
 * Медь, не мятный слой насыщенности.
 * t = 0 у минимума наблюдаемых значений, t = 1 у максимума.
 */
export function fillFromIndicator(t: number, theme: 'light' | 'dark' = 'light'): string {
  const clamped = Math.max(0, Math.min(1, t))
  const h = 28
  if (theme === 'light') {
    const s = 38 + clamped * 42
    const l = 86 - clamped * 44
    return `hsl(${h} ${s}% ${l}%)`
  }
  const s = 26 + clamped * 40
  const l = 18 + clamped * 28
  return `hsl(${h} ${s}% ${l}%)`
}

export function noObservationFill(theme: 'light' | 'dark' = 'light'): string {
  return theme === 'light' ? '#c5c1b7' : '#3a403c'
}

export function indicatorScale(cells: MapCell[]): { min: number; max: number } | null {
  if (!cells.length) return null
  let min = cells[0].value
  let max = cells[0].value
  for (const cell of cells) {
    if (cell.value < min) min = cell.value
    if (cell.value > max) max = cell.value
  }
  return { min, max }
}

export function yearGapLabel(
  gap: number,
  from: number,
  to: number,
  locale: 'ru' | 'en',
): string {
  if (locale === 'en') {
    const word = gap === 1 ? 'year' : 'years'
    return `Latest observations differ by ${gap} ${word} (${from}–${to}).`
  }
  const n = Math.abs(gap)
  const mod100 = n % 100
  const mod10 = n % 10
  let word = 'лет'
  if (mod100 < 11 || mod100 > 14) {
    if (mod10 === 1) word = 'год'
    else if (mod10 >= 2 && mod10 <= 4) word = 'года'
  }
  return `Последние наблюдения разъехались на ${n} ${word} (${from}–${to}).`
}
