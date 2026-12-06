import { useMemo, useState } from 'react'
import { countries } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import {
  alignCountries,
  choiceByKey,
  defaultIndicatorSelection,
  formatObserved,
  indicatorChoices,
  selectionFor,
  yearGapLabel,
} from '../lib/indicatorMap'
import { countryDisplayName, redFlagsShort, richnessScore } from '../lib/metrics'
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
  const choices = useMemo(() => indicatorChoices(), [])
  const initial = useMemo(() => defaultIndicatorSelection(), [])
  const [indicatorKey, setIndicatorKey] = useState(initial.key)
  const [unit, setUnit] = useState(initial.unit)
  const [year, setYear] = useState(initial.year)
  const choice = choiceByKey(indicatorKey) ?? choices[0]
  const units = choice?.units ?? []
  const years = units.find((item) => item.unit === unit)?.years ?? units[0]?.years ?? []
  const alignment = useMemo(
    () => alignCountries(selected.map((country) => country.iso3), indicatorKey, year, unit),
    [selected, indicatorKey, year, unit],
  )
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

      <div className="compare__filters">
        <label className="compare__label" htmlFor="compare-indicator">
          {t('compareIndicator')}
          <select
            id="compare-indicator"
            className="compare__select"
            value={indicatorKey}
            onChange={(event) => {
              const next = event.target.value
              setIndicatorKey(next)
              const picked = selectionFor(next)
              if (!picked) return
              setUnit(picked.unit)
              setYear(picked.year)
            }}
          >
            {choices.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="compare__label" htmlFor="compare-year">
          {t('mapYear')}
          <select
            id="compare-year"
            className="compare__select"
            value={String(year)}
            onChange={(event) => setYear(Number(event.target.value))}
          >
            {years.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="compare__label" htmlFor="compare-unit">
          {t('mapUnit')}
          {units.length > 1 ? (
            <select
              id="compare-unit"
              className="compare__select"
              value={unit}
              onChange={(event) => {
                const next = event.target.value
                setUnit(next)
                const picked = selectionFor(indicatorKey, next)
                if (picked) setYear(picked.year)
              }}
            >
              {units.map((item) => (
                <option key={item.unit} value={item.unit}>
                  {item.unit}
                </option>
              ))}
            </select>
          ) : (
            <span id="compare-unit" className="compare__unit">
              {unit}
            </span>
          )}
        </label>
      </div>

      {selected.length < 2 ? (
        <p className="muted compare__hint">
          {selected.length === 0 ? t('compareNeedTwo') : t('compareNeedOne')}
        </p>
      ) : (
        <div className="compare__table-wrap">
          <p className="compare__year" data-compare-year={year} data-compare-unit={unit}>
            {t('compareSharedYear')
              .replace('{year}', String(year))
              .replace('{unit}', unit)}
          </p>
          {alignment.gap != null && alignment.gapFrom != null && alignment.gapTo != null ? (
            <p className="compare__gap" data-year-gap={alignment.gap}>
              {yearGapLabel(alignment.gap, alignment.gapFrom, alignment.gapTo, locale)}
            </p>
          ) : null}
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
                <th scope="row">{alignment.label}</th>
                {alignment.cells.map((cell) => (
                  <td key={cell.iso3}>
                    {cell.value == null ? (
                      t('compareNoValue')
                    ) : (
                      <>
                        {formatObserved(cell.value)}
                        {cell.sourceUrl ? (
                          <>
                            {' '}
                            <a href={cell.sourceUrl} target="_blank" rel="noreferrer">
                              {t('source')}
                            </a>
                          </>
                        ) : null}
                      </>
                    )}
                  </td>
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
          {choice?.indicator === 'milex'
            ? selected.map((c) => (
                <SourceVersions key={c.iso3} territory={c.iso3} indicator="milex" />
              ))
            : null}
          {locale === 'en' ? (
            <p className="muted small compare__hint">{t('dataRuNote')}</p>
          ) : null}
        </div>
      )}
    </section>
  )
}
