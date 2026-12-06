import { useCallback, useEffect, useState } from 'react'
import { AfricaMap } from './components/AfricaMap'
import { ComparePanel } from './components/ComparePanel'
import { CountryPanel } from './components/CountryPanel'
import { OnePager } from './components/OnePager'
import { ThemeToggle } from './components/ThemeToggle'
import { VisitBeacon } from './components/VisitBeacon'
import { byIso3, countries, sources } from './data'
import type { CountryProfile, MapTab } from './types'
import './App.css'

const TABS: { id: MapTab; label: string; hint: string }[] = [
  { id: 'trade', label: 'Торговля', hint: 'Партнёры, экспорт/импорт, товары' },
  { id: 'vts', label: 'ВТС', hint: 'Бюджет, поставщики, ЛПР' },
  { id: 'energy', label: 'Энергетика', hint: 'Нефть, газ, ГРР, проекты' },
]

type Theme = 'light' | 'dark'

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem('arm-theme')
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* ignore */
  }
  return 'light'
}

export default function App() {
  const focus = byIso3.get('COD') ?? null
  const [selected, setSelected] = useState<CountryProfile | null>(null)
  const [tab, setTab] = useState<MapTab>('trade')
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareList, setCompareList] = useState<CountryProfile[]>([])
  const [printCountry, setPrintCountry] = useState<CountryProfile | null>(null)

  const toggleCompareCountry = useCallback((c: CountryProfile) => {
    setCompareList((prev) => {
      const exists = prev.some((x) => x.iso3 === c.iso3)
      if (exists) return prev.filter((x) => x.iso3 !== c.iso3)
      if (prev.length >= 4) return prev
      return [...prev, c]
    })
    setCompareOpen(true)
  }, [])

  const onSelect = useCallback(
    (c: CountryProfile) => {
      if (compareOpen) {
        toggleCompareCountry(c)
        return
      }
      setSelected(c)
    },
    [compareOpen, toggleCompareCountry],
  )

  const openTab = useCallback(
    (id: MapTab) => {
      setTab(id)
      setSelected((cur) => cur ?? focus)
    },
    [focus],
  )

  const onTheme = useCallback((next: Theme) => {
    setTheme(next)
    try {
      localStorage.setItem('arm-theme', next)
    } catch {
      /* ignore */
    }
  }, [])

  const runPrint = useCallback(() => {
    window.setTimeout(() => window.print(), 50)
  }, [])

  const openPrint = useCallback(
    (c: CountryProfile) => {
      setPrintCountry(c)
    },
    [],
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (printCountry) {
          setPrintCountry(null)
          return
        }
        setSelected(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [printCountry])

  const richCount = countries.filter((c) => c.dataLevel !== 'minimal').length
  const compareIsos = compareList.map((c) => c.isoNumeric)

  return (
    <div
      className={`app${selected && !compareOpen ? ' app--panel-open' : ''}${compareOpen ? ' app--compare' : ''}${printCountry ? ' app--print-preview' : ''}`}
    >
      <div className="atmosphere no-print" aria-hidden="true" />

      <header className="hero no-print">
        <div className="hero__brand">
          <p className="eyebrow">Африка · открытые источники</p>
          <h1>Интерактивная карта</h1>
          <p className="hero__lead">
            Три среза по стране: торговля, ВТС и энергетика. Сравнение 2–4 стран
            и one-pager PDF. Вкладка без выбора открывает ДРК.
          </p>
          <div className="tabs" role="tablist" aria-label="Срез данных">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`tabs__btn${tab === t.id ? ' is-active' : ''}`}
                onClick={() => openTab(t.id)}
              >
                <span className="tabs__label">{t.label}</span>
                <span className="tabs__hint">{t.hint}</span>
              </button>
            ))}
          </div>
          <div className="hero__tools">
            <button
              type="button"
              className={`btn${compareOpen ? ' is-active' : ''}`}
              aria-pressed={compareOpen}
              onClick={() => {
                setCompareOpen((v) => !v)
                if (!compareOpen) setSelected(null)
              }}
            >
              {compareOpen ? 'Сравнение вкл.' : 'Сравнить страны'}
            </button>
            {selected ? (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => openPrint(selected)}
              >
                One-pager PDF
              </button>
            ) : null}
          </div>
        </div>
        <div className="hero__meta">
          <ThemeToggle theme={theme} onChange={onTheme} />
          <div className="stat">
            <span className="stat__n">{richCount}</span>
            <span className="stat__l">карточек с данными</span>
          </div>
          <div className="stat">
            <span className="stat__n">55</span>
            <span className="stat__l">стран на карте</span>
          </div>
        </div>
      </header>

      <main className="stage no-print">
        <AfricaMap
          selectedIso={selected?.isoNumeric ?? null}
          compareIsos={compareOpen ? compareIsos : []}
          onSelect={onSelect}
          theme={theme}
        />
        {!compareOpen ? (
          <CountryPanel
            country={selected}
            tab={tab}
            onClose={() => setSelected(null)}
            onPrint={openPrint}
            onAddCompare={toggleCompareCountry}
            compareMode={compareOpen}
          />
        ) : null}
      </main>

      <ComparePanel
        open={compareOpen}
        selected={compareList}
        onToggle={toggleCompareCountry}
        onClear={() => setCompareList([])}
        onClose={() => setCompareOpen(false)}
        onRemove={(iso3) =>
          setCompareList((prev) => prev.filter((c) => c.iso3 !== iso3))
        }
      />

      {printCountry ? (
        <OnePager
          country={printCountry}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}

      <footer id="legend" className="footer no-print">
        <div className="legend">
          <span className="swatch swatch--rich-low" /> Мало данных
          <span className="swatch swatch--rich-mid" /> Средне
          <span className="swatch swatch--rich-high" /> Много данных в карточке
        </div>
        <p className="footer__note">
          {sources.disclaimer} Обновление набора: {sources.updated}. Источники:{' '}
          {sources.primary.map((s) => s.label).join('; ')}.
        </p>
        <VisitBeacon countryIso={selected?.iso3 ?? null} />
      </footer>
    </div>
  )
}
