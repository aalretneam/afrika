import type { CountryProfile } from '../types'
import { formatUsdMillion } from '../data'

interface Props {
  country: CountryProfile
  x: number
  y: number
  visible: boolean
}

export function MapTooltip({ country, x, y, visible }: Props) {
  if (!visible) return null

  const budgetLine = country.defenseBudget
    .filter((b) => b.year >= 2022 && b.year <= 2025)
    .map((b) => `${b.year}: ${formatUsdMillion(b.usdMillion)}`)
    .join(' · ')

  const topSuppliers = country.suppliers.slice(0, 3)
  const products = country.products.slice(0, 3)
  const coop = (country.cooperationTop5 ?? [])
    .filter((p) => p.country && p.country !== '—')
    .slice(0, 3)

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
        <strong>{country.nameRu}</strong>
        {country.focus && <span className="badge badge--focus">фокус</span>}
        {country.neighbor && !country.focus && (
          <span className="badge badge--neighbor">сосед ДРК</span>
        )}
      </div>
      <p className="tooltip__budget">
        <span className="label">Оборона (SIPRI / WDI)</span>
        {budgetLine || 'нет данных'}
      </p>
      <div className="tooltip__block">
        <span className="label">Поставщики / роли</span>
        <ul>
          {topSuppliers.map((s, i) => (
            <li key={i}>
              <em>{s.country}</em> — {s.items}
            </li>
          ))}
        </ul>
      </div>
      <div className="tooltip__block">
        <span className="label">Номенклатура</span>
        <ul>
          {products.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </div>
      {coop.length > 0 && (
        <div className="tooltip__block">
          <span className="label">Топ сотрудничество</span>
          <ul>
            {coop.map((p) => (
              <li key={p.rank}>
                {p.rank}. {p.country}
                {p.militaryProducts && p.militaryProducts !== 'нет данных'
                  ? ` · ВТС: ${p.militaryProducts.slice(0, 48)}${p.militaryProducts.length > 48 ? '…' : ''}`
                  : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="tooltip__hint">Клик — панель (вкладки Торговля / ВТС / Энергетика)</p>
    </div>
  )
}
