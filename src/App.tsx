import { useCallback, useEffect, useMemo, useState } from 'react'
import { AfricaMap, type MapLayer } from './components/AfricaMap'
import { AnalyticsRequest } from './components/AnalyticsRequest'
import { AlertsPanel } from './components/AlertsPanel'
import { ComparePanel } from './components/ComparePanel'
import { CountryPanel } from './components/CountryPanel'
import { CountrySearch } from './components/CountrySearch'
import { LanguageToggle } from './components/LanguageToggle'
import { DetailedBrief } from './components/DetailedBrief'
import { DrcDossier } from './components/DrcDossier'
import { DrcMarketEntry } from './components/DrcMarketEntry'
import { ZmbDossier } from './components/ZmbDossier'
import { ZmbMarketEntry } from './components/ZmbMarketEntry'
import { isTemplateCountry } from './content/templateCountries'
import { TemplateDossier } from './components/TemplateDossier'
import { TemplateMarketEntry } from './components/TemplateMarketEntry'
import { hasPaidDossier } from './lib/paidDossier'
import { OnePager } from './components/OnePager'
import { ThemeToggle } from './components/ThemeToggle'
import { VisitBeacon } from './components/VisitBeacon'
import { ZambiaMapPage } from './components/ZambiaMapPage'
import { byIso3, countries } from './data'
import { useWatchlist } from './hooks/useWatchlist'
import { useLocale } from './i18n/LocaleContext'
import { parseCountryLink } from './lib/countryLink'
import { isZambiaMapPath, ZAMBIA_MAP_PATH } from './lib/zambiaMap'
import {
  cellsFor,
  choiceByKey,
  defaultIndicatorSelection,
  fillFromIndicator,
  formatObserved,
  indicatorChoices,
  indicatorScale,
  noObservationFill,
  selectionFor,
} from './lib/indicatorMap'
import type { CountryProfile, MapTab } from './types'
import './App.css'

type Theme = 'light' | 'dark'
type PrintMode = 'onepager' | 'brief' | 'dossier' | 'market'

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem('arm-theme')
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* ignore */
  }
  return 'light'
}

const initialLink = parseCountryLink(
  typeof window === 'undefined' ? '' : window.location.search,
)

export default function App() {
  const { t } = useLocale()
  const focus = byIso3.get('COD') ?? null
  const [zambiaMap, setZambiaMap] = useState(
    () => typeof window !== 'undefined' && isZambiaMapPath(window.location.pathname),
  )
  const [selected, setSelected] = useState<CountryProfile | null>(() => {
    if (typeof window !== 'undefined' && isZambiaMapPath(window.location.pathname)) return null
    if (!initialLink.iso3) return null
    return byIso3.get(initialLink.iso3) ?? null
  })
  const [tab, setTab] = useState<MapTab>(initialLink.tab ?? 'trade')
  const indicatorDefaults = useMemo(() => defaultIndicatorSelection(), [])
  const indicatorOptions = useMemo(() => indicatorChoices(), [])
  const [mapLayer, setMapLayer] = useState<MapLayer>('indicator')
  const [mapKey, setMapKey] = useState(indicatorDefaults.key)
  const [mapUnit, setMapUnit] = useState(indicatorDefaults.unit)
  const [mapYear, setMapYear] = useState(indicatorDefaults.year)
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
      if (c.iso3 === 'ZMB') {
        window.history.pushState(null, '', ZAMBIA_MAP_PATH)
        setZambiaMap(true)
        setSelected(null)
        setAlertsOpen(false)
        return
      }
      setSelected(c)
    },
    [compareOpen, toggleCompareCountry],
  )

  const closeZambiaMap = useCallback(() => {
    const params = new URLSearchParams()
    params.set('tab', tab)
    if (selected) params.set('country', selected.iso3)
    window.history.pushState(null, '', `/?${params.toString()}`)
    setZambiaMap(false)
  }, [selected, tab])

  const openTab = useCallback(
    (id: MapTab) => {
      if (isZambiaMapPath(window.location.pathname)) {
        window.history.replaceState(null, '', '/')
      }
      setZambiaMap(false)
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
        if (zambiaMap) {
          closeZambiaMap()
          return
        }
        setSelected(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [printCountry, alertsOpen, zambiaMap, closeZambiaMap])

  const openCountry = useCallback((country: CountryProfile) => {
    if (isZambiaMapPath(window.location.pathname)) {
      window.history.replaceState(null, '', '/')
    }
    setZambiaMap(false)
    setAlertsOpen(false)
    setCompareOpen(false)
    setSelected(country)
  }, [])

  useEffect(() => {
    if (zambiaMap || isZambiaMapPath(window.location.pathname)) return
    const params = new URLSearchParams(window.location.search)
    if (selected) params.set('country', selected.iso3)
    else params.delete('country')
    params.set('tab', tab)
    const next = params.toString()
    const current = window.location.search.replace(/^\?/, '')
    if (next !== current) {
      window.history.replaceState(null, '', next ? `?${next}` : '/')
    }
  }, [selected, tab, zambiaMap])

  useEffect(() => {
    const onPop = () => {
      const onZambia = isZambiaMapPath(window.location.pathname)
      setZambiaMap(onZambia)
      const link = parseCountryLink(window.location.search)
      if (link.tab) setTab(link.tab)
      if (onZambia) {
        setSelected(null)
        return
      }
      if (link.iso3) {
        const country = byIso3.get(link.iso3)
        if (country) {
          setCompareOpen(false)
          setAlertsOpen(false)
          setSelected(country)
        }
      } else {
        setSelected(null)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const mapChoice = choiceByKey(mapKey)
  const mapUnits = mapChoice?.units ?? []
  const mapYears = mapUnits.find((item) => item.unit === mapUnit)?.years ?? []
  const mapCells = useMemo(() => {
    if (mapLayer !== 'indicator') return new Map<string, ReturnType<typeof cellsFor>[number]>()
    return new Map(cellsFor(mapKey, mapYear, mapUnit).map((cell) => [cell.iso3, cell]))
  }, [mapLayer, mapKey, mapYear, mapUnit])
  const mapScale = useMemo(
    () => (mapLayer === 'indicator' ? indicatorScale([...mapCells.values()]) : null),
    [mapLayer, mapCells],
  )

  const selectFromAlerts = useCallback(
    (iso3: string) => {
      const c = byIso3.get(iso3)
      if (!c) return
      if (isZambiaMapPath(window.location.pathname)) {
        window.history.replaceState(null, '', '/')
      }
      setZambiaMap(false)
      setAlertsOpen(false)
      setCompareOpen(false)
      setSelected(c)
    },
    [],
  )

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
          <CountrySearch onSelect={openCountry} />
          <div className="hero__tools">
            <AnalyticsRequest />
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
                  {selected.iso3 === 'ZMB' || selected.iso3 === 'COD' || isTemplateCountry(selected.iso3) ? 'Краткая справка' : t('onePagerPdf')}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => openPrint(selected, 'brief')}
                >
                  {selected.iso3 === 'ZMB' || selected.iso3 === 'COD' || isTemplateCountry(selected.iso3) ? 'Экономика и риски' : t('detailedBriefPdf')}
                </button>
                {hasPaidDossier(selected.iso3) ? (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => openPrint(selected, 'dossier')}
                  >
                    {selected.iso3 === 'COD'
                      ? 'Сырье и внешняя торговля'
                      : selected.iso3 === 'ZMB'
                        ? 'Медь и внешняя торговля'
                        : 'Внешняя торговля'}
                  </button>
                ) : null}
                {selected.iso3 === 'ZMB' || selected.iso3 === 'COD' || isTemplateCountry(selected.iso3) ? (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => openPrint(selected, 'market')}
                  >
                    Ввоз товаров
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
        <div className="hero__meta">
          <LanguageToggle />
          <ThemeToggle theme={theme} onChange={onTheme} />
        </div>
      </header>

      <main className="stage no-print">
        {zambiaMap ? (
          <ZambiaMapPage onBack={closeZambiaMap} />
        ) : (
          <>
        <div className="map-toolbar">
          <div className="map-layer" role="group" aria-label={t('mapLayerAria')}>
            <button
              type="button"
              className={`btn btn--small${mapLayer === 'richness' ? ' is-active' : ' btn--ghost'}`}
              aria-pressed={mapLayer === 'richness'}
              onClick={() => setMapLayer('richness')}
            >
              {t('layerRichness')}
            </button>
            <button
              type="button"
              className={`btn btn--small${mapLayer === 'indicator' ? ' is-active' : ' btn--ghost'}`}
              aria-pressed={mapLayer === 'indicator'}
              onClick={() => setMapLayer('indicator')}
            >
              {t('layerIndicator')}
            </button>
          </div>
          {mapLayer === 'indicator' ? (
            <>
              <label className="map-field" htmlFor="map-indicator">
                {t('mapIndicator')}
                <select
                  id="map-indicator"
                  value={mapKey}
                  onChange={(event) => {
                    const next = event.target.value
                    setMapKey(next)
                    const picked = selectionFor(next)
                    if (!picked) return
                    setMapUnit(picked.unit)
                    setMapYear(picked.year)
                  }}
                >
                  {indicatorOptions.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="map-field" htmlFor="map-year">
                {t('mapYear')}
                <select
                  id="map-year"
                  value={String(mapYear)}
                  onChange={(event) => setMapYear(Number(event.target.value))}
                >
                  {mapYears.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="map-field" htmlFor="map-unit">
                {t('mapUnit')}
                {mapUnits.length > 1 ? (
                  <select
                    id="map-unit"
                    value={mapUnit}
                    onChange={(event) => {
                      const next = event.target.value
                      setMapUnit(next)
                      const picked = selectionFor(mapKey, next)
                      if (picked) setMapYear(picked.year)
                    }}
                  >
                    {mapUnits.map((item) => (
                      <option key={item.unit} value={item.unit}>
                        {item.unit}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span id="map-unit" className="map-unit">
                    {mapUnit}
                  </span>
                )}
              </label>
              <span className="map-note">
                <span
                  className="swatch swatch--none"
                  style={{ background: noObservationFill(theme) }}
                />
                {t('legendNoObservation')}
              </span>
            </>
          ) : null}
        </div>
        <AfricaMap
          selectedIso={selected?.isoNumeric ?? null}
          compareIsos={compareOpen ? compareIsos : []}
          onSelect={onSelect}
          theme={theme}
          layer={mapLayer}
          cells={mapCells}
          scale={mapScale}
          indicatorLabel={mapChoice?.label ?? ''}
          indicatorYear={mapYear}
          indicatorUnit={mapUnit}
        />
        {!compareOpen ? (
          <CountryPanel
            country={selected}
            tab={tab}
            onClose={() => setSelected(null)}
            onPrint={(c) => openPrint(c, 'onepager')}
            onPrintBrief={(c) => openPrint(c, 'brief')}
            onOpenDossier={(c) => openPrint(c, 'dossier')}
            onOpenMarket={(c) => openPrint(c, 'market')}
            onAddCompare={toggleCompareCountry}
            compareMode={compareOpen}
            watched={selected ? isWatched(selected.iso3) : false}
            onToggleWatch={(c) => toggleWatch(c.iso3)}
          />
        ) : null}
          </>
        )}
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
      {printCountry && printMode === 'dossier' && printCountry.iso3 === 'COD' ? (
        <DrcDossier
          iso3={printCountry.iso3}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'dossier' && printCountry.iso3 === 'ZMB' ? (
        <ZmbDossier
          iso3={printCountry.iso3}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'dossier' && isTemplateCountry(printCountry.iso3) ? (
        <TemplateDossier
          country={printCountry}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'market' && printCountry.iso3 === 'ZMB' ? (
        <ZmbMarketEntry
          iso3={printCountry.iso3}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'market' && isTemplateCountry(printCountry.iso3) ? (
        <TemplateMarketEntry
          country={printCountry}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'market' && printCountry.iso3 === 'COD' ? (
        <DrcMarketEntry
          iso3={printCountry.iso3}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}

      <footer id="legend" className="footer no-print">
        {zambiaMap ? null : mapLayer === 'richness' ? (
          <div className="legend">
            <span className="swatch swatch--rich-low" /> {t('legendLow')}
            <span className="swatch swatch--rich-mid" /> {t('legendMid')}
            <span className="swatch swatch--rich-high" /> {t('legendHigh')}
          </div>
        ) : (
          <div className="legend" data-layer="indicator">
            <span
              className="swatch swatch--none"
              style={{ background: noObservationFill(theme) }}
            />{' '}
            {t('legendNoObservation')}
            {mapScale ? (
              <>
                <span
                  className="swatch"
                  style={{ background: fillFromIndicator(0, theme) }}
                />
                {formatObserved(mapScale.min)}
                {mapScale.max !== mapScale.min ? (
                  <>
                    <span
                      className="swatch"
                      style={{ background: fillFromIndicator(1, theme) }}
                    />
                    {formatObserved(mapScale.max)}
                  </>
                ) : null}
                <span>
                  {mapChoice?.label} · {mapYear} · {mapUnit}
                </span>
              </>
            ) : null}
          </div>
        )}
        <VisitBeacon countryIso={selected?.iso3 ?? null} />
      </footer>
    </div>
  )
}
