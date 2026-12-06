import { dataRichness } from '../data/richness'
import type { Locale } from '../i18n/messages'
import type { CountryProfile, DefenseYear } from '../types'
import { defenseAmount } from './milex'
import { readDefense } from './observations'

function nd(locale: Locale = 'ru'): string {
  return locale === 'en' ? 'no data' : 'нет данных'
}

export function latestMilex(c: CountryProfile): DefenseYear | null {
  const withVal = readDefense(c)
    .filter((b) => b.usdMillion != null || b.exactUsd != null)
    .sort(
      (a, b) =>
        (b.observationYear ?? b.year) - (a.observationYear ?? a.year),
    )
  return withVal[0] ?? null
}

export function milexLabel(c: CountryProfile, locale: Locale = 'ru'): string {
  const m = latestMilex(c)
  if (!m || (m.usdMillion == null && m.exactUsd == null)) return nd(locale)
  const year = m.observationYear ?? m.year
  return `${defenseAmount(m, locale)} (${year})`
}

function factValue(c: CountryProfile, labelPart: string): string | null {
  const facts = c.energy?.facts ?? []
  const hit = facts.find((f) =>
    f.label.toLowerCase().includes(labelPart.toLowerCase()),
  )
  if (!hit?.value) return null
  const asOf = hit.asOf || hit.year
  return asOf ? `${hit.value} (${asOf})` : hit.value
}

export function electricityMetric(c: CountryProfile, locale: Locale = 'ru'): string {
  return (
    factValue(c, 'доступ к электроэнерг') ||
    factValue(c, 'электроэнерг') ||
    clip(c.energy?.electricity, 90) ||
    nd(locale)
  )
}

export function oilMetric(c: CountryProfile, locale: Locale = 'ru'): string {
  return (
    factValue(c, 'добыча нефти') ||
    factValue(c, 'нефть') ||
    clip(c.energy?.oilProduction, 90) ||
    nd(locale)
  )
}

export function exportRoleMetric(c: CountryProfile, locale: Locale = 'ru'): string {
  return (
    factValue(c, 'нефть в экспорте') ||
    factValue(c, 'рента') ||
    clip(c.energy?.exportShare, 90) ||
    nd(locale)
  )
}

function clip(s: string | null | undefined, n: number): string | null {
  if (!s || !s.trim()) return null
  const t = s.trim()
  if (t.toLowerCase().startsWith('нет данных')) return null
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

export function richnessScore(c: CountryProfile): number {
  return dataRichness(c)
}

export function redFlagsShort(c: CountryProfile, max = 2): string {
  const flags = c.redFlags ?? []
  if (!flags.length) return '—'
  return flags
    .slice(0, max)
    .map((f) => (f.length > 70 ? `${f.slice(0, 69)}…` : f))
    .join(' · ')
}

export function topSuppliersShort(
  c: CountryProfile,
  max = 3,
  locale: Locale = 'ru',
): string {
  const list = (c.suppliers ?? []).filter(
    (s) =>
      s.confidence !== 'none' &&
      s.country !== '—' &&
      !s.items.toLowerCase().startsWith('нет данных'),
  )
  if (!list.length) return nd(locale)
  return list
    .slice(0, max)
    .map((s) => s.country)
    .join(', ')
}

export function tradeHighlight(c: CountryProfile, locale: Locale = 'ru'): string {
  const exp = c.trade?.find((t) => t.role === 'export')
  if (!exp?.partners || exp.partners.toLowerCase().includes('нет данных')) {
    const coop = (c.cooperationTop5 ?? [])
      .filter((p) => p.confidence !== 'none' && p.country !== '—')
      .slice(0, 3)
      .map((p) => p.country)
    return coop.length ? coop.join(', ') : nd(locale)
  }
  return clip(exp.partners, 100) ?? nd(locale)
}

export function countryDisplayName(
  c: CountryProfile,
  locale: Locale = 'ru',
): string {
  return locale === 'en' ? c.nameEn || c.nameRu : c.nameRu
}
