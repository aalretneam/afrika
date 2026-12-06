import { useEffect } from 'react'

/**
 * Свой счётчик: один хит на загрузку + опционально открытие страны.
 * Публичный футер цифры не показывает — полная статистика только на /stats/?token=…
 */
export function VisitBeacon({ countryIso }: { countryIso?: string | null }) {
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
    }).catch(() => {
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

  return null
}
