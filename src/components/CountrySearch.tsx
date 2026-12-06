import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { byIso3, countries } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import { searchCountries } from '../lib/countrySearch'
import { countryDisplayName } from '../lib/metrics'
import type { CountryProfile } from '../types'

interface Props {
  onSelect: (country: CountryProfile) => void
}

export function CountrySearch({ onSelect }: Props) {
  const { locale, t } = useLocale()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const hits = useMemo(() => {
    const ids = searchCountries(countries, query)
    return ids
      .map((iso3) => byIso3.get(iso3))
      .filter((country): country is CountryProfile => country != null)
  }, [query])

  useEffect(() => {
    setActive(0)
  }, [query])

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    return () => window.removeEventListener('pointerdown', onPointer)
  }, [])

  const choose = (country: CountryProfile) => {
    onSelect(country)
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="search" ref={rootRef}>
      <label className="search__label" htmlFor="country-search">
        {t('searchAria')}
      </label>
      <input
        id="country-search"
        className="search__input"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && hits.length > 0}
        aria-controls={listId}
        placeholder={t('searchPlaceholder')}
        value={query}
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            return
          }
          if (!hits.length) return
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
            setActive((index) => (index + 1) % hits.length)
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => (index - 1 + hits.length) % hits.length)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            const country = hits[active] ?? hits[0]
            if (country) choose(country)
          }
        }}
      />
      {open && query.trim() ? (
        hits.length ? (
          <ul className="search__list" id={listId} role="listbox">
            {hits.map((country, index) => (
              <li key={country.iso3} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`search__option${index === active ? ' is-active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(country)}
                >
                  <span>{countryDisplayName(country, locale)}</span>
                  <span className="muted">{country.iso3}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="search__empty" role="status">
            {t('searchEmpty')}
          </p>
        )
      ) : null}
    </div>
  )
}
