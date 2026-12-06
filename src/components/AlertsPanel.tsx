import { useMemo, useState } from 'react'
import changelog from '../data/changelog.json'
import type { ChangelogEvent, ChangelogKind } from '../types/changelog'
import { useLocale } from '../i18n/LocaleContext'
import { countryDisplayName } from '../lib/metrics'
import type { CountryProfile } from '../types'

type Props = {
  open: boolean
  onClose: () => void
  watchlist: string[]
  countries: CountryProfile[]
  onSelectCountry: (iso3: string) => void
  onToggleWatch: (iso3: string) => void
  onClearWatch: () => void
}

const KIND_KEYS: Record<ChangelogKind, 'alertKindEnergy' | 'alertKindVts' | 'alertKindRisk'> = {
  energy: 'alertKindEnergy',
  vts: 'alertKindVts',
  risk: 'alertKindRisk',
}

export function AlertsPanel({
  open,
  onClose,
  watchlist,
  countries,
  onSelectCountry,
  onToggleWatch,
  onClearWatch,
}: Props) {
  const { t, locale } = useLocale()
  const [onlyWatchlist, setOnlyWatchlist] = useState(false)

  const byIso = useMemo(() => {
    const m = new Map<string, CountryProfile>()
    for (const c of countries) m.set(c.iso3, c)
    return m
  }, [countries])

  const events = useMemo(() => {
    const list = (changelog as { events: ChangelogEvent[] }).events.slice()
    list.sort((a, b) => b.date.localeCompare(a.date))
    if (!onlyWatchlist || watchlist.length === 0) return list
    return list.filter((e) => e.iso3.some((iso) => watchlist.includes(iso)))
  }, [onlyWatchlist, watchlist])

  const disclaimer =
    locale === 'en'
      ? (changelog as { disclaimer: { en: string } }).disclaimer.en
      : (changelog as { disclaimer: { ru: string } }).disclaimer.ru

  if (!open) return null

  return (
    <aside className="alerts no-print" role="dialog" aria-modal="true" aria-label={t('alertsTitle')}>
      <header className="alerts__header">
        <div>
          <p className="eyebrow">{t('alertsEyebrow')}</p>
          <h2>{t('alertsTitle')}</h2>
          <p className="muted small">{disclaimer}</p>
        </div>
        <button type="button" className="panel__close" onClick={onClose} aria-label={t('close')}>
          ×
        </button>
      </header>

      <div className="alerts__watch">
        <div className="alerts__watch-row">
          <h3>{t('watchlistTitle')}</h3>
          {watchlist.length > 0 ? (
            <button type="button" className="btn btn--small btn--ghost" onClick={onClearWatch}>
              {t('watchlistClear')}
            </button>
          ) : null}
        </div>
        {watchlist.length === 0 ? (
          <p className="muted small">{t('watchlistEmpty')}</p>
        ) : (
          <ul className="alerts__chips">
            {watchlist.map((iso3) => {
              const c = byIso.get(iso3)
              const label = c ? countryDisplayName(c, locale) : iso3
              return (
                <li key={iso3}>
                  <button
                    type="button"
                    className="alerts__chip"
                    onClick={() => onSelectCountry(iso3)}
                    title={iso3}
                  >
                    ★ {label}
                  </button>
                  <button
                    type="button"
                    className="alerts__chip-x"
                    aria-label={t('watchlistRemove')}
                    onClick={() => onToggleWatch(iso3)}
                  >
                    ×
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <label className="alerts__add-label" htmlFor="alerts-add-watch">
          {t('watchlistAdd')}
        </label>
        <select
          id="alerts-add-watch"
          className="alerts__select"
          value=""
          onChange={(e) => {
            const iso = e.target.value
            if (iso) onToggleWatch(iso)
            e.target.value = ''
          }}
        >
          <option value="">{t('pickFrom55')}</option>
          {[...countries]
            .sort((a, b) =>
              countryDisplayName(a, locale).localeCompare(
                countryDisplayName(b, locale),
                locale === 'en' ? 'en' : 'ru',
              ),
            )
            .map((c) => (
              <option key={c.iso3} value={c.iso3} disabled={watchlist.includes(c.iso3)}>
                {watchlist.includes(c.iso3) ? '★ ' : '☆ '}
                {countryDisplayName(c, locale)} ({c.iso3})
              </option>
            ))}
        </select>
        <label className="alerts__filter">
          <input
            type="checkbox"
            checked={onlyWatchlist}
            onChange={(e) => setOnlyWatchlist(e.target.checked)}
            disabled={watchlist.length === 0}
          />
          <span>{t('alertsFilterWatchlist')}</span>
        </label>
      </div>

      <div className="alerts__feed">
        <h3>{t('alertsFeed')}</h3>
        {events.length === 0 ? (
          <p className="muted">{t('alertsEmpty')}</p>
        ) : (
          <ol className="alerts__list">
            {events.map((e) => (
              <li key={e.id} className="alerts__item">
                <div className="alerts__meta">
                  <time dateTime={e.date}>{e.date}</time>
                  <span className={`alerts__kind alerts__kind--${e.kind}`}>
                    {t(KIND_KEYS[e.kind])}
                  </span>
                  <span className="alerts__isos">
                    {e.iso3.map((iso) => (
                      <button
                        key={iso}
                        type="button"
                        className={`alerts__iso${watchlist.includes(iso) ? ' is-watched' : ''}`}
                        onClick={() => onSelectCountry(iso)}
                      >
                        {iso}
                      </button>
                    ))}
                  </span>
                </div>
                <p className="alerts__text">{locale === 'en' ? e.text.en : e.text.ru}</p>
                {e.sourceUrl ? (
                  <a
                    className="alerts__src"
                    href={e.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('alertsSource')}
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  )
}
