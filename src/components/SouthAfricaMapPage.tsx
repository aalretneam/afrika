import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleDot,
  Crosshair,
  Layers,
  List,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  Mountain,
  Pickaxe,
  Plus,
  RotateCcw,
  Satellite,
  Search,
  Trees,
  X,
  Zap,
} from 'lucide-react'
import { useLocale } from '../i18n/LocaleContext'
import { useSouthAfricaViewport } from '../hooks/useSouthAfricaViewport'
import {
  DEFAULT_LAYERS,
  points,
  pointCount,
  countryName,
  cover,
  satellite,
  type MapPoint,
  type Base,
  type Geography,
  type Layer,
} from '../lib/south-africaMap'
import { MIN_ZOOM, MAX_ZOOM, scaleBar } from '../lib/south-africaViewport'
import { SouthAfricaCountryMenu, type CountryProps, type Section } from './SouthAfricaCountryMenu'
import { SouthAfricaGeography } from './SouthAfricaGeography'
import './ZambiaAtlas.css'

const backgrounds = [
  ['terrain', Mountain, 'Рельеф', 'Terrain'],
  ['satellite', Satellite, 'Спутник', 'Satellite'],
  ['cover', Trees, 'Покров', 'Land cover'],
] as const
const layersList = [
  ['cities', 'Города', 'Cities'],
  ['roads', 'Автодороги', 'Roads'],
  ['rail', 'Железные дороги', 'Railways'],
  ['water', 'Реки и озёра', 'Rivers and lakes'],
  ['provinces', 'Регионы', 'Regions'],
  ['plants', 'Электростанции', 'Power plants'],
  ['mines', 'Горные объекты', 'Mining sites'],
  ['foreign', 'Объекты за границей', 'Sites outside South Africa'],
] as const
const layersWithPoints = layersList.filter(([key]) => pointCount(key))
const localCount = points.filter((p) => !p.country).length

function SymbolKey({ layer }: { layer: Layer }) {
  const Icon = layer === 'cities' ? CircleDot : layer === 'plants' ? Zap : Pickaxe
  return (
    <span aria-hidden className={'zm-symbol ' + layer}>
      {pointCount(layer) > 0 && <Icon size={16} />}
    </span>
  )
}

function PointNotes({ point: p, en }: { point: MapPoint; en: boolean }) {
  const plant = p.layer === 'plants',
    city = p.layer === 'cities'
  const title = city
    ? p.capital
      ? en
        ? 'Capital'
        : 'Столица'
      : en
        ? 'City'
        : 'Город'
    : plant
      ? en
        ? 'Power plant'
        : 'Электростанция'
      : en
        ? 'Mining archive'
        : 'Архив горных объектов'
  const volume = en
    ? p.volume.replace('ресурсы', 'resources').replace('добыча', 'production').replace('за год', 'per year')
    : p.volume
  return (
    <>
      <small>
        {countryName(p.country, en)} · {title}
      </small>
      <h3>{en ? p.nameEn : p.name}</h3>
      {city ? (
        <p>
          {en ? p.name : p.nameEn} · {en ? 'Population estimate' : 'Оценка населения'}{' '}
          {p.population?.toLocaleString(en ? 'en-US' : 'ru-RU') ?? '-'}
        </p>
      ) : (
        <p>{en ? p.detailEn : p.detail}</p>
      )}
      {volume && <p>{volume}</p>}
      {city ? (
        <small>Natural Earth · POP_MAX · {en ? 'year unavailable' : 'год не указан'}</small>
      ) : plant ? (
        <small>WRI · GPPD · ZAF</small>
      ) : (
        <>
          <small>
            {en
              ? 'Historical record. Current status unverified.'
              : 'Архивная запись. Текущий статус не проверен.'}
          </small>
          <a
            target="_blank"
            rel="noreferrer"
            href={'https://mrdata.usgs.gov/mrds/show-mrds.php?dep_id=' + p.id.slice(5)}
          >
            USGS MRDS · {p.id.slice(5)} <ArrowUpRight size={13} />
          </a>
        </>
      )}
    </>
  )
}

function MapWorkspace({ visible, onSources }: { visible: boolean; onSources: () => void }) {
  const en = useLocale().locale === 'en'
  const { size, view, wrapRef, bindings, zoom, reset, focus } = useSouthAfricaViewport()
  const [geo, setGeo] = useState<Geography>()
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [base, setBase] = useState<Base>('terrain')
  const [layers, setLayers] = useState(DEFAULT_LAYERS)
  const [objects, setObjects] = useState(false)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MapPoint[]>([])
  const [active, setActive] = useState<MapPoint>()
  const [expanded, setExpanded] = useState(false)
  const [showDrawer, setShowDrawer] = useState(false)
  const side = useRef<HTMLElement>(null)
  const fullButton = useRef<HTMLButtonElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const scale = scaleBar(size, view)
  const regional = layers.foreign
  const toggleLabel = expanded
    ? en
      ? 'Exit full screen'
      : 'Выйти из полноэкранного режима'
    : en
      ? 'Full screen'
      : 'На весь экран'
  const closeLabel = en ? 'Close' : 'Закрыть'
  const showLayers = en ? 'Layers' : 'Слои'
  const objectTitle = en ? 'Places' : 'Объекты'
  const exitFull = () => {
    setExpanded(false)
    setShowDrawer(false)
    fullButton.current?.focus()
  }
  const openSources = () => {
    if (expanded) exitFull()
    onSources()
  }

  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/geo/south-africa.json', { signal: ctrl.signal })
      .then((response) => {
        if (!response.ok) throw Error('Missing geography')
        return response.json()
      })
      .then((data: Geography) => {
        if (!data.outline || !data.rail || !data.provinces?.length) throw Error('Incomplete geography')
        if (!ctrl.signal.aborted) setGeo(data)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setError(true)
      })
    return () => ctrl.abort()
  }, [retry])

  useEffect(() => {
    if (!visible || (!expanded && !active && !group.length)) return
    function key(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (!expanded && !container.current?.contains(event.target as Node)) return
      event.stopPropagation()
      if (showDrawer) setShowDrawer(false)
      else if (active) setActive(undefined)
      else if (group.length) setGroup([])
      else exitFull()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [visible, expanded, active, showDrawer, group])

  useEffect(() => {
    if (!expanded) return
    const el = container.current
    const restored: HTMLElement[] = []
    for (
      let node: HTMLElement | null = el;
      node?.parentElement && node !== document.body;
      node = node.parentElement
    ) {
      for (const sibling of Array.from(node.parentElement.children)) {
        if (sibling instanceof HTMLElement && sibling !== node && !sibling.inert) {
          restored.push(sibling)
          sibling.inert = true
        }
      }
    }
    return () =>
      restored.forEach((s) => {
        s.inert = false
      })
  }, [expanded])

  const select = (point: MapPoint, center = false) => {
    setLayers((current) => (current[point.layer] ? current : { ...current, [point.layer]: true }))
    if (!center) setGroup([])
    setActive(point)
    setShowDrawer(false)
    if (center) {
      focus(point)
      if (!expanded && window.innerWidth <= 900) wrapRef.current?.scrollIntoView({ block: 'center' })
    }
    bindings.ref.current?.focus({ preventScroll: true })
  }
  const pick = (items: MapPoint[]) => {
    if (items.length === 1) {
      select(items[0])
      return
    }
    setActive(undefined)
    setQuery('')
    setGroup(items)
    setObjects(true)
    if (expanded) setShowDrawer(true)
    if (window.innerWidth <= 900 && !expanded) side.current?.scrollIntoView({ block: 'start' })
  }
  const toggle = (key: Layer) => {
    if (active?.layer === key) setActive(undefined)
    setGroup([])
    setLayers((current) => ({ ...current, [key]: !current[key] }))
  }
  function restore() {
    setLayers(DEFAULT_LAYERS)
    setBase('terrain')
    setQuery('')
    setGroup([])
    setActive(undefined)
    reset()
  }
  const results = group.length
    ? group
    : points.filter((p) => (regional || !p.country) && p.search.includes(query.trim().toLowerCase()))
  const resetTitle = en ? 'Fit South Africa' : 'Показать всю ЮАР'
  const plus = en ? 'Zoom in' : 'Приблизить',
    minus = en ? 'Zoom out' : 'Отдалить'
  return (
    <div
      hidden={!visible}
      className={'zm-workspace' + (expanded ? ' zm-expanded' : '') + (showDrawer ? ' has-drawer' : '')}
      ref={container}
    >
      <div ref={wrapRef} className="zm-canvas">
        <svg
          {...bindings}
          className="zm-map"
          viewBox={'0 0 ' + size.w + ' ' + size.h}
          tabIndex={0}
          role="group"
          aria-label={en ? 'Interactive map of South Africa' : 'Интерактивная карта ЮАР'}
        >
          {geo && (
            <SouthAfricaGeography
              geo={geo}
              layers={layers}
              base={base}
              size={size}
              view={view}
              active={active}
              onPick={pick}
            />
          )}
        </svg>
        {!geo && (
          <div className="zm-loading" role="status">
            {error ? (
              <>
                <span>{en ? 'Map unavailable' : 'Карта не загрузилась'}</span>
                <button
                  onClick={() => {
                    setError(false)
                    setRetry((v) => v + 1)
                  }}
                >
                  {en ? 'Try again' : 'Повторить'}
                </button>
              </>
            ) : en ? (
              'Loading map…'
            ) : (
              'Загрузка карты…'
            )}
          </div>
        )}
        <div className="zm-north" aria-hidden="true">
          N
          <svg width="26" height="32" viewBox="0 0 26 32">
            <path d="M13 1L24 30L13 24L2 30Z" fill="#fffdf3" stroke="#1b433e" strokeWidth="1.25" />
            <path d="M13 1V24L2 30Z" fill="#1b433e" />
          </svg>
        </div>
        <div className="zm-controls">
          <button
            ref={fullButton}
            onClick={() => (expanded ? exitFull() : setExpanded(true))}
            aria-label={toggleLabel}
            title={toggleLabel}
          >
            {expanded ? <Minimize /> : <Maximize />}
          </button>
          <div>
            <button disabled={view.k >= MAX_ZOOM} onClick={() => zoom(1.45)} aria-label={plus} title={plus}>
              <Plus />
            </button>
            <button
              disabled={view.k <= MIN_ZOOM}
              onClick={() => zoom(1 / 1.45)}
              aria-label={minus}
              title={minus}
            >
              <Minus />
            </button>
          </div>
          <button
            onClick={() => {
              reset()
              setActive(undefined)
              setGroup([])
            }}
            aria-label={resetTitle}
            title={resetTitle}
          >
            <Crosshair />
          </button>
          {expanded && (
            <button
              className="zm-drawer-trigger"
              onClick={() => setShowDrawer((v) => !v)}
              aria-label={showLayers}
            >
              <Layers />
            </button>
          )}
        </div>
        {active && (
          <aside className="zm-info" aria-live="polite">
            <button aria-label={closeLabel} onClick={() => setActive(undefined)}>
              <X size={17} />
            </button>
            <PointNotes point={active} en={en} />
          </aside>
        )}
        <div className="zm-scale">
          <span style={{ width: scale.pixels }} />
          {scale.km} {en ? 'km' : 'км'}
        </div>
        <button className="zm-credit" onClick={openSources}>
          {base === 'satellite'
            ? satellite.attribution
            : base === 'cover'
              ? 'ESA WorldCover 2021 · CC BY 4.0'
              : 'Mapzen · Natural Earth'}{' '}
          <ArrowUpRight size={11} />
        </button>
      </div>
      <aside ref={side} className="zm-side" aria-label={en ? 'Map settings' : 'Настройки карты'}>
        <div className="zm-switch">
          <button
            aria-pressed={!objects}
            onClick={() => {
              setObjects(false)
              setGroup([])
            }}
          >
            <Layers size={16} />
            {showLayers}
          </button>
          <button
            aria-pressed={objects}
            onClick={() => {
              setObjects(true)
              setGroup([])
            }}
          >
            <List size={17} />
            {objectTitle} <small>{regional ? points.length : localCount}</small>
          </button>
          {expanded && (
            <button
              className="zm-drawer-trigger"
              onClick={() => setShowDrawer(false)}
              aria-label={closeLabel}
            >
              <X size={18} />
            </button>
          )}
        </div>
        {!objects ? (
          <div className="zm-layer-panel">
            <h3>{en ? 'Base map' : 'Основа карты'}</h3>
            <div className="zm-bases">
              {backgrounds.map(([id, Icon, ru, eng]) => (
                <button key={id} onClick={() => setBase(id)} aria-pressed={id === base}>
                  <Icon size={19} />
                  {en ? eng : ru}
                </button>
              ))}
            </div>
            {base === 'cover' && (
              <div className="zm-cover">
                {cover.classes.map((c) => (
                  <span key={c.code}>
                    <i style={{ background: c.color }} />
                    {en ? c.name : c.label}
                  </span>
                ))}
              </div>
            )}
            <div className="zm-layer-heading">
              <h3>{en ? 'Map layers' : 'Слои карты'}</h3>
              <button onClick={restore}>
                <RotateCcw size={13} />
                {en ? 'Reset' : 'Сбросить'}
              </button>
            </div>
            {layersList.map(([key, ru, eng]) => (
              <button
                className={'zm-row ' + key}
                key={key}
                role="switch"
                aria-checked={layers[key]}
                onClick={() => toggle(key)}
              >
                <SymbolKey layer={key} />
                <span>{en ? eng : ru}</span>
                {!!pointCount(key) && <small>{pointCount(key)}</small>}
                <i>
                  <Check size={10} />
                </i>
              </button>
            ))}
            <p className="zm-note">
              {en
                ? 'Power plants from WRI GPPD, filtered to the mainland South Africa polygon. Mining sites are historical USGS records.'
                : 'Станции WRI GPPD внутри материкового полигона ЮАР. Горные объекты из архива USGS.'}
            </p>
          </div>
        ) : (
          <>
            <div className="zm-find">
              <Search size={17} />
              <input
                type="search"
                aria-label={en ? 'Find a place' : 'Найти объект'}
                placeholder={en ? 'Place, power plant, mineral' : 'Город, станция, сырьё'}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setGroup([])
                }}
              />
            </div>
            {group.length > 0 ? (
              <button className="zm-filter" onClick={() => setGroup([])}>
                {en ? 'Group on map' : 'Группа на карте'} · {group.length} <X size={15} />
              </button>
            ) : (
              <label className="zm-foreign">
                <input type="checkbox" checked={regional} onChange={() => toggle('foreign')} />
                {en ? 'Include adjacent countries' : 'Включить соседние страны'}
              </label>
            )}
            <div className="zm-results">
              {results.length === 0 && (
                <p>
                  {en ? 'No results. Try a different name.' : 'Объект не найден. Попробуйте другое название.'}
                </p>
              )}
              {layersWithPoints.map(([key, ru, eng]) => {
                const items = results.filter((p) => p.layer === key)
                return (
                  items.length > 0 && (
                    <div key={key}>
                      <h3>
                        <SymbolKey layer={key} />
                        {en ? eng : ru} · {items.length}
                      </h3>
                      {items.map((p) => (
                        <button key={p.id} aria-pressed={active?.id === p.id} onClick={() => select(p, true)}>
                          <span>
                            {en ? p.nameEn : p.name}
                            <small>
                              {p.layer === 'cities'
                                ? en
                                  ? p.name
                                  : p.nameEn
                                : (p.country ? countryName(p.country, en) + ' · ' : '') +
                                  (en ? p.detailEn : p.detail)}
                            </small>
                          </span>
                          <ChevronRight size={15} />
                        </button>
                      ))}
                    </div>
                  )
                )
              })}
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

export default function SouthAfricaMapPage(props: CountryProps) {
  const [section, setSection] = useState<Section>('map')
  const en = useLocale().locale === 'en'
  return (
    <section className="zambia-page">
      <SouthAfricaCountryMenu section={section} onSection={setSection} {...props} />
      <MapWorkspace visible={section === 'map'} onSources={() => setSection('sources')} />
      {section === 'map' && (
        <div className="zm-footer">
          <MapPin size={14} />
          {en
            ? 'Select a marker for details. Double-click or use Ctrl + scroll to zoom.'
            : 'Нажмите на объект для подробностей. Для увеличения дважды нажмите на карту или используйте Ctrl и колесо мыши.'}
        </div>
      )}
    </section>
  )
}
