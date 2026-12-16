import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { geoEquirectangular, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { AFRICA_ISO } from '../data/africaIso'
import {
  ZAMBIA_LAYERS,
  ZAMBIA_NUMERIC_ID,
  ZAMBIA_SOURCES,
  zambiaCities,
  zambiaCorridors,
  zambiaCover,
  zambiaFrame,
  zambiaInfrastructure,
  zambiaLakes,
  zambiaLayerHasData,
  zambiaNeighbors,
  zambiaPointLine,
  zambiaRelief,
  zambiaReserves,
  zambiaRivers,
  zambiaSatellite,
  type ZambiaLayerId,
} from '../lib/zambiaMap'
import { ZambiaCountryMenu } from './ZambiaCountryMenu'
import type { MapTab } from '../types'

interface Props {
  onBack: () => void
  tab: MapTab
  watchBadge: string
  alertsOpen: boolean
  compareOpen: boolean
  onOpenTab: (tab: MapTab) => void
  onPrint: (mode: 'onepager' | 'brief' | 'dossier' | 'market' | 'people') => void
  onToggleAlerts: () => void
  onToggleCompare: () => void
}

type Topo = Topology<{ countries: GeometryCollection }>
type PointKind = 'city' | 'plant' | 'reserve'

interface MapPoint {
  id: string
  kind: PointKind
  layer: ZambiaLayerId
  line: string
  short: string
  detail: string
  lon: number
  lat: number
  number: number
}

interface PlacedPoint extends MapPoint {
  x: number
  y: number
}

interface LabelBox {
  left: number
  right: number
  top: number
  bottom: number
}

interface PlacedLabel {
  key: string
  x: number
  y: number
  text: string
  anchor: 'start' | 'end' | 'middle'
  dx: number
  dy: number
  kind: 'country' | 'city'
}

const INITIAL_LAYERS: Record<ZambiaLayerId, boolean> = {
  satellite: zambiaLayerHasData('satellite'),
  cover: false,
  relief: false,
  corridors: zambiaLayerHasData('corridors'),
  reserves: zambiaLayerHasData('reserves'),
  cities: zambiaLayerHasData('cities'),
  infrastructure: zambiaLayerHasData('infrastructure'),
}

const WATER_COLOR = zambiaCover.classes.find((item) => item.code === 80)?.color ?? '#0064c8'

const MAP_POINTS: MapPoint[] = [
  ...zambiaCities.map((item) => pointFrom('city', 'cities', item)),
  ...zambiaInfrastructure.map((item) => pointFrom('plant', 'infrastructure', item)),
  ...zambiaReserves.map((item) => pointFrom('reserve', 'reserves', item)),
].map((item, index) => ({ ...item, number: index + 1 }))

function pointFrom(
  kind: PointKind,
  layer: ZambiaLayerId,
  item: (typeof zambiaCities)[number] | (typeof zambiaInfrastructure)[number] | (typeof zambiaReserves)[number],
): Omit<MapPoint, 'number'> {
  return {
    id: item.properties.id,
    kind,
    layer,
    line: zambiaPointLine(item.properties),
    short: item.properties.label,
    detail: item.properties.detail,
    lon: item.geometry.coordinates[0],
    lat: item.geometry.coordinates[1],
  }
}

function clusterPoints(points: PlacedPoint[], radius: number): PlacedPoint[][] {
  const parent = points.map((_, index) => index)
  const find = (index: number): number => {
    let cursor = index
    while (parent[cursor] !== cursor) cursor = parent[cursor]
    return cursor
  }
  for (let left = 0; left < points.length; left += 1) {
    for (let right = left + 1; right < points.length; right += 1) {
      const dx = points[left].x - points[right].x
      const dy = points[left].y - points[right].y
      if (dx * dx + dy * dy > radius * radius) continue
      const a = find(left)
      const b = find(right)
      if (a !== b) parent[b] = a
    }
  }
  const groups = new Map<number, PlacedPoint[]>()
  points.forEach((point, index) => {
    const root = find(index)
    const group = groups.get(root) ?? []
    group.push(point)
    groups.set(root, group)
  })
  return [...groups.values()]
}

function clusterKey(members: PlacedPoint[]): string {
  return members
    .map((item) => item.id)
    .sort()
    .join('+')
}

function outwardLabel(
  x: number,
  y: number,
  cx: number,
  cy: number,
): { anchor: PlacedLabel['anchor']; dx: number; dy: number }[] {
  const dx = x - cx
  const dy = y - cy
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx < 0
      ? [
          { anchor: 'end', dx: -8, dy: 0 },
          { anchor: 'end', dx: -8, dy: -14 },
          { anchor: 'end', dx: -8, dy: 14 },
        ]
      : [
          { anchor: 'start', dx: 8, dy: 0 },
          { anchor: 'start', dx: 8, dy: -14 },
          { anchor: 'start', dx: 8, dy: 14 },
        ]
  }
  return dy < 0
    ? [
        { anchor: 'middle', dx: 0, dy: -16 },
        { anchor: 'start', dx: 8, dy: -12 },
        { anchor: 'end', dx: -8, dy: -12 },
      ]
    : [
        { anchor: 'middle', dx: 0, dy: 16 },
        { anchor: 'start', dx: 8, dy: 14 },
        { anchor: 'end', dx: -8, dy: 14 },
      ]
}

function labelBox(
  x: number,
  y: number,
  text: string,
  anchor: PlacedLabel['anchor'],
  dx: number,
  dy: number,
  charWidth: number,
): LabelBox {
  const width = text.length * charWidth
  const left =
    anchor === 'end' ? x + dx - width : anchor === 'middle' ? x + dx - width / 2 : x + dx
  const top = y + dy - charWidth
  return { left: left - 4, right: left + width + 4, top: top - 2, bottom: top + charWidth + 6 }
}

function boxesHit(left: LabelBox, right: LabelBox): boolean {
  return (
    left.left < right.right &&
    right.left < left.right &&
    left.top < right.bottom &&
    right.top < left.bottom
  )
}

function boxInside(box: LabelBox, width: number, height: number): boolean {
  return box.left >= 8 && box.right <= width - 8 && box.top >= 8 && box.bottom <= height - 8
}

function placeText(
  x: number,
  y: number,
  texts: string[],
  taken: LabelBox[],
  size: { w: number; h: number },
  charWidth: number,
  first: { anchor: PlacedLabel['anchor']; dx: number; dy: number }[] = [],
): { text: string; anchor: PlacedLabel['anchor']; dx: number; dy: number } | null {
  const options: { anchor: PlacedLabel['anchor']; dx: number; dy: number }[] = [
    ...first,
    { anchor: 'start', dx: 8, dy: -8 },
    { anchor: 'end', dx: -8, dy: -8 },
    { anchor: 'start', dx: 8, dy: 14 },
    { anchor: 'end', dx: -8, dy: 14 },
    { anchor: 'middle', dx: 0, dy: -16 },
    { anchor: 'middle', dx: 0, dy: 18 },
    { anchor: 'start', dx: 12, dy: 3 },
    { anchor: 'end', dx: -12, dy: 3 },
    { anchor: 'start', dx: 10, dy: -18 },
    { anchor: 'end', dx: -10, dy: -18 },
    { anchor: 'middle', dx: 0, dy: -28 },
    { anchor: 'middle', dx: 0, dy: 30 },
    { anchor: 'start', dx: 16, dy: -24 },
    { anchor: 'end', dx: -16, dy: -24 },
  ]
  for (const text of texts) {
    if (!text) continue
    for (const option of options) {
      const box = labelBox(x, y, text, option.anchor, option.dx, option.dy, charWidth)
      if (!boxInside(box, size.w, size.h)) continue
      if (taken.some((item) => boxesHit(box, item))) continue
      taken.push(box)
      return { text, ...option }
    }
  }
  return null
}

function namedFeatures(items: readonly { properties: { label: string } }[]): string[] {
  return [...new Set(items.map((item) => item.properties.label).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'ru'),
  )
}

const LAKE_NAMES = namedFeatures(zambiaLakes)
const RIVER_NAMES = namedFeatures(zambiaRivers)

/** 1 shows the whole frame. Above 4 the same screen-size labels crowd the view. */
const MIN_ZOOM = 1
const MAX_ZOOM = 4

interface MapView {
  k: number
  x: number
  y: number
}

function clampView(next: MapView, size: { w: number; h: number }): MapView {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next.k))
  const minX = size.w * (1 - k)
  const minY = size.h * (1 - k)
  return {
    k,
    x: Math.min(0, Math.max(minX, next.x)),
    y: Math.min(0, Math.max(minY, next.y)),
  }
}

function zoomAt(
  current: MapView,
  cx: number,
  cy: number,
  nextK: number,
  size: { w: number; h: number },
): MapView {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextK))
  const ratio = k / current.k
  return clampView(
    {
      k,
      x: cx * (1 - ratio) + current.x * ratio,
      y: cy * (1 - ratio) + current.y * ratio,
    },
    size,
  )
}

export function ZambiaMapPage({
  onBack,
  tab,
  watchBadge,
  alertsOpen,
  compareOpen,
  onOpenTab,
  onPrint,
  onToggleAlerts,
  onToggleCompare,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [view, setView] = useState<MapView>({ k: 1, x: 0, y: 0 })
  const [size, setSize] = useState({ w: 960, h: 680 })
  const viewRef = useRef(view)
  viewRef.current = view
  const sizeRef = useRef(size)
  sizeRef.current = size
  const ignoreClick = useRef(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ id: number; x: number; y: number; vx: number; vy: number } | null>(null)
  const pinch = useRef<{ dist: number; view: MapView; mx: number; my: number } | null>(null)
  const [countries, setCountries] = useState<Feature<Geometry>[]>([])
  const [outline, setOutline] = useState<Feature<Geometry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [layersOn, setLayersOn] = useState(INITIAL_LAYERS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusTick, setFocusTick] = useState(0)
  const [openCluster, setOpenCluster] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/countries-110m.json')
      .then((response) => {
        if (!response.ok) throw new Error('topo')
        return response.json()
      })
      .then((raw: Topo) => {
        if (cancelled) return
        const collection = feature(
          raw,
          raw.objects.countries,
        ) as unknown as FeatureCollection<Geometry>
        const match =
          collection.features.find((item) => String(item.id ?? '') === ZAMBIA_NUMERIC_ID) ?? null
        if (!match) {
          setFailed(true)
          setCountries([])
          setOutline(null)
          return
        }
        setCountries(collection.features)
        setOutline(match)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      const w = Math.max(280, width)
      // Keep the sticky map short enough on a phone so the list still fits below.
      const h =
        w < 520
          ? Math.min(360, Math.max(280, w * 0.92))
          : Math.min(760, Math.max(520, w * 0.78))
      const prev = sizeRef.current
      if (Math.abs(prev.w - w) < 1 && Math.abs(prev.h - h) < 1) return
      setSize({ w, h })
      setView({ k: 1, x: 0, y: 0 })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!selectedId) return
    document.getElementById(`zambia-item-${selectedId}`)?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    })
  }, [selectedId])

  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = el.getBoundingClientRect()
      const box = sizeRef.current
      const x = ((event.clientX - rect.left) / rect.width) * box.w
      const y = ((event.clientY - rect.top) / rect.height) * box.h
      const delta = Math.max(-100, Math.min(100, event.deltaY))
      const factor = Math.exp(-delta / 400)
      setView((current) => zoomAt(current, x, y, current.k * factor, box))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const fitted = useMemo(() => {
    if (!outline) return null
    const frame: Feature<Geometry> = {
      type: 'Feature',
      properties: {},
      geometry: zambiaFrame as Geometry,
    }
    const pad = size.w < 520 ? 36 : 28
    const projection = geoEquirectangular().fitExtent(
      [
        [pad, pad],
        [size.w - pad, size.h - pad],
      ],
      frame,
    )
    return { projection, path: geoPath(projection) }
  }, [outline, size])

  const neighborFeatures = useMemo(() => {
    const ids = new Set(zambiaNeighbors.map((item) => item.id))
    return countries.filter((item) => ids.has(String(item.id ?? '')))
  }, [countries])

  const outlineD = outline && fitted ? (fitted.path(outline as GeoPermissibleObjects) ?? '') : ''
  const frameD = fitted
    ? (fitted.path({ type: 'Feature', properties: {}, geometry: zambiaFrame as Geometry } as GeoPermissibleObjects) ?? '')
    : ''
  const satelliteOn = layersOn.satellite && zambiaLayerHasData('satellite')
  const coverOn = layersOn.cover && zambiaLayerHasData('cover')
  const reliefOn = layersOn.relief && zambiaLayerHasData('relief')

  const satelliteBox = useMemo(() => {
    if (!fitted || !satelliteOn) return null
    return rasterBox(
      fitted.projection,
      zambiaSatellite.west,
      zambiaSatellite.south,
      zambiaSatellite.east,
      zambiaSatellite.north,
    )
  }, [fitted, satelliteOn])

  const coverBox = useMemo(() => {
    if (!fitted || !coverOn) return null
    return rasterBox(fitted.projection, zambiaCover.west, zambiaCover.south, zambiaCover.east, zambiaCover.north)
  }, [fitted, coverOn])

  const reliefBox = useMemo(() => {
    if (!fitted || !reliefOn) return null
    return rasterBox(
      fitted.projection,
      zambiaRelief.west,
      zambiaRelief.south,
      zambiaRelief.east,
      zambiaRelief.north,
    )
  }, [fitted, reliefOn])

  const placed = useMemo(() => {
    if (!fitted) return []
    return MAP_POINTS.filter((item) => layersOn[item.layer]).flatMap((item) => {
      const xy = fitted.projection([item.lon, item.lat])
      if (!xy) return []
      return [{ ...item, x: view.x + xy[0] * view.k, y: view.y + xy[1] * view.k }]
    })
  }, [fitted, layersOn, view])

  const cityGroups = useMemo(
    () => clusterPoints(placed.filter((item) => item.kind === 'city'), 1),
    [placed],
  )
  const otherGroups = useMemo(
    () => clusterPoints(
      placed.filter((item) => item.kind !== 'city'),
      28,
    ),
    [placed],
  )

  const labels = useMemo(() => {
    const taken: LabelBox[] = []
    for (const group of otherGroups) {
      if (group.length < 2) continue
      const cx = group.reduce((sum, item) => sum + item.x, 0) / group.length
      const cy = group.reduce((sum, item) => sum + item.y, 0) / group.length
      taken.push({ left: cx - 14, right: cx + 14, top: cy - 14, bottom: cy + 14 })
    }
    const next: PlacedLabel[] = []
    const countryCenter = outline && fitted ? fitted.path.centroid(outline as GeoPermissibleObjects) : null
    if (fitted) {
      for (const neighbor of zambiaNeighbors) {
        const name = AFRICA_ISO[neighbor.id]?.nameRu
        if (!name) continue
        const raw = fitted.projection([neighbor.lon, neighbor.lat])
        if (!raw) continue
        const xy = [view.x + raw[0] * view.k, view.y + raw[1] * view.k]
        const center =
          countryCenter && Number.isFinite(countryCenter[0])
            ? [view.x + countryCenter[0] * view.k, view.y + countryCenter[1] * view.k]
            : null
        const first = center ? outwardLabel(xy[0], xy[1], center[0], center[1]) : []
        const spot = placeText(xy[0], xy[1], [name], taken, size, 9.4, first)
        if (!spot) continue
        next.push({ key: `country-${neighbor.id}`, x: xy[0], y: xy[1], kind: 'country', ...spot })
      }
    }
    const rankedCities = cityGroups.flat().slice().sort((left, right) => {
      const leftPop = Number(left.detail.match(/(\d+)/)?.[1] ?? 0)
      const rightPop = Number(right.detail.match(/(\d+)/)?.[1] ?? 0)
      return rightPop - leftPop
    })
    for (const point of rankedCities) {
      const spot = placeText(point.x, point.y, [point.short], taken, size, 8)
      if (!spot) continue
      next.push({ key: point.id, x: point.x, y: point.y, kind: 'city', ...spot })
    }
    return next
  }, [cityGroups, fitted, otherGroups, outline, size, view])

  const openGroup =
    otherGroups.find((group) => group.length > 1 && clusterKey(group) === openCluster) ?? null
  const panel =
    openGroup && openGroup.length
      ? clusterPanel(
          openGroup.reduce((sum, item) => sum + item.x, 0) / openGroup.length,
          openGroup.reduce((sum, item) => sum + item.y, 0) / openGroup.length,
          size,
        )
      : null

  const focusPointOnMap = (id: string) => {
    const point = MAP_POINTS.find((item) => item.id === id)
    if (!point || !fitted) return
    const xy = fitted.projection([point.lon, point.lat])
    if (!xy) return
    const box = sizeRef.current
    const targetK = Math.min(MAX_ZOOM, Math.max(2.25, viewRef.current.k))
    setView(
      clampView(
        {
          k: targetK,
          x: box.w / 2 - xy[0] * targetK,
          y: box.h / 2 - xy[1] * targetK,
        },
        box,
      ),
    )
    setFocusTick((value) => value + 1)
  }

  const selectPoint = (id: string, options?: { focus?: boolean }) => {
    if (ignoreClick.current) {
      ignoreClick.current = false
      return
    }
    const point = MAP_POINTS.find((item) => item.id === id)
    if (point && !layersOn[point.layer]) {
      setLayersOn((current) => ({ ...current, [point.layer]: true }))
    }
    setSelectedId(id)
    const group = otherGroups.find((item) => item.some((entry) => entry.id === id) && item.length > 1)
    setOpenCluster(group ? clusterKey(group) : null)
    if (options?.focus) focusPointOnMap(id)
  }

  const pointFromEvent = (event: { clientX: number; clientY: number }) => {
    const svg = svgRef.current
    const box = sizeRef.current
    if (!svg) return { x: 0, y: 0 }
    const rect = svg.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / rect.width) * box.w,
      y: ((event.clientY - rect.top) / rect.height) * box.h,
    }
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    try {
      svgRef.current?.setPointerCapture(event.pointerId)
    } catch {
      // A pointer that is already released does not capture.
    }
    const point = pointFromEvent(event)
    pointers.current.set(event.pointerId, point)
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        view: viewRef.current,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
      }
      drag.current = null
      return
    }
    drag.current = {
      id: event.pointerId,
      x: point.x,
      y: point.y,
      vx: viewRef.current.x,
      vy: viewRef.current.y,
    }
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    const point = pointFromEvent(event)
    pointers.current.set(event.pointerId, point)
    const box = sizeRef.current
    if (pointers.current.size >= 2 && pinch.current && pinch.current.dist > 1) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      const ratio = dist / pinch.current.dist
      if (!Number.isFinite(ratio) || ratio < 0.25 || ratio > 4) return
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2
      const zoomed = zoomAt(pinch.current.view, pinch.current.mx, pinch.current.my, pinch.current.view.k * (dist / pinch.current.dist), box)
      setView(clampView({ k: zoomed.k, x: zoomed.x + midX - pinch.current.mx, y: zoomed.y + midY - pinch.current.my }, box))
      ignoreClick.current = true
      return
    }
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const dx = point.x - active.x
    const dy = point.y - active.y
    if (dx * dx + dy * dy > 16) ignoreClick.current = true
    setView(clampView({ k: viewRef.current.k, x: active.vx + dx, y: active.vy + dy }, box))
  }

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId)
    pinch.current = null
    drag.current = null
    if (pointers.current.size === 1) {
      const [id, point] = [...pointers.current.entries()][0]
      drag.current = { id, x: point.x, y: point.y, vx: viewRef.current.x, vy: viewRef.current.y }
    }
  }

  return (
    <section className="zambia-page" aria-labelledby="zambia-map-title">
      <div className="zambia-page__bar">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          К карте Африки
        </button>
        <h2 id="zambia-map-title">Замбия</h2>
        <a href="/business?country=ZMB" className="btn">Бизнес-возможности ↗</a>
        <ZambiaCountryMenu
          tab={tab}
          watchBadge={watchBadge}
          alertsOpen={alertsOpen}
          compareOpen={compareOpen}
          onOpenTab={onOpenTab}
          onPrint={onPrint}
          onToggleAlerts={onToggleAlerts}
          onToggleCompare={onToggleCompare}
        />
      </div>
      <p className="zambia-page__lead">
        Карта страны: соседи, дороги и месторождения у границы. Подложка - Esri World Imagery.
        Слои и перечень слева. Справки, карточка и заявка - в меню.
      </p>
      <div className="zambia-page__layout">
        <div className="zambia-page__side">
          <fieldset className="zambia-layers">
            <legend>Слои</legend>
            {ZAMBIA_LAYERS.map((layer) => {
              const missing = !zambiaLayerHasData(layer.id)
              return (
                <label key={layer.id} className="zambia-layers__row">
                  <input
                    type="checkbox"
                    checked={layersOn[layer.id]}
                    onChange={() =>
                      setLayersOn((current) => ({
                        ...current,
                        [layer.id]: !current[layer.id],
                      }))
                    }
                  />
                  <span
                    className={`zambia-layers__swatch zambia-layers__swatch--${layer.id}`}
                    aria-hidden="true"
                  />
                  <span>{layer.label}</span>
                  {missing ? <span className="zambia-layers__gap">нет данных</span> : null}
                </label>
              )
            })}
          </fieldset>
          <div className="zambia-legend">
            <h3>Условные обозначения</h3>
            <ul>
              {coverOn
                ? zambiaCover.classes.map((item) => (
                    <li key={item.code}>
                      <span className="zambia-legend__swatch" style={{ background: item.color }} />
                      {item.label}
                    </li>
                  ))
                : null}
              {coverOn ? (
                <li>
                  <span className="zambia-legend__swatch" style={{ background: WATER_COLOR }} />
                  Озера
                </li>
              ) : null}
              {coverOn ? (
                <li>
                  <span className="zambia-legend__line" style={{ background: WATER_COLOR }} />
                  Реки
                </li>
              ) : null}
              <li>
                <span className="zambia-legend__line zambia-legend__line--road" />
                Дороги
              </li>
              <li>
                <span className="zambia-legend__line zambia-legend__line--rail" />
                Железные дороги
              </li>
              <li>
                <span className="zambia-legend__dot zambia-legend__dot--city" />
                Город
              </li>
              <li>
                <span className="zambia-legend__dot zambia-legend__dot--plant" />
                Электростанция
              </li>
              <li>
                <span className="zambia-legend__dot zambia-legend__dot--reserve" />
                Месторождение
              </li>
            </ul>
            {satelliteOn ? (
              <p>
                <span className="zambia-page__source-label">Спутник.</span>{' '}
                {zambiaSatellite.attribution}
              </p>
            ) : null}
            {coverOn ? (
              <p>Цвета покрова - в буфере, включая соседей. Вода - внутри контура Замбии.</p>
            ) : null}
            {coverOn ? (
              <p>
                <span className="zambia-page__source-label">Озера.</span> {LAKE_NAMES.join(', ')}
              </p>
            ) : null}
            {coverOn ? (
              <p>
                <span className="zambia-page__source-label">Реки.</span> {RIVER_NAMES.join(', ')}
              </p>
            ) : null}
          </div>
          <ObjectList
            title="Города"
            points={MAP_POINTS.filter((item) => item.kind === 'city')}
            selectedId={selectedId}
            defaultOpen
            onSelect={(id) => selectPoint(id, { focus: true })}
          />
          <ObjectList
            title="Электростанции"
            points={MAP_POINTS.filter((item) => item.kind === 'plant')}
            selectedId={selectedId}
            defaultOpen
            onSelect={(id) => selectPoint(id, { focus: true })}
          />
          <ObjectList
            title="Месторождения"
            points={MAP_POINTS.filter((item) => item.kind === 'reserve')}
            selectedId={selectedId}
            onSelect={(id) => selectPoint(id, { focus: true })}
          />
        </div>
        <div className="zambia-page__map">
        <div className="map-wrap zambia-map" ref={wrapRef}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${size.w} ${size.h}`}
            className="map-svg"
            role="group"
            aria-label="Увеличенная карта Замбии"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={() => {
              if (ignoreClick.current) {
                ignoreClick.current = false
                return
              }
              setOpenCluster(null)
            }}
          >
            <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            <defs>
              {outlineD ? (
                <clipPath id="zambia-outline-clip">
                  <path d={outlineD} />
                </clipPath>
              ) : null}
              {frameD ? (
                <clipPath id="zambia-frame-clip">
                  <path d={frameD} />
                </clipPath>
              ) : null}
            </defs>
            {satelliteBox ? (
              <image
                href={zambiaSatellite.href}
                x={satelliteBox.x}
                y={satelliteBox.y}
                width={satelliteBox.width}
                height={satelliteBox.height}
                preserveAspectRatio="none"
                clipPath={frameD ? 'url(#zambia-frame-clip)' : undefined}
                data-layer="satellite"
              />
            ) : null}
            {coverBox ? (
              <image
                href={zambiaCover.href}
                x={coverBox.x}
                y={coverBox.y}
                width={coverBox.width}
                height={coverBox.height}
                preserveAspectRatio="none"
                className="zambia-map__cover"
                clipPath={frameD ? 'url(#zambia-frame-clip)' : undefined}
                data-layer="cover"
                opacity={satelliteOn ? 0.55 : 1}
              />
            ) : null}
            {reliefBox && outlineD ? (
              <image
                href={zambiaRelief.href}
                x={reliefBox.x}
                y={reliefBox.y}
                width={reliefBox.width}
                height={reliefBox.height}
                preserveAspectRatio="none"
                clipPath="url(#zambia-outline-clip)"
                data-layer="relief"
                style={{ mixBlendMode: 'multiply', opacity: 0.55 }}
              />
            ) : null}
            {coverOn && fitted && outlineD
              ? zambiaLakes.map((lake, index) => {
                  const d = fitted.path(lake as unknown as GeoPermissibleObjects)
                  if (!d) return null
                  return (
                    <path
                      key={`lake-${index}`}
                      d={d}
                      className="zambia-map__lake"
                      fill={WATER_COLOR}
                      clipPath="url(#zambia-outline-clip)"
                      data-layer="lakes"
                    >
                      {lake.properties.label ? <title>{lake.properties.label}</title> : null}
                    </path>
                  )
                })
              : null}
            {coverOn && fitted && outlineD
              ? zambiaRivers.map((river, index) => {
                  const d = fitted.path(river as unknown as GeoPermissibleObjects)
                  if (!d) return null
                  return (
                    <path
                      key={`river-${index}`}
                      d={d}
                      className="zambia-map__river"
                      stroke={WATER_COLOR}
                      clipPath="url(#zambia-outline-clip)"
                      data-layer="rivers"
                    >
                      {river.properties.label ? <title>{river.properties.label}</title> : null}
                    </path>
                  )
                })
              : null}
            {fitted && layersOn.corridors && zambiaCorridors.length > 0 ? (
              <g data-layer="corridors">
                {zambiaCorridors.map((item, index) => {
                  const d = fitted.path(item as unknown as GeoPermissibleObjects)
                  if (!d) return null
                  const rail = item.properties.title.startsWith('Railroad')
                  return (
                    <path
                      key={`corridor-${index}`}
                      className={rail ? 'zambia-map__corridor zambia-map__corridor--rail' : 'zambia-map__corridor'}
                      d={d}
                    >
                      <title>{item.properties.title}</title>
                    </path>
                  )
                })}
              </g>
            ) : null}
            {fitted
              ? neighborFeatures.map((item) => {
                  const d = fitted.path(item as GeoPermissibleObjects)
                  const id = String(item.id ?? '')
                  if (!d || !id) return null
                  return <path key={`neighbor-${id}`} className="zambia-map__neighbor" d={d} />
                })
              : null}
            {outlineD ? (
              <path
                className={
                  satelliteOn || coverOn || reliefOn
                    ? 'zambia-map__shape zambia-map__shape--over-relief'
                    : 'zambia-map__shape'
                }
                data-iso="ZMB"
                d={outlineD}
              />
            ) : null}
            </g>
            {cityGroups.flat().map((point) => (
              <PointButton key={`hit-${point.id}`} point={point} r={5.5} onSelect={() => selectPoint(point.id)} />
            ))}
            {otherGroups
              .filter((group) => group.length === 1)
              .map((group) => (
                <PointButton
                  key={group[0].id}
                  point={group[0]}
                  r={4.4}
                  onSelect={() => selectPoint(group[0].id)}
                />
              ))}
            {otherGroups
              .filter((group) => group.length > 1)
              .map((group) => {
                const key = clusterKey(group)
                const cx = group.reduce((sum, item) => sum + item.x, 0) / group.length
                const cy = group.reduce((sum, item) => sum + item.y, 0) / group.length
                return (
                  <g key={key} data-cluster={group.length}>
                    <circle
                      className="zambia-map__cluster"
                      cx={cx}
                      cy={cy}
                      r={12}
                      onClick={(event) => {
                        event.stopPropagation()
                        if (ignoreClick.current) {
                          ignoreClick.current = false
                          return
                        }
                        setOpenCluster((current) => (current === key ? null : key))
                      }}
                    >
                      <title>{`Группа, ${group.length}`}</title>
                    </circle>
                    <text className="zambia-map__num" x={cx} y={cy} dy="0.35em" textAnchor="middle">
                      {group.length}
                    </text>
                  </g>
                )
              })}
            {labels.map((item) => (
              <text
                key={item.key}
                className={
                  item.kind === 'country'
                    ? 'country-label zambia-map__label zambia-map__label--country'
                    : 'country-label zambia-map__label'
                }
                x={item.x}
                y={item.y}
                dx={item.dx}
                dy={item.dy}
                textAnchor={item.anchor}
              >
                {item.text}
              </text>
            ))}
            {placed
              .filter((point) => point.id === selectedId)
              .map((point) => (
                <g key={`selected-${point.id}-${focusTick}`} className="zambia-map__focus">
                  <circle className="zambia-map__selected zambia-map__selected--ring" cx={point.x} cy={point.y} r={18} />
                  <circle className="zambia-map__selected" cx={point.x} cy={point.y} r={11} />
                </g>
              ))}
          </svg>
          <div className="zambia-zoom">
            <button
              type="button"
              aria-label="Приблизить"
              disabled={view.k >= MAX_ZOOM - 0.001}
              onClick={() => setView((current) => zoomAt(current, size.w / 2, size.h / 2, current.k * 1.25, size))}
            >
              +
            </button>
            <button
              type="button"
              aria-label="Отдалить"
              disabled={view.k <= MIN_ZOOM + 0.001}
              onClick={() => setView((current) => zoomAt(current, size.w / 2, size.h / 2, current.k / 1.25, size))}
            >
              -
            </button>
          </div>
          {openGroup && panel ? (
            <div className="zambia-cluster" style={{ left: panel.x, top: panel.y }}>
              <button type="button" className="zambia-cluster__close" onClick={() => setOpenCluster(null)}>
                Закрыть
              </button>
              <ul>
                {openGroup
                  .slice()
                  .sort((a, b) => a.number - b.number)
                  .map((point) => (
                    <li key={point.id}>
                      <button
                        type="button"
                        className={point.id === selectedId ? 'is-selected' : undefined}
                        onClick={() => selectPoint(point.id, { focus: true })}
                      >
                        {point.number}. {point.line}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
          {failed ? <p className="zambia-map__missing">нет данных</p> : null}
        </div>
        </div>
      </div>
      <ul className="zambia-page__sources">
        {ZAMBIA_SOURCES.map((source) => (
          <li key={source.id}>
            <span className="zambia-page__source-label">{source.label}.</span> {source.text}
            {source.id === 'relief' && zambiaRelief.stretched
              ? ' Яркость растянута по процентилям 2 и 98 этого кадра, цвета не добавлялись.'
              : null}{' '}
            <a href={source.href} target="_blank" rel="noreferrer">
              {source.link}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ObjectList({
  title,
  points,
  selectedId,
  onSelect,
  defaultOpen = false,
}: {
  title: string
  points: MapPoint[]
  selectedId: string | null
  onSelect: (id: string) => void
  defaultOpen?: boolean
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const hasSelected = points.some((point) => point.id === selectedId)

  useEffect(() => {
    if (detailsRef.current && defaultOpen) detailsRef.current.open = true
  }, [defaultOpen])

  useEffect(() => {
    if (!hasSelected || !detailsRef.current) return
    detailsRef.current.open = true
  }, [hasSelected, selectedId])

  return (
    <details className="zambia-objects" ref={detailsRef}>
      <summary>
        <span className="zambia-objects__title">{title}</span>
        <span className="zambia-objects__count">{points.length}</span>
      </summary>
      <ul>
        {points.map((point) => (
          <li key={point.id}>
            <button
              type="button"
              id={`zambia-item-${point.id}`}
              className={point.id === selectedId ? 'is-selected' : undefined}
              onClick={() => onSelect(point.id)}
            >
              {point.number}. {point.line}
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

function PointButton({
  point,
  r,
  numbered,
  onSelect,
}: {
  point: PlacedPoint
  r: number
  numbered?: boolean
  onSelect: () => void
}) {
  return (
    <g data-point-hit={point.id}>
      <circle
        className={`zambia-map__hit zambia-map__mark--${point.kind}`}
        cx={point.x}
        cy={point.y}
        r={r}
        onClick={(event) => {
          event.stopPropagation()
          onSelect()
        }}
      >
        <title>{point.line}</title>
      </circle>
      {numbered ? (
        <text className="zambia-map__num" x={point.x} y={point.y} dy="0.35em" textAnchor="middle">
          {point.number}
        </text>
      ) : null}
    </g>
  )
}

function rasterBox(
  projection: (coord: [number, number]) => [number, number] | null,
  west: number,
  south: number,
  east: number,
  north: number,
) {
  const nw = projection([west, north])
  const se = projection([east, south])
  if (!nw || !se) return null
  return {
    x: Math.min(nw[0], se[0]),
    y: Math.min(nw[1], se[1]),
    width: Math.abs(se[0] - nw[0]),
    height: Math.abs(se[1] - nw[1]),
  }
}

function clusterPanel(x: number, y: number, size: { w: number; h: number }) {
  const width = Math.min(320, size.w - 16)
  const left = Math.min(Math.max(8, x + 16), Math.max(8, size.w - width - 8))
  const top = y > size.h * 0.55 ? Math.max(8, y - 150) : Math.min(y, size.h - 120)
  return { x: left, y: Math.max(8, top) }
}
