export function hasPaidDossier(iso3: string): boolean {
  return iso3 === 'COD' || iso3 === 'ZMB'
}
