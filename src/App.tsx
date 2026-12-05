import { useCallback, useEffect, useState } from 'react'
import { AfricaMap } from './components/AfricaMap'
import { CountryPanel } from './components/CountryPanel'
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

  const onSelect = useCallback((c: CountryProfile) => {
    setSelected(c)
  }, [])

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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const richCount = countries.filter((c) => c.dataLevel !== 'minimal').length

  return (
    <div className={`app${selected ? ' app--panel-open' : ''}`}>
      <div className="atmosphere" aria-hidden="true" />

      <header className="hero">
        <div className="hero__brand">
          <p className="eyebrow">Африка · открытые источники</p>
          <h1>Интерактивная карта</h1>
          <p className="hero__lead">
            Три среза по стране: торговля, ВТС и энергетика. Вкладка без выбора
            открывает ДРК.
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
        </div>
        <div className="hero__meta">
          <ThemeToggle theme={theme} onChange={onTheme} />
          <div className="stat">
            <span className="stat__n">{richCount}</span>
            <span className="stat__l">карточек с данными</span>
          </div>
          <div className="stat">
            <span className="stat__n">2022–26</span>
            <span className="stat__l">горизонт обзора</span>
          </div>
        </div>
      </header>

      <main className="stage">
        <AfricaMap
          selectedIso={selected?.isoNumeric ?? null}
          onSelect={onSelect}
          theme={theme}
        />
        <CountryPanel
          country={selected}
          tab={tab}
          onClose={() => setSelected(null)}
        />
      </main>

      <footer id="legend" className="footer">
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
