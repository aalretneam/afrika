/** Страны, для которых включены пять поверхностей по образцу Замбии. Замбия и ДР Конго сюда не входят. */
export const TEMPLATE_COUNTRIES = [
  'AGO',
  'BDI',
  'BEN',
  'BFA',
  'BWA',
  'CAF',
  'CIV',
  'CMR',
  'COG',
  'COM',
  'CPV',
  'DJI',
  'DZA',
  'EGY',
  'ERI',
  'ESH',
  'ETH',
  'GAB',
  'GHA',
  'GIN',
  'GMB',
  'GNB',
  'GNQ',
  'KEN',
  'LBR',
  'LBY',
  'LSO',
  'MAR',
  'MDG',
  'MLI',
  'MOZ',
  'MRT',
  'MUS',
  'MWI',
  'NAM',
  'NER',
  'NGA',
  'RWA',
  'SDN',
  'SEN',
] as const

export const TEMPLATE_ISSUE_LABEL = '14 декабря 2026'

export function isTemplateCountry(iso3: string): boolean {
  return (TEMPLATE_COUNTRIES as readonly string[]).includes(iso3)
}
