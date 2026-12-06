export const CHANNELS: readonly ['pdf', 'table', 'api']

export interface RightsSeries {
  id: string
  supplier: string
  license: string
  commercialUse: string
  indicators: string[]
  prefixes: string[]
  termsUrl: string
  sourceUrl: string
  attribution: string
  basis: string
}

export interface RightsRow {
  seriesId: string
  channel: 'pdf' | 'table' | 'api'
  use: string
  decision: 'allowed' | 'not_allowed'
  commercialUse: string
  license: string
  supplier: string
}

export interface RightsRegistry {
  updated: string
  termsChecked: string
  channels: string[]
  series: RightsSeries[]
  rows: RightsRow[]
  releases: { id: string; channel: string; seriesIds: string[]; offeredForSale?: boolean }[]
}

export interface SaleBlocker {
  seriesId: string
  reason: string
  commercialUse?: string
}

export function seriesById(
  registry: RightsRegistry,
  seriesId: string,
): RightsSeries | null

export function channelRow(
  registry: RightsRegistry,
  seriesId: string,
  channel: string,
): RightsRow | null

export function seriesIdForIndicator(
  registry: RightsRegistry,
  indicator: string,
): string | null

export function seriesAllowed(
  registry: RightsRegistry,
  seriesId: string,
  channel: string,
): boolean

export function indicatorAllowed(
  registry: RightsRegistry,
  indicator: string,
  channel: string,
): boolean

export function releaseForSale(
  registry: RightsRegistry,
  release: { id?: string; channel: string; seriesIds: string[] },
): { forSale: boolean; blockers: SaleBlocker[] }
