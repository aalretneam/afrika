import { formatUsdMillion } from '../data'
import type { DefenseYear } from '../types'

/** Точная величина WDI: млрд с тремя знаками или млн с одним, без округления до $0,1 млрд. */
export function formatWdiUsd(v: number): string {
  const abs = Math.abs(v)
  if (abs >= 1e9) {
    return `$${(v / 1e9).toFixed(3).replace('.', ',')} млрд`
  }
  return `${(v / 1e6).toFixed(1).replace('.', ',')} млн USD`
}

export function defenseYearLabel(b: DefenseYear): string {
  if (b.observationYear != null && b.observationYear !== b.year) {
    return `${b.year} (набл. ${b.observationYear})`
  }
  return String(b.observationYear ?? b.year)
}

export function defenseAmount(
  b: DefenseYear,
  locale: 'ru' | 'en' = 'ru',
): string {
  if (b.usdMillion == null && b.exactUsd == null) {
    return formatUsdMillion(null, locale)
  }
  if (b.milexBasis === 'wdi' && b.exactUsd != null) {
    return formatWdiUsd(b.exactUsd)
  }
  const published = formatUsdMillion(b.usdMillion, locale)
  if (b.milexBasis === 'published-rounding' && b.exactUsd != null) {
    return `${published} · точная величина WDI: ${formatWdiUsd(b.exactUsd)}`
  }
  return published
}
