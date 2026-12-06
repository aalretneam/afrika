import { defenseAmount, defenseYearLabel } from '../lib/milex'
import { readDefense } from '../lib/observations'
import { dataRichness } from '../data/richness'
import { useLocale } from '../i18n/LocaleContext'
import { formatObserved, type MapCell } from '../lib/indicatorMap'
import { countryDisplayName } from '../lib/metrics'
import type { CountryProfile } from '../types'
import type { MapLayer } from './AfricaMap'

interface Props {
  country: CountryProfile
  x: number
  y: number
  visible: boolean
  layer?: MapLayer
  cell?: MapCell
  indicatorYear?: number
  indicatorUnit?: string
}

export function MapTooltip({
  country,
  x,
  y,
  visible,
  layer = 'richness',
  cell,
  indicatorYear,
  indicatorUnit,
}: Props) {
  const { locale, t } = useLocale()
  if (!visible) return null

  if (layer === 'indicator') {
    const tipMax = Math.min(280, window.innerWidth - 24)
    const left = Math.min(Math.max(8, x + 14), window.innerWidth - tipMax - 8)
    const top = Math.max(8, Math.min(y - 12, window.innerHeight - 24))
    return (
      <div className="tooltip" style={{ left, top }} role="tooltip">
        <div className="tooltip__head">
          <strong>{countryDisplayName(country, locale)}</strong>
          <span className="muted small">{country.iso3}</span>
        </div>
        {cell ? (
          <>
            <p className="tooltip__budget">
              {formatObserved(cell.value)} {cell.unit}
              <span className="muted"> · {cell.year}</span>
            </p>
            {cell.sourceRelease ? (
              <p className="tooltip__hint">{cell.sourceRelease}</p>
            ) : null}
          </>
        ) : (
          <p className="tooltip__budget">
            {t('legendNoObservation')}
            {indicatorYear ? ` · ${indicatorYear}` : ''}
            {indicatorUnit ? ` · ${indicatorUnit}` : ''}
          </p>
        )}
      </div>
    )
  }

  const budgetLine = readDefense(country)
    .filter((b) => b.year >= 2022 && b.year <= 2025)
    .map((b) => `${defenseYearLabel(b)}: ${defenseAmount(b, locale)}`)
    .join(' · ')

  const topSuppliers = country.suppliers.slice(0, 3)
  const products = country.products.slice(0, 3)
  const coop = (country.cooperationTop5 ?? [])
    .filter((p) => p.country && p.country !== '—')
    .slice(0, 3)
  const richness = dataRichness(country)

  const tipMax = Math.min(280, window.innerWidth - 24)
  const left = Math.min(Math.max(8, x + 14), window.innerWidth - tipMax - 8)
  const top = Math.max(8, Math.min(y - 12, window.innerHeight - 24))

  return (
    <div
      className="tooltip"
      style={{
        left,
        top,
      }}
      role="tooltip"
    >
      <div className="tooltip__head">
        <strong>{countryDisplayName(country, locale)}</strong>
        {richness > 0 && (
          <span className="badge badge--rich">
            {t('tooltipData')} · {richness}
          </span>
        )}
      </div>
      <p className="tooltip__budget">
        <span className="label">{t('tooltipDefense')}</span>
        {budgetLine || t('noData')}
      </p>
      <div className="tooltip__block">
        <span className="label">{t('tooltipSuppliers')}</span>
        <ul>
          {topSuppliers.map((s, i) => (
            <li key={i}>
              <em>{s.country}</em> — {s.items}
            </li>
          ))}
        </ul>
      </div>
      <div className="tooltip__block">
        <span className="label">{t('tooltipProducts')}</span>
        <ul>
          {products.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </div>
      {coop.length > 0 && (
        <div className="tooltip__block">
          <span className="label">{t('tooltipCoop')}</span>
          <ul>
            {coop.map((p) => (
              <li key={p.rank}>
                {p.rank}. {p.country}
                {p.militaryProducts && p.militaryProducts !== 'нет данных'
                  ? ` · ${t('tooltipVts')}: ${p.militaryProducts.slice(0, 48)}${p.militaryProducts.length > 48 ? '…' : ''}`
                  : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="tooltip__hint">{t('tooltipHint')}</p>
    </div>
  )
}
