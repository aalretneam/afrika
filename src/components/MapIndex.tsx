import { useState } from 'react'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowUpRight,
  BadgeCheck,
  ExternalLink,
} from 'lucide-react'
import { countryLabel, countryPath, useAccess } from '../account/Access'
import { free } from '../business/catalog'
import { byIso3 } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import { countryDisplayName } from '../lib/metrics'
import { formatObserved, type MapCell } from '../lib/indicatorMap'
import type { CountryProfile } from '../types'

export function MapIndex({
  values,
  onSelect,
  title,
  year,
  unit,
}: {
  values: MapCell[]
  onSelect: (c: CountryProfile) => void
  title?: string
  year: number
  unit: string
}) {
  const { session } = useAccess()
  const { locale } = useLocale()
  const en = locale === 'en'
  const [ascending, setOrder] = useState(false)
  const name = (iso: string) => {
    const country = byIso3.get(iso)
    return country ? countryDisplayName(country, locale) : countryLabel(iso)
  }
  const rows = values
    .filter((x) => byIso3.has(x.iso3))
    .sort(
      (a, b) =>
        (a.value - b.value) * (ascending ? 1 : -1) || name(a.iso3).localeCompare(name(b.iso3), locale),
    )
  return (
    <aside className="map-index">
      <section>
        <div className="atlas-kicker">{en ? 'Business intelligence' : 'Бизнес-аналитика'}</div>
        <h2>
          {session ? (en ? 'My editions' : 'Мои выпуски') : en ? 'Free editions' : 'Открытые выпуски'}
        </h2>
        {session?.countries.map((c) => (
          <a key={c} className="index-release" href={countryPath(c)}>
            <BadgeCheck size={18} />
            <strong>{name(c)}</strong>
            <ArrowUpRight size={17} />
          </a>
        ))}
        {Object.values(free).map((pack) => (
          <a key={pack.country} className="index-release" href={countryPath(pack.country)}>
            <span>{pack.country}</span>
            <div>
              <strong>{name(pack.country)}</strong>
              <small>
                {en ? 'Products' : 'Товары'} {pack.markets.length} · {en ? 'Projects' : 'Проекты'}{' '}
                {pack.projects.length}
              </small>
            </div>
            <ArrowUpRight size={17} />
          </a>
        ))}
      </section>
      {title && (
        <section>
          <div className="index-caption">
            <h2>{title}</h2>
            <button
              type="button"
              className="atlas-icon"
              onClick={() => setOrder(!ascending)}
              aria-label={
                en
                  ? ascending
                    ? 'Descending'
                    : 'Ascending'
                  : ascending
                    ? 'По убыванию'
                    : 'По возрастанию'
              }
            >
              {ascending ? <ArrowUpNarrowWide size={19} /> : <ArrowDownWideNarrow size={19} />}
            </button>
          </div>
          <p>
            {year} · {unit} · {en ? 'Observations' : 'Наблюдений'} {rows.length}
          </p>
          <div
            className="index-scroll"
            role="region"
            aria-label={en ? 'Country data' : 'Показатели стран'}
          >
            {rows.map((v) => (
              <div key={v.iso3} className="index-stat">
                <button type="button" onClick={() => onSelect(byIso3.get(v.iso3)!)}>
                  <span>{name(v.iso3)}</span>
                  <strong>{formatObserved(v.value)}</strong>
                </button>
                {v.sourceUrl.startsWith('https://') && (
                  <a
                    href={v.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={(en ? 'Source · ' : 'Источник · ') + name(v.iso3)}
                    aria-label={(en ? 'Source · ' : 'Источник · ') + name(v.iso3)}
                  >
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </aside>
  )
}
