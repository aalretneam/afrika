export interface SearchableCountry {
  iso3: string
  isoNumeric: string
  nameRu: string
  nameEn: string
}

function numericEqual(isoNumeric: string, query: string): boolean {
  if (!/^\d+$/.test(query)) return false
  const stored = Number.parseInt(isoNumeric, 10)
  const typed = Number.parseInt(query, 10)
  return Number.isFinite(stored) && stored === typed
}

/** Поиск по русскому имени, английскому имени, ISO3 и числовому ISO. */
export function searchCountries(list: SearchableCountry[], query: string, limit = 8): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ')
  if (q.length < 1) return []
  const qIso = q.toUpperCase()
  const hits: { iso3: string; score: number; name: string }[] = []
  for (const country of list) {
    const nameRu = country.nameRu.toLowerCase()
    const nameEn = country.nameEn.toLowerCase()
    const iso = country.iso3.toUpperCase()
    let score = 0
    if (iso === qIso) score = 100
    else if (qIso.length >= 2 && iso.startsWith(qIso)) score = 80
    else if (numericEqual(country.isoNumeric, q)) score = 90
    else if (nameRu.startsWith(q) || nameEn.startsWith(q)) score = 70
    else if (q.length >= 2 && (nameRu.includes(q) || nameEn.includes(q))) score = 50
    if (!score) continue
    hits.push({ iso3: country.iso3, score, name: country.nameRu })
  }
  hits.sort(
    (a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ru'),
  )
  return hits.slice(0, limit).map((hit) => hit.iso3)
}
