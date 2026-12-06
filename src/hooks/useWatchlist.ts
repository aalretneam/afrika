import { useCallback, useEffect, useState } from 'react'

const KEY = 'arm-watchlist'

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((x): x is string => typeof x === 'string')
  } catch {
    return []
  }
}

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<string[]>(() => read())

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(watchlist))
    } catch {
      /* ignore */
    }
  }, [watchlist])

  const isWatched = useCallback(
    (iso3: string) => watchlist.includes(iso3),
    [watchlist],
  )

  const toggle = useCallback((iso3: string) => {
    setWatchlist((prev) =>
      prev.includes(iso3) ? prev.filter((x) => x !== iso3) : [...prev, iso3],
    )
  }, [])

  const clear = useCallback(() => setWatchlist([]), [])

  return { watchlist, isWatched, toggle, clear }
}
