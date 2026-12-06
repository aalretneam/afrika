import { useCallback, useEffect, useMemo, useState } from 'react'
import { AfricaMap } from './components/AfricaMap'
import { AlertsPanel } from './components/AlertsPanel'
import { ApiDataSection } from './components/ApiDataSection'
import { ComparePanel } from './components/ComparePanel'
import { CountryPanel } from './components/CountryPanel'
import { LanguageToggle } from './components/LanguageToggle'
import { DetailedBrief } from './components/DetailedBrief'
import { OnePager } from './components/OnePager'
import { ThemeToggle } from './components/ThemeToggle'
import { VisitBeacon } from './components/VisitBeacon'
import { byIso3, countries, sources } from './data'
import { useWatchlist } from './hooks/useWatchlist'
import { useLocale } from './i18n/LocaleContext'
import type { CountryProfile, MapTab } from './types'
import './App.css'

type Theme = 'light' | 'dark'
type PrintMode = 'onepager' | 'brief'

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
  const { t } = useLocale()
  const focus = byIso3.get('COD') ?? null
  const [selected, setSelected] = useState<CountryProfile | null>(null)
  const [tab, setTab] = useState<MapTab>('trade')
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareList, setCompareList] = useState<CountryProfile[]>([])
  const [printCountry, setPrintCountry] = useState<CountryProfile | null>(null)
  const [printMode, setPrintMode] = useState<PrintMode>('onepager')
  const [alertsOpen, setAlertsOpen] = useState(false)
  const { watchlist, isWatched, toggle: toggleWatch, clear: clearWatch } =
    useWatchlist()

  const tabs = useMemo(
    () =>
      [
        {
          id: 'socio' as const,
          label: t('tabSocio'),
          hint: t('tabSocioHint'),
        },
        { id: 'trade' as const, label: t('tabTrade'), hint: t('tabTradeHint') },
        { id: 'vts' as const, label: t('tabVts'), hint: t('tabVtsHint') },
        {
          id: 'energy' as const,
          label: t('tabEnergy'),
          hint: t('tabEnergyHint'),
        },
        { id: 'agro' as const, label: t('tabAgro'), hint: t('tabAgroHint') },
        {
          id: 'logistics' as const,
          label: t('tabLogistics'),
          hint: t('tabLogisticsHint'),
        },
        {
          id: 'currency' as const,
          label: t('tabCurrency'),
          hint: t('tabCurrencyHint'),
        },
      ] as const,
    [t],
  )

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

  const openPrint = useCallback((c: CountryProfile, mode: PrintMode = 'onepager') => {
    setPrintMode(mode)
    setPrintCountry(c)
  }, [])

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
        if (alertsOpen) {
          setAlertsOpen(false)
          return
        }
        setSelected(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [printCountry, alertsOpen])

  const selectFromAlerts = useCallback(
    (iso3: string) => {
      const c = byIso3.get(iso3)
      if (!c) return
      setAlertsOpen(false)
      setCompareOpen(false)
      setSelected(c)
    },
    [],
  )

  const richCount = countries.filter((c) => c.dataLevel !== 'minimal').length
  const compareIsos = compareList.map((c) => c.isoNumeric)
  const watchBadge = watchlist.length > 0 ? ` · ${watchlist.length}` : ''

  return (
    <div
      className={`app${selected && !compareOpen ? ' app--panel-open' : ''}${compareOpen ? ' app--compare' : ''}${alertsOpen ? ' app--alerts' : ''}${printCountry ? ' app--print-preview' : ''}`}
    >
      <div className="atmosphere no-print" aria-hidden="true" />

      <header className="hero no-print">
        <div className="hero__brand">
          <p className="eyebrow">{t('eyebrow')}</p>
          <h1>{t('title')}</h1>
          <p className="hero__lead">{t('lead')}</p>
          <div className="tabs" role="tablist" aria-label={t('tablistAria')}>
            {tabs.map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                role="tab"
                aria-selected={tab === tabItem.id}
                className={`tabs__btn${tab === tabItem.id ? ' is-active' : ''}`}
                onClick={() => openTab(tabItem.id)}
              >
                <span className="tabs__label">{tabItem.label}</span>
                <span className="tabs__hint">{tabItem.hint}</span>
              </button>
            ))}
          </div>
          <div className="hero__tools">
            <button
              type="button"
              className={`btn${alertsOpen ? ' is-active' : ''}`}
              aria-pressed={alertsOpen}
              onClick={() => {
                setAlertsOpen((v) => !v)
                if (!alertsOpen) {
                  setCompareOpen(false)
                }
              }}
            >
              {t('alertsOpen')}
              {watchBadge}
            </button>
            <button
              type="button"
              className={`btn${compareOpen ? ' is-active' : ''}`}
              aria-pressed={compareOpen}
              onClick={() => {
                setCompareOpen((v) => !v)
                if (!compareOpen) {
                  setSelected(null)
                  setAlertsOpen(false)
                }
              }}
            >
              {compareOpen ? t('compareOn') : t('compareOff')}
            </button>
            {selected ? (
              <>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => openPrint(selected, 'onepager')}
                >
                  {t('onePagerPdf')}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => openPrint(selected, 'brief')}
                >
                  {t('detailedBriefPdf')}
                </button>
              </>
            ) : null}
          </div>
        </div>
        <div className="hero__meta">
          <LanguageToggle />
          <ThemeToggle theme={theme} onChange={onTheme} />
          <div className="stat">
            <span className="stat__n">{richCount}</span>
            <span className="stat__l">{t('cardsWithData')}</span>
          </div>
          <div className="stat">
            <span className="stat__n">55</span>
            <span className="stat__l">{t('countriesOnMap')}</span>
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
            onPrint={(c) => openPrint(c, 'onepager')}
            onPrintBrief={(c) => openPrint(c, 'brief')}
            onAddCompare={toggleCompareCountry}
            compareMode={compareOpen}
            watched={selected ? isWatched(selected.iso3) : false}
            onToggleWatch={(c) => toggleWatch(c.iso3)}
          />
        ) : null}
      </main>

      <AlertsPanel
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        watchlist={watchlist}
        countries={countries}
        onSelectCountry={selectFromAlerts}
        onToggleWatch={toggleWatch}
        onClearWatch={clearWatch}
      />

      <ComparePanel
        open={compareOpen}
        selected={compareList}
        onToggle={toggleCompareCountry}
        onClear={() => setCompareList([])}
        onClose={() => setCompareOpen(false)}
        onRemove={(iso3) =>
          setCompareList((prev) => prev.filter((c) => c.iso3 !== iso3))
        }
        isWatched={isWatched}
        onToggleWatch={toggleWatch}
      />

      {printCountry && printMode === 'onepager' ? (
        <OnePager
          country={printCountry}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'brief' ? (
        <DetailedBrief
          country={printCountry}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}

      <footer id="legend" className="footer no-print">
        <div className="legend">
          <span className="swatch swatch--rich-low" /> {t('legendLow')}
          <span className="swatch swatch--rich-mid" /> {t('legendMid')}
          <span className="swatch swatch--rich-high" /> {t('legendHigh')}
        </div>
        <p className="footer__links">
          <a href="#api-data">{t('apiOpen')}</a>
        </p>
        <ApiDataSection />
        <p className="footer__note">
          {sources.disclaimer} {sources.updated}.{' '}
          {sources.primary.map((s) => s.label).join('; ')}.
        </p>
        <VisitBeacon countryIso={selected?.iso3 ?? null} />
      </footer>
    </div>
  )
}
