/**
 * Реестр прав: строка на ряд и канал (pdf, table, api).
 * Выпуск не продаётся, пока каждый ряд внутри него не классифицирован
 * и не допущен в этот канал.
 */

export const CHANNELS = ['pdf', 'table', 'api']

export function seriesById(registry, seriesId) {
  return (registry.series ?? []).find((series) => series.id === seriesId) ?? null
}

export function channelRow(registry, seriesId, channel) {
  return (
    (registry.rows ?? []).find(
      (row) => row.seriesId === seriesId && row.channel === channel,
    ) ?? null
  )
}

export function seriesIdForIndicator(registry, indicator) {
  if (!indicator) return null
  for (const series of registry.series ?? []) {
    if ((series.indicators ?? []).includes(indicator)) return series.id
    if ((series.prefixes ?? []).some((prefix) => indicator.startsWith(prefix))) {
      return series.id
    }
  }
  return null
}

/** Допуск ряда в канал. Нет строки — не классифицирован, значит не допущен. */
export function seriesAllowed(registry, seriesId, channel) {
  const row = channelRow(registry, seriesId, channel)
  return Boolean(row && row.decision === 'allowed')
}

export function indicatorAllowed(registry, indicator, channel) {
  const seriesId = seriesIdForIndicator(registry, indicator)
  if (!seriesId) return false
  return seriesAllowed(registry, seriesId, channel)
}

/**
 * @param {object} registry
 * @param {{ id?: string, channel: string, seriesIds: string[] }} release
 */
export function releaseForSale(registry, release) {
  const blockers = []
  const seriesIds = release?.seriesIds ?? []
  if (!seriesIds.length) {
    blockers.push({ seriesId: '', reason: 'empty' })
  }
  for (const seriesId of seriesIds) {
    const row = channelRow(registry, seriesId, release.channel)
    if (!row) blockers.push({ seriesId, reason: 'unclassified' })
    else if (row.decision !== 'allowed') {
      blockers.push({ seriesId, reason: row.decision, commercialUse: row.commercialUse })
    }
  }
  return { forSale: blockers.length === 0, blockers }
}
