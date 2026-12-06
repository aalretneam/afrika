import type { MapTab } from '../types'

const TABS: readonly MapTab[] = [
  'trade',
  'socio',
  'vts',
  'energy',
  'agro',
  'logistics',
  'currency',
]

export function isMapTab(value: string): value is MapTab {
  return (TABS as readonly string[]).includes(value)
}

export function parseCountryLink(search: string): { iso3: string | null; tab: MapTab | null } {
  const raw = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(raw)
  const iso = (params.get('country') ?? '').trim().toUpperCase()
  const tabRaw = (params.get('tab') ?? '').trim()
  return {
    iso3: /^[A-Z]{3}$/.test(iso) ? iso : null,
    tab: isMapTab(tabRaw) ? tabRaw : null,
  }
}

export function countryTabHref(iso3: string, tab: MapTab): string {
  const params = new URLSearchParams()
  params.set('country', iso3)
  params.set('tab', tab)
  return `?${params.toString()}`
}
