import { countries } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import {
  countryDisplayName,
  electricityMetric,
  exportRoleMetric,
  milexLabel,
  oilMetric,
  redFlagsShort,
  richnessScore,
} from '../lib/metrics'
import type { CountryProfile } from '../types'
import { SourceVersions } from './SourceVersions'

interface Props {
  open: boolean
  selected: CountryProfile[]
  onToggle: (c: CountryProfile) => void
  onClear: () => void
  onClose: () => void
  onRemove: (iso3: string) => void
  isWatched?: (iso3: string) => boolean
  onToggleWatch?: (iso3: string) => void
}

export function ComparePanel({
  open,
  selected,
  onToggle,
  onClear,
  onClose,
  onRemove,
  isWatched,
  onToggleWatch,
}: Props) {
  const { locale, t } = useLocale()
  if (!open) return null

  const sorted = [...countries].sort((a, b) =>
    countryDisplayName(a, locale).localeCompare(
      countryDisplayName(b, locale),
      locale === 'en' ? 'en' : 'ru',
    ),
  )
  const ids = new Set(selected.map((c) => c.iso3))
  const canAdd = selected.length < 4

  return (
    <section className="compare no-print" aria-label={t('compareAria')}>
      <header className="compare__head">
        <div>
          <p className="eyebrow">{t('compareEyebrow')}</p>
          <h2>{t('compareTitle')}</h2>
          <p className="muted small">{t('compareLead')}</p>
        </div>
        <div className="compare__actions">
          <button type="button" className="btn btn--ghost" onClick={onClear}>
            {t('clear')}
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            aria-label={t('closeCompare')}
          >
            ×
          </button>
        </div>
      </header>

      <div className="compare__pick">
        <label className="compare__label" htmlFor="compare-add">
          {t('addCountry')}
        </label>
        <select
          id="compare-add"
          className="compare__select"
          disabled={!canAdd}
          value=""
          onChange={(e) => {
            const iso = e.target.value
            const c = countries.find((x) => x.iso3 === iso)
            if (c) onToggle(c)
            e.target.value = ''
          }}
        >
          <option value="">{canAdd ? t('pickFrom55') : t('limit4')}</option>
          {sorted.map((c) => (
            <option key={c.iso3} value={c.iso3} disabled={ids.has(c.iso3)}>
              {countryDisplayName(c, locale)} ({c.iso3})
            </option>
          ))}
        </select>
        <ul className="compare__chips">
          {selected.map((c) => (
            <li key={c.iso3} className="compare__chip-row">
              {onToggleWatch ? (
                <button
                  type="button"
                  className={`chip-star${isWatched?.(c.iso3) ? ' is-active' : ''}`}
                  aria-label={
                    isWatched?.(c.iso3) ? t('watchlistUnstar') : t('watchlistStar')
                  }
                  aria-pressed={isWatched?.(c.iso3) ?? false}
                  onClick={() => onToggleWatch(c.iso3)}
                >
                  {isWatched?.(c.iso3) ? '★' : '☆'}
                </button>
              ) : null}
              <button
                type="button"
                className="chip-btn"
                onClick={() => onRemove(c.iso3)}
              >
                {countryDisplayName(c, locale)} <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {selected.length < 2 ? (
        <p className="muted compare__hint">
          {selected.length === 0 ? t('compareNeedTwo') : t('compareNeedOne')}
        </p>
      ) : (
        <div className="compare__table-wrap">
          <table className="compare__table">
            <thead>
              <tr>
                <th scope="col">{t('metric')}</th>
                {selected.map((c) => (
                  <th key={c.iso3} scope="col">
                    {countryDisplayName(c, locale)}
                    <span className="muted small"> · {c.iso3}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('milexLast')}</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{milexLabel(c, locale)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('oilProd')}</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{oilMetric(c, locale)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('electrification')}</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{electricityMetric(c, locale)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('exportRole')}</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{exportRoleMetric(c, locale)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('dataRichness')}</th>
                {selected.map((c) => (
                  <td key={c.iso3}>
                    <strong>{richnessScore(c)}</strong>
                    <span className="muted"> · {c.dataLevel}</span>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">{t('redFlags')}</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{redFlagsShort(c)}</td>
                ))}
              </tr>
            </tbody>
          </table>
          {selected.map((c) => (
            <SourceVersions key={c.iso3} territory={c.iso3} indicator="milex" />
          ))}
          {locale === 'en' ? (
            <p className="muted small compare__hint">{t('dataRuNote')}</p>
          ) : null}
        </div>
      )}
    </section>
  )
}
