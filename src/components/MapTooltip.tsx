import { formatUsdMillion } from '../data'
import { dataRichness } from '../data/richness'
import { useLocale } from '../i18n/LocaleContext'
import { countryDisplayName } from '../lib/metrics'
import type { CountryProfile } from '../types'

interface Props {
  country: CountryProfile
  x: number
  y: number
  visible: boolean
}

export function MapTooltip({ country, x, y, visible }: Props) {
  const { locale, t } = useLocale()
  if (!visible) return null

  const budgetLine = country.defenseBudget
    .filter((b) => b.year >= 2022 && b.year <= 2025)
    .map((b) => `${b.year}: ${formatUsdMillion(b.usdMillion, locale)}`)
    .join(' · ')

  const topSuppliers = country.suppliers.slice(0, 3)
  const products = country.products.slice(0, 3)
  const coop = (country.cooperationTop5 ?? [])
    .filter((p) => p.country && p.country !== '—')
    .slice(0, 3)
  const richness = dataRichness(country)

  return (
    <div
      className="tooltip"
      style={{
        left: Math.min(x + 14, window.innerWidth - 300),
        top: Math.max(y - 12, 8),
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
