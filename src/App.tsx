import { lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { AfricaMap, type MapLayer } from './components/AfricaMap'
import { AlertsPanel } from './components/AlertsPanel'
import { ComparePanel } from './components/ComparePanel'
import { CountryPanel } from './components/CountryPanel'
import { CountrySearch } from './components/CountrySearch'
import { MapIndex } from './components/MapIndex'
import { Search } from 'lucide-react'
import { DetailedBrief } from './components/DetailedBrief'
import { DrcDossier } from './components/DrcDossier'
import { DrcMarketEntry } from './components/DrcMarketEntry'
import { NamDossier } from './components/NamDossier'
import { NamMarketEntry } from './components/NamMarketEntry'
import { ZmbDossier } from './components/ZmbDossier'
import { ZmbMarketEntry } from './components/ZmbMarketEntry'
import { ZmbPeopleCustoms } from './components/ZmbPeopleCustoms'
import { isTemplateCountry } from './content/templateCountries'
import { TemplateDossier } from './components/TemplateDossier'
import { TemplateMarketEntry } from './components/TemplateMarketEntry'
import { OnePager } from './components/OnePager'
import { AtlasHeader } from './components/AtlasHeader'
import { VisitBeacon } from './components/VisitBeacon'
import { byIso3, countries } from './data'
import { useWatchlist } from './hooks/useWatchlist'
import { useLocale } from './i18n/LocaleContext'
import { parseCountryLink } from './lib/countryLink'
import { isZambiaMapPath, ZAMBIA_MAP_PATH } from './lib/zambiaRoute'
import { isDrcMapPath, DRC_MAP_PATH } from './lib/drcRoute'
import { isNamibiaMapPath, NAMIBIA_MAP_PATH } from './lib/namibiaRoute'
import { isAngolaMapPath, ANGOLA_MAP_PATH } from './lib/angolaRoute'
import { isTanzaniaMapPath, TANZANIA_MAP_PATH } from './lib/tanzaniaRoute'
import { isSouthAfricaMapPath, SOUTH_AFRICA_MAP_PATH } from './lib/south-africaRoute'
import { isBotswanaMapPath, BOTSWANA_MAP_PATH } from './lib/botswanaRoute'
import { isMozambiqueMapPath, MOZAMBIQUE_MAP_PATH } from './lib/mozambiqueRoute'
import { isZimbabweMapPath, ZIMBABWE_MAP_PATH } from './lib/zimbabweRoute'
import { isMalawiMapPath, MALAWI_MAP_PATH } from './lib/malawiRoute'
import { isLesothoMapPath, LESOTHO_MAP_PATH } from './lib/lesothoRoute'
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

const ZambiaMapPage = lazy(() => import('./components/ZambiaMapPage'))
const DrcMapPage = lazy(() => import('./components/DrcMapPage'))
const NamibiaMapPage = lazy(() => import('./components/NamibiaMapPage'))
const AngolaMapPage = lazy(() => import('./components/AngolaMapPage'))
const TanzaniaMapPage = lazy(() => import('./components/TanzaniaMapPage'))
const SouthAfricaMapPage = lazy(() => import('./components/SouthAfricaMapPage'))
const BotswanaMapPage = lazy(() => import('./components/BotswanaMapPage'))
const MozambiqueMapPage = lazy(() => import('./components/MozambiqueMapPage'))
const ZimbabweMapPage = lazy(() => import('./components/ZimbabweMapPage'))
const MalawiMapPage = lazy(() => import('./components/MalawiMapPage'))
const LesothoMapPage = lazy(() => import('./components/LesothoMapPage'))

type Theme = 'light' | 'dark'
type PrintMode = 'onepager' | 'brief' | 'dossier' | 'market' | 'people'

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
  const { t, locale } = useLocale()
  const zambiaCountry = byIso3.get('ZMB') ?? null
  const drcCountry = byIso3.get('COD') ?? null
  const namibiaCountry = byIso3.get('NAM') ?? null
  const angolaCountry = byIso3.get('AGO') ?? null
  const tanzaniaCountry = byIso3.get('TZA') ?? null
  const southAfricaCountry = byIso3.get('ZAF') ?? null
  const botswanaCountry = byIso3.get('BWA') ?? null
  const mozambiqueCountry = byIso3.get('MOZ') ?? null
  const zimbabweCountry = byIso3.get('ZWE') ?? null
  const malawiCountry = byIso3.get('MWI') ?? null
  const lesothoCountry = byIso3.get('LSO') ?? null
  const [zambiaMap, setZambiaMap] = useState(
    () => typeof window !== 'undefined' && isZambiaMapPath(window.location.pathname),
  )
  const [drcMap, setDrcMap] = useState(
    () => typeof window !== 'undefined' && isDrcMapPath(window.location.pathname),
  )
  const [namibiaMap, setNamibiaMap] = useState(
    () => typeof window !== 'undefined' && isNamibiaMapPath(window.location.pathname),
  )
  const [angolaMap, setAngolaMap] = useState(
    () => typeof window !== 'undefined' && isAngolaMapPath(window.location.pathname),
  )
  const [tanzaniaMap, setTanzaniaMap] = useState(
    () => typeof window !== 'undefined' && isTanzaniaMapPath(window.location.pathname),
  )
  const [southAfricaMap, setSouthAfricaMap] = useState(
    () => typeof window !== 'undefined' && isSouthAfricaMapPath(window.location.pathname),
  )
  const [botswanaMap, setBotswanaMap] = useState(
    () => typeof window !== 'undefined' && isBotswanaMapPath(window.location.pathname),
  )
  const [mozambiqueMap, setMozambiqueMap] = useState(
    () => typeof window !== 'undefined' && isMozambiqueMapPath(window.location.pathname),
  )
  const [zimbabweMap, setZimbabweMap] = useState(
    () => typeof window !== 'undefined' && isZimbabweMapPath(window.location.pathname),
  )
  const [malawiMap, setMalawiMap] = useState(
    () => typeof window !== 'undefined' && isMalawiMapPath(window.location.pathname),
  )
  const [lesothoMap, setLesothoMap] = useState(
    () => typeof window !== 'undefined' && isLesothoMapPath(window.location.pathname),
  )
  const countryAtlas =
    zambiaMap ||
    drcMap ||
    namibiaMap ||
    angolaMap ||
    tanzaniaMap ||
    southAfricaMap ||
    botswanaMap ||
    mozambiqueMap ||
    zimbabweMap ||
    malawiMap ||
    lesothoMap
  const [selected, setSelected] = useState<CountryProfile | null>(() => {
    if (
      typeof window !== 'undefined' &&
      (isZambiaMapPath(window.location.pathname) ||
        isDrcMapPath(window.location.pathname) ||
        isNamibiaMapPath(window.location.pathname) ||
        isAngolaMapPath(window.location.pathname) ||
        isTanzaniaMapPath(window.location.pathname) ||
        isSouthAfricaMapPath(window.location.pathname) ||
        isBotswanaMapPath(window.location.pathname) ||
        isMozambiqueMapPath(window.location.pathname) ||
        isZimbabweMapPath(window.location.pathname) ||
        isMalawiMapPath(window.location.pathname) ||
        isLesothoMapPath(window.location.pathname))
    )
      return null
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

  const toggleCompareCountry = useCallback((c: CountryProfile) => {
    setCompareList((prev) => {
      const exists = prev.some((x) => x.iso3 === c.iso3)
      if (exists) return prev.filter((x) => x.iso3 !== c.iso3)
      if (prev.length >= 4) return prev
      return [...prev, c]
    })
    setCompareOpen(true)
  }, [])

  const openZambiaMap = useCallback(() => {
    window.history.pushState(null, '', ZAMBIA_MAP_PATH)
    setZambiaMap(true)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openDrcMap = useCallback(() => {
    window.history.pushState(null, '', DRC_MAP_PATH)
    setDrcMap(true)
    setZambiaMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openNamibiaMap = useCallback(() => {
    window.history.pushState(null, '', NAMIBIA_MAP_PATH)
    setNamibiaMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openAngolaMap = useCallback(() => {
    window.history.pushState(null, '', ANGOLA_MAP_PATH)
    setAngolaMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openTanzaniaMap = useCallback(() => {
    window.history.pushState(null, '', TANZANIA_MAP_PATH)
    setTanzaniaMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openSouthAfricaMap = useCallback(() => {
    window.history.pushState(null, '', SOUTH_AFRICA_MAP_PATH)
    setSouthAfricaMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openBotswanaMap = useCallback(() => {
    window.history.pushState(null, '', BOTSWANA_MAP_PATH)
    setBotswanaMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openMozambiqueMap = useCallback(() => {
    window.history.pushState(null, '', MOZAMBIQUE_MAP_PATH)
    setMozambiqueMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openZimbabweMap = useCallback(() => {
    window.history.pushState(null, '', ZIMBABWE_MAP_PATH)
    setZimbabweMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openMalawiMap = useCallback(() => {
    window.history.pushState(null, '', MALAWI_MAP_PATH)
    setMalawiMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setLesothoMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const openLesothoMap = useCallback(() => {
    window.history.pushState(null, '', LESOTHO_MAP_PATH)
    setLesothoMap(true)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setSelected(null)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [])

  const onSelect = useCallback(
    (c: CountryProfile) => {
      if (compareOpen) {
        toggleCompareCountry(c)
        return
      }
      if (c.iso3 === 'ZMB') {
        openZambiaMap()
        return
      }
      if (c.iso3 === 'COD') {
        openDrcMap()
        return
      }
      if (c.iso3 === 'NAM') {
        openNamibiaMap()
        return
      }
      if (c.iso3 === 'AGO') {
        openAngolaMap()
        return
      }
      if (c.iso3 === 'TZA') {
        openTanzaniaMap()
        return
      }
      if (c.iso3 === 'ZAF') {
        openSouthAfricaMap()
        return
      }
      if (c.iso3 === 'BWA') {
        openBotswanaMap()
        return
      }
      if (c.iso3 === 'MOZ') {
        openMozambiqueMap()
        return
      }
      if (c.iso3 === 'ZWE') {
        openZimbabweMap()
        return
      }
      if (c.iso3 === 'MWI') {
        openMalawiMap()
        return
      }
      if (c.iso3 === 'LSO') {
        openLesothoMap()
        return
      }
      setSelected(c)
    },
    [
      compareOpen,
      openAngolaMap,
      openBotswanaMap,
      openDrcMap,
      openLesothoMap,
      openMalawiMap,
      openMozambiqueMap,
      openNamibiaMap,
      openSouthAfricaMap,
      openTanzaniaMap,
      openZambiaMap,
      openZimbabweMap,
      toggleCompareCountry,
    ],
  )

  const closeCountryMap = useCallback(() => {
    const params = new URLSearchParams()
    params.set('tab', tab)
    if (selected) params.set('country', selected.iso3)
    window.history.pushState(null, '', `/?${params.toString()}`)
    setZambiaMap(false)
    setDrcMap(false)
    setNamibiaMap(false)
    setAngolaMap(false)
    setTanzaniaMap(false)
    setSouthAfricaMap(false)
    setBotswanaMap(false)
    setMozambiqueMap(false)
    setZimbabweMap(false)
    setMalawiMap(false)
    setLesothoMap(false)
  }, [selected, tab])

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
        if (selected) {
          setSelected(null)
          return
        }
        if (
          zambiaMap ||
          drcMap ||
          namibiaMap ||
          angolaMap ||
          tanzaniaMap ||
          southAfricaMap ||
          botswanaMap ||
          mozambiqueMap ||
          zimbabweMap ||
          malawiMap ||
          lesothoMap
        ) {
          closeCountryMap()
          return
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    printCountry,
    alertsOpen,
    selected,
    zambiaMap,
    drcMap,
    namibiaMap,
    angolaMap,
    tanzaniaMap,
    southAfricaMap,
    botswanaMap,
    mozambiqueMap,
    zimbabweMap,
    malawiMap,
    lesothoMap,
    closeCountryMap,
  ])

  const openCountry = useCallback(
    (country: CountryProfile) => {
      if (country.iso3 === 'ZMB') {
        openZambiaMap()
        return
      }
      if (country.iso3 === 'COD') {
        openDrcMap()
        return
      }
      if (country.iso3 === 'NAM') {
        openNamibiaMap()
        return
      }
      if (country.iso3 === 'AGO') {
        openAngolaMap()
        return
      }
      if (country.iso3 === 'TZA') {
        openTanzaniaMap()
        return
      }
      if (country.iso3 === 'ZAF') {
        openSouthAfricaMap()
        return
      }
      if (country.iso3 === 'BWA') {
        openBotswanaMap()
        return
      }
      if (country.iso3 === 'MOZ') {
        openMozambiqueMap()
        return
      }
      if (country.iso3 === 'ZWE') {
        openZimbabweMap()
        return
      }
      if (country.iso3 === 'MWI') {
        openMalawiMap()
        return
      }
      if (country.iso3 === 'LSO') {
        openLesothoMap()
        return
      }
      if (
        isZambiaMapPath(window.location.pathname) ||
        isDrcMapPath(window.location.pathname) ||
        isNamibiaMapPath(window.location.pathname) ||
        isAngolaMapPath(window.location.pathname) ||
        isTanzaniaMapPath(window.location.pathname) ||
        isSouthAfricaMapPath(window.location.pathname) ||
        isBotswanaMapPath(window.location.pathname) ||
        isMozambiqueMapPath(window.location.pathname) ||
        isZimbabweMapPath(window.location.pathname) ||
        isMalawiMapPath(window.location.pathname) ||
        isLesothoMapPath(window.location.pathname)
      ) {
        window.history.replaceState(null, '', '/')
      }
      setZambiaMap(false)
      setDrcMap(false)
      setNamibiaMap(false)
      setAngolaMap(false)
      setTanzaniaMap(false)
      setSouthAfricaMap(false)
      setBotswanaMap(false)
      setMozambiqueMap(false)
      setZimbabweMap(false)
      setMalawiMap(false)
      setLesothoMap(false)
      setAlertsOpen(false)
      setCompareOpen(false)
      setSelected(country)
    },
    [
      openAngolaMap,
      openBotswanaMap,
      openDrcMap,
      openLesothoMap,
      openMalawiMap,
      openMozambiqueMap,
      openNamibiaMap,
      openSouthAfricaMap,
      openTanzaniaMap,
      openZambiaMap,
      openZimbabweMap,
    ],
  )

  useEffect(() => {
    if (
      zambiaMap ||
      drcMap ||
      namibiaMap ||
      angolaMap ||
      tanzaniaMap ||
      southAfricaMap ||
      botswanaMap ||
      mozambiqueMap ||
      zimbabweMap ||
      malawiMap ||
      lesothoMap ||
      isZambiaMapPath(window.location.pathname) ||
      isDrcMapPath(window.location.pathname) ||
      isNamibiaMapPath(window.location.pathname) ||
      isAngolaMapPath(window.location.pathname) ||
      isTanzaniaMapPath(window.location.pathname) ||
      isSouthAfricaMapPath(window.location.pathname) ||
      isBotswanaMapPath(window.location.pathname) ||
      isMozambiqueMapPath(window.location.pathname) ||
      isZimbabweMapPath(window.location.pathname) ||
      isMalawiMapPath(window.location.pathname) ||
      isLesothoMapPath(window.location.pathname)
    )
      return
    const params = new URLSearchParams(window.location.search)
    if (selected) params.set('country', selected.iso3)
    else params.delete('country')
    params.set('tab', tab)
    const next = params.toString()
    const current = window.location.search.replace(/^\?/, '')
    if (next !== current) {
      window.history.replaceState(null, '', next ? `?${next}` : '/')
    }
  }, [
    selected,
    tab,
    zambiaMap,
    drcMap,
    namibiaMap,
    angolaMap,
    tanzaniaMap,
    southAfricaMap,
    botswanaMap,
    mozambiqueMap,
    zimbabweMap,
    malawiMap,
    lesothoMap,
  ])

  useEffect(() => {
    const onPop = () => {
      const onZambia = isZambiaMapPath(window.location.pathname)
      const onDrc = isDrcMapPath(window.location.pathname)
      const onNamibia = isNamibiaMapPath(window.location.pathname)
      const onAngola = isAngolaMapPath(window.location.pathname)
      const onTanzania = isTanzaniaMapPath(window.location.pathname)
      const onSouthAfrica = isSouthAfricaMapPath(window.location.pathname)
      const onBotswana = isBotswanaMapPath(window.location.pathname)
      const onMozambique = isMozambiqueMapPath(window.location.pathname)
      const onZimbabwe = isZimbabweMapPath(window.location.pathname)
      const onMalawi = isMalawiMapPath(window.location.pathname)
      const onLesotho = isLesothoMapPath(window.location.pathname)
      setZambiaMap(onZambia)
      setDrcMap(onDrc)
      setNamibiaMap(onNamibia)
      setAngolaMap(onAngola)
      setTanzaniaMap(onTanzania)
      setSouthAfricaMap(onSouthAfrica)
      setBotswanaMap(onBotswana)
      setMozambiqueMap(onMozambique)
      setZimbabweMap(onZimbabwe)
      setMalawiMap(onMalawi)
      setLesothoMap(onLesotho)
      const link = parseCountryLink(window.location.search)
      if (link.tab) setTab(link.tab)
      if (onZambia || onDrc || onNamibia || onAngola || onTanzania || onSouthAfrica || onBotswana || onMozambique || onZimbabwe || onMalawi || onLesotho) {
        setCompareOpen(false)
        setAlertsOpen(false)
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
      setAlertsOpen(false)
      setCompareOpen(false)
      if (c.iso3 === 'ZMB') {
        openZambiaMap()
        return
      }
      if (c.iso3 === 'COD') {
        openDrcMap()
        return
      }
      if (c.iso3 === 'NAM') {
        openNamibiaMap()
        return
      }
      if (c.iso3 === 'AGO') {
        openAngolaMap()
        return
      }
      if (c.iso3 === 'TZA') {
        openTanzaniaMap()
        return
      }
      if (c.iso3 === 'ZAF') {
        openSouthAfricaMap()
        return
      }
      if (c.iso3 === 'BWA') {
        openBotswanaMap()
        return
      }
      if (c.iso3 === 'MOZ') {
        openMozambiqueMap()
        return
      }
      if (c.iso3 === 'ZWE') {
        openZimbabweMap()
        return
      }
      if (c.iso3 === 'MWI') {
        openMalawiMap()
        return
      }
      if (c.iso3 === 'LSO') {
        openLesothoMap()
        return
      }
      if (
        isZambiaMapPath(window.location.pathname) ||
        isDrcMapPath(window.location.pathname) ||
        isNamibiaMapPath(window.location.pathname) ||
        isAngolaMapPath(window.location.pathname) ||
        isTanzaniaMapPath(window.location.pathname) ||
        isSouthAfricaMapPath(window.location.pathname) ||
        isBotswanaMapPath(window.location.pathname) ||
        isMozambiqueMapPath(window.location.pathname) ||
        isZimbabweMapPath(window.location.pathname) ||
        isMalawiMapPath(window.location.pathname) ||
        isLesothoMapPath(window.location.pathname)
      ) {
        window.history.replaceState(null, '', '/')
      }
      setZambiaMap(false)
      setDrcMap(false)
      setNamibiaMap(false)
      setAngolaMap(false)
      setTanzaniaMap(false)
      setSouthAfricaMap(false)
      setBotswanaMap(false)
      setMozambiqueMap(false)
      setZimbabweMap(false)
      setMalawiMap(false)
      setLesothoMap(false)
      setSelected(c)
    },
    [
      openAngolaMap,
      openBotswanaMap,
      openDrcMap,
      openLesothoMap,
      openMalawiMap,
      openMozambiqueMap,
      openNamibiaMap,
      openSouthAfricaMap,
      openTanzaniaMap,
      openZambiaMap,
      openZimbabweMap,
    ],
  )

  const openZambiaTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(zambiaCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [zambiaCountry])

  const openZambiaPrint = useCallback((mode: PrintMode) => {
    if (!zambiaCountry) return
    setPrintMode(mode)
    setPrintCountry(zambiaCountry)
  }, [zambiaCountry])

  const openDrcTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(drcCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [drcCountry])

  const openDrcPrint = useCallback((mode: PrintMode) => {
    if (!drcCountry) return
    setPrintMode(mode)
    setPrintCountry(drcCountry)
  }, [drcCountry])

  const openNamibiaTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(namibiaCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [namibiaCountry])

  const openNamibiaPrint = useCallback((mode: PrintMode) => {
    if (!namibiaCountry) return
    setPrintMode(mode)
    setPrintCountry(namibiaCountry)
  }, [namibiaCountry])

  const openAngolaTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(angolaCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [angolaCountry])

  const openAngolaPrint = useCallback((mode: PrintMode) => {
    if (!angolaCountry) return
    setPrintMode(mode)
    setPrintCountry(angolaCountry)
  }, [angolaCountry])

  const openTanzaniaTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(tanzaniaCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [tanzaniaCountry])

  const openTanzaniaPrint = useCallback((mode: PrintMode) => {
    if (!tanzaniaCountry) return
    setPrintMode(mode)
    setPrintCountry(tanzaniaCountry)
  }, [tanzaniaCountry])

  const openSouthAfricaTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(southAfricaCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [southAfricaCountry])

  const openSouthAfricaPrint = useCallback((mode: PrintMode) => {
    if (!southAfricaCountry) return
    setPrintMode(mode)
    setPrintCountry(southAfricaCountry)
  }, [southAfricaCountry])

  const openBotswanaTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(botswanaCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [botswanaCountry])

  const openBotswanaPrint = useCallback((mode: PrintMode) => {
    if (!botswanaCountry) return
    setPrintMode(mode)
    setPrintCountry(botswanaCountry)
  }, [botswanaCountry])

  const openMozambiqueTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(mozambiqueCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [mozambiqueCountry])

  const openMozambiquePrint = useCallback((mode: PrintMode) => {
    if (!mozambiqueCountry) return
    setPrintMode(mode)
    setPrintCountry(mozambiqueCountry)
  }, [mozambiqueCountry])

  const openZimbabweTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(zimbabweCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [zimbabweCountry])

  const openZimbabwePrint = useCallback((mode: PrintMode) => {
    if (!zimbabweCountry) return
    setPrintMode(mode)
    setPrintCountry(zimbabweCountry)
  }, [zimbabweCountry])

  const openMalawiTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(malawiCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [malawiCountry])

  const openMalawiPrint = useCallback((mode: PrintMode) => {
    if (!malawiCountry) return
    setPrintMode(mode)
    setPrintCountry(malawiCountry)
  }, [malawiCountry])

  const openLesothoTab = useCallback((id: MapTab) => {
    setTab(id)
    setSelected(lesothoCountry)
    setAlertsOpen(false)
    setCompareOpen(false)
  }, [lesothoCountry])

  const openLesothoPrint = useCallback((mode: PrintMode) => {
    if (!lesothoCountry) return
    setPrintMode(mode)
    setPrintCountry(lesothoCountry)
  }, [lesothoCountry])

  const compareIsos = compareList.map((c) => c.isoNumeric)
  const watchBadge = watchlist.length > 0 ? ` · ${watchlist.length}` : ''

  return (
    <div
      className={`app${selected && !compareOpen ? ' app--panel-open' : ''}${compareOpen ? ' app--compare' : ''}${alertsOpen ? ' app--alerts' : ''}${printCountry ? ' app--print-preview' : ''}`}
    >
      <div className="atmosphere no-print" aria-hidden="true" />

      <AtlasHeader
        theme={theme}
        onTheme={onTheme}
        iso={
          selected?.iso3 ??
          (lesothoMap
            ? 'LSO'
            : malawiMap
              ? 'MWI'
              : zimbabweMap
                ? 'ZWE'
                : mozambiqueMap
            ? 'MOZ'
            : botswanaMap
              ? 'BWA'
              : southAfricaMap
                ? 'ZAF'
                : tanzaniaMap
                  ? 'TZA'
                  : angolaMap
                    ? 'AGO'
                    : namibiaMap
                      ? 'NAM'
                      : drcMap
                        ? 'COD'
                        : 'ZMB')
        }
      />
      {!countryAtlas && (
        <header className="atlas-intro no-print">
          <div className="atlas-bound">
            <div>
              <p className="atlas-kicker">{locale==='en'?'Country intelligence':'Страновой обзор'}</p>
              <h1>{locale==='en'?'Africa by country':'Карта Африки'}</h1>
              <p>{locale==='en'?'Select a country to explore its indicators and reports.':'Выберите страну на карте или в поиске, чтобы открыть показатели и справки.'}</p>
            </div>
            <div className="atlas-search"><Search size={19}/><CountrySearch onSelect={openCountry}/></div>
          </div>
        </header>
      )}

      <main className="stage no-print">
        {zambiaMap ? (
          <ZambiaMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openZambiaTab}
            onPrint={openZambiaPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (zambiaCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'ZMB') || current.length >= 4
                      ? current
                      : [zambiaCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : drcMap ? (
          <DrcMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openDrcTab}
            onPrint={openDrcPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (drcCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'COD') || current.length >= 4
                      ? current
                      : [drcCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : namibiaMap ? (
          <NamibiaMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openNamibiaTab}
            onPrint={openNamibiaPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (namibiaCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'NAM') || current.length >= 4
                      ? current
                      : [namibiaCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : angolaMap ? (
          <AngolaMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openAngolaTab}
            onPrint={openAngolaPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (angolaCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'AGO') || current.length >= 4
                      ? current
                      : [angolaCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : tanzaniaMap ? (
          <TanzaniaMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openTanzaniaTab}
            onPrint={openTanzaniaPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (tanzaniaCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'TZA') || current.length >= 4
                      ? current
                      : [tanzaniaCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : southAfricaMap ? (
          <SouthAfricaMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openSouthAfricaTab}
            onPrint={openSouthAfricaPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (southAfricaCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'ZAF') || current.length >= 4
                      ? current
                      : [southAfricaCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : botswanaMap ? (
          <BotswanaMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openBotswanaTab}
            onPrint={openBotswanaPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (botswanaCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'BWA') || current.length >= 4
                      ? current
                      : [botswanaCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : mozambiqueMap ? (
          <MozambiqueMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openMozambiqueTab}
            onPrint={openMozambiquePrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (mozambiqueCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'MOZ') || current.length >= 4
                      ? current
                      : [mozambiqueCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : zimbabweMap ? (
          <ZimbabweMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openZimbabweTab}
            onPrint={openZimbabwePrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (zimbabweCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'ZWE') || current.length >= 4
                      ? current
                      : [zimbabweCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : malawiMap ? (
          <MalawiMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openMalawiTab}
            onPrint={openMalawiPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (malawiCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'MWI') || current.length >= 4
                      ? current
                      : [malawiCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : lesothoMap ? (
          <LesothoMapPage
            onBack={closeCountryMap}
            watchBadge={watchBadge}
            alertsOpen={alertsOpen}
            compareOpen={compareOpen}
            onOpenTab={openLesothoTab}
            onPrint={openLesothoPrint}
            onToggleAlerts={() => {
              setAlertsOpen((value) => !value)
              if (!alertsOpen) setCompareOpen(false)
            }}
            onToggleCompare={() => {
              if (!compareOpen) {
                const params = new URLSearchParams()
                params.set('tab', tab)
                window.history.pushState(null, '', `/?${params.toString()}`)
                setZambiaMap(false)
                setDrcMap(false)
                setNamibiaMap(false)
                setAngolaMap(false)
                setTanzaniaMap(false)
                setSouthAfricaMap(false)
                setBotswanaMap(false)
                setMozambiqueMap(false)
                setZimbabweMap(false)
                setMalawiMap(false)
                setLesothoMap(false)
                setSelected(null)
                setAlertsOpen(false)
                if (lesothoCountry) {
                  setCompareList((current) =>
                    current.some((item) => item.iso3 === 'LSO') || current.length >= 4
                      ? current
                      : [lesothoCountry, ...current],
                  )
                }
                setCompareOpen(true)
                return
              }
              setCompareOpen(false)
            }}
          />
        ) : (
          <div className="map-workspace">
         <div className="map-main">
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
            </>
          ) : null}
        </div>
        <div className="map-key" id="legend">
        {mapLayer === 'richness' ? (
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
            {mapScale && (
              <span className="index-range">
                {formatObserved(mapScale.min)}
                {mapScale.max !== mapScale.min && <>
                  <span className="index-gradient" style={{background:'linear-gradient(90deg, '+[0,.25,.5,.75,1].map(n=>fillFromIndicator(n,theme)).join(', ')+')'}}/>
                  {formatObserved(mapScale.max)}
                </>}
                {' '}{mapUnit}
              </span>
            )}
          </div>
        )}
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
         </div>
         <MapIndex values={[...mapCells.values()]} onSelect={onSelect} title={mapLayer==='indicator'?mapChoice?.label:undefined} unit={mapUnit} year={mapYear}/>
        </div>
        )}
        {!compareOpen ? (
          <CountryPanel
            country={selected}
            tab={tab}
            onTabChange={setTab}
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
      {printCountry && printMode === 'dossier' && printCountry.iso3 === 'NAM' ? (
        <NamDossier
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
      {printCountry && printMode === 'market' && printCountry.iso3 === 'NAM' ? (
        <NamMarketEntry
          iso3={printCountry.iso3}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}
      {printCountry && printMode === 'people' && printCountry.iso3 === 'ZMB' ? (
        <ZmbPeopleCustoms
          iso3={printCountry.iso3}
          preview
          onClosePreview={() => setPrintCountry(null)}
          onPrint={runPrint}
        />
      ) : null}

      <footer className="map-footer no-print">
        <VisitBeacon countryIso={selected?.iso3 ?? null} />
      </footer>
    </div>
  )
}
