import { isTemplateCountry } from '../content/templateCountries'

export function hasPaidDossier(iso3: string): boolean {
  return iso3 === 'COD' || iso3 === 'ZMB' || isTemplateCountry(iso3)
}
