import { useEffect, useState } from 'react'

interface PublicStats {
  totalHits: number
  todayHits: number
  uniqueVisitors: number
}

/** Свой счётчик: один хит на загрузку + опционально открытие страны. */
export function VisitBeacon({ countryIso }: { countryIso?: string | null }) {
  const [stats, setStats] = useState<PublicStats | null>(null)

  useEffect(() => {
    const body = JSON.stringify({
      path: window.location.pathname || '/',
      referrer: document.referrer || 'direct',
    })
    fetch('/api/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      credentials: 'same-origin',
      keepalive: true,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok) {
          setStats({
            totalHits: j.totalHits,
            todayHits: j.todayHits,
            uniqueVisitors: j.uniqueVisitors,
          })
        }
      })
      .catch(() => {
        /* счётчик ещё не поднят — карта работает без него */
      })
  }, [])

  useEffect(() => {
    if (!countryIso) return
    fetch('/api/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: window.location.pathname || '/',
        referrer: 'panel',
        country: countryIso,
      }),
      credentials: 'same-origin',
      keepalive: true,
    }).catch(() => {})
  }, [countryIso])

  if (!stats) return null

  return (
    <p className="footer__note footer__stats" aria-live="polite">
      Просмотры: {stats.totalHits.toLocaleString('ru-RU')} · сегодня{' '}
      {stats.todayHits.toLocaleString('ru-RU')} · уник.{' '}
      {stats.uniqueVisitors.toLocaleString('ru-RU')} (свой счётчик на сервере;
      полная статистика — /stats/?token=… на VPS)
    </p>
  )
}
