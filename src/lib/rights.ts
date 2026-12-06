import registryFile from '../data/rights-registry.json'
import {
  indicatorAllowed,
  releaseForSale,
  seriesAllowed,
  seriesById,
  seriesIdForIndicator,
  type RightsRegistry,
} from './rightsModel.mjs'

export const rightsRegistry = registryFile as RightsRegistry

export function rightsSeries(seriesId: string) {
  return seriesById(rightsRegistry, seriesId)
}

export function allowedInPdf(seriesId: string): boolean {
  return seriesAllowed(rightsRegistry, seriesId, 'pdf')
}

export function indicatorInPdf(indicator: string): boolean {
  return indicatorAllowed(rightsRegistry, indicator, 'pdf')
}

export function saleStatus(release: {
  channel: string
  seriesIds: string[]
}): { forSale: boolean; blockers: { seriesId: string; reason: string }[] } {
  return releaseForSale(rightsRegistry, release)
}

export { seriesIdForIndicator }
