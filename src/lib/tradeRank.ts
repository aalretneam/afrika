export interface RankShare {
  name: string
  iso3?: string
  pct: number | null
  valueUsd?: string | null
}

/** Один партнёр на ISO3, ранг по одной величине — доле в выбранном направлении. */
export function rankPartners(shares: RankShare[] | undefined): RankShare[] {
  const best = new Map<string, RankShare>()
  for (const share of shares ?? []) {
    if (!share?.name) continue
    const key = (share.iso3 || share.name).trim().toUpperCase()
    const prev = best.get(key)
    if (!prev || (share.pct ?? -1) > (prev.pct ?? -1)) best.set(key, share)
  }
  return [...best.values()].sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1))
}
