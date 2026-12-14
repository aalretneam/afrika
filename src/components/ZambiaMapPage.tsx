import { useEffect, useMemo, useRef, useState } from 'react'
import { geoEquirectangular, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import type { Topology, GeometryCollection } from 'topojson-specification'
import {
  ZAMBIA_LAYERS,
  ZAMBIA_NUMERIC_ID,
  ZAMBIA_SOURCES,
  zambiaCities,
  zambiaCorridors,
  zambiaInfrastructure,
  zambiaLayerHasData,
  zambiaRelief,
  zambiaReserves,
  type ZambiaLayerId,
} from '../lib/zambiaMap'

interface Props {
  onBack: () => void
}

type Topo = Topology<{ countries: GeometryCollection }>

const INITIAL_LAYERS: Record<ZambiaLayerId, boolean> = {
  relief: zambiaLayerHasData('relief'),
  corridors: zambiaLayerHasData('corridors'),
  reserves: zambiaLayerHasData('reserves'),
  cities: zambiaLayerHasData('cities'),
  infrastructure: zambiaLayerHasData('infrastructure'),
}

export function ZambiaMapPage({ onBack }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [outline, setOutline] = useState<Feature<Geometry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [size, setSize] = useState({ w: 960, h: 680 })
  const [layersOn, setLayersOn] = useState(INITIAL_LAYERS)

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
          collection.features.find((item) => String(item.id ?? '') === ZAMBIA_NUMERIC_ID) ??
          null
        if (!match) {
          setFailed(true)
          setOutline(null)
          return
        }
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
      const h = w < 520 ? Math.max(460, w * 1.15) : Math.min(760, Math.max(520, w * 0.78))
      setSize({ w, h })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const fitted = useMemo(() => {
    if (!outline) return null
    const collection: FeatureCollection<Geometry> = {
      type: 'FeatureCollection',
      features: [outline],
    }
    const pad = 36
    const projection = geoEquirectangular().fitExtent(
      [
        [pad, pad],
        [size.w - pad, size.h - pad],
      ],
      collection,
    )
    return { projection, path: geoPath(projection) }
  }, [outline, size])

  const outlineD = outline && fitted ? (fitted.path(outline as GeoPermissibleObjects) ?? '') : ''
  const reliefOn = layersOn.relief && zambiaLayerHasData('relief')
  const reliefBox = useMemo(() => {
    if (!fitted || !reliefOn) return null
    const nw = fitted.projection([zambiaRelief.west, zambiaRelief.north])
    const se = fitted.projection([zambiaRelief.east, zambiaRelief.south])
    if (!nw || !se) return null
    const x = Math.min(nw[0], se[0])
    const y = Math.min(nw[1], se[1])
    return { x, y, width: Math.abs(se[0] - nw[0]), height: Math.abs(se[1] - nw[1]) }
  }, [fitted, reliefOn])

  const cityLabels = useMemo(() => {
    if (!fitted || !layersOn.cities) return []
    const placed: {
      x: number
      y: number
      dx: number
      dy: number
      anchor: 'start' | 'end'
      text: string
    }[] = []
    for (const item of zambiaCities) {
      const xy = fitted.projection([item.geometry.coordinates[0], item.geometry.coordinates[1]])
      if (!xy || !item.properties.label) continue
      const anchor = xy[0] > size.w * 0.78 ? 'end' : 'start'
      const dx = anchor === 'end' ? -8 : 8
      placed.push({
        x: xy[0],
        y: xy[1],
        dx,
        dy: -9,
        anchor,
        text: item.properties.label,
      })
    }
    const charWidth = 7.6
    const labelBox = (item: (typeof placed)[number]) => {
      const width = item.text.length * charWidth
      const left = item.anchor === 'end' ? item.x + item.dx - width : item.x + item.dx
      const top = item.y + item.dy - 12
      return { left, right: left + width, top, bottom: top + 16 }
    }
    const hit = (a: (typeof placed)[number], b: (typeof placed)[number]) => {
      const left = labelBox(a)
      const right = labelBox(b)
      return (
        left.left < right.right &&
        right.left < left.right &&
        left.top < right.bottom &&
        right.top < left.bottom
      )
    }
    for (let pass = 0; pass < 3; pass += 1) {
      for (let i = 0; i < placed.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          if (!hit(placed[i], placed[j])) continue
          const longer = placed[i].text.length >= placed[j].text.length ? placed[i] : placed[j]
          if (longer.anchor === 'start' && longer.x - longer.text.length * charWidth > 12) {
            longer.anchor = 'end'
            longer.dx = -8
            if (!hit(placed[i], placed[j])) continue
          }
          const lower = placed[i].y >= placed[j].y ? placed[i] : placed[j]
          const upper = lower === placed[i] ? placed[j] : placed[i]
          lower.dy += 16
          if (hit(placed[i], placed[j])) upper.dy -= 14
        }
      }
    }
    return placed
  }, [fitted, layersOn.cities, size.w])

  return (
    <section className="zambia-page" aria-labelledby="zambia-map-title">
      <div className="zambia-page__bar">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          К карте
        </button>
        <h2 id="zambia-map-title">Замбия</h2>
      </div>
      <p className="zambia-page__lead">
        Увеличенная карта. Слой без опубликованной геометрии подписан «нет данных» и не рисуется.
      </p>
      <div className="zambia-page__layout">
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
        <div className="map-wrap zambia-map" ref={wrapRef}>
          <svg
            viewBox={`0 0 ${size.w} ${size.h}`}
            className="map-svg"
            role="group"
            aria-label="Увеличенная карта Замбии"
          >
            {outlineD ? (
              <defs>
                <clipPath id="zambia-outline-clip">
                  <path d={outlineD} />
                </clipPath>
              </defs>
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
              />
            ) : null}
            {outlineD && !reliefOn ? (
              <path className="zambia-map__shape" data-iso="ZMB" d={outlineD} />
            ) : null}
            {fitted && layersOn.corridors && zambiaCorridors.length > 0 ? (
              <g data-layer="corridors" clipPath="url(#zambia-outline-clip)">
                {zambiaCorridors.map((item, index) => {
                  const d = fitted.path(item as unknown as GeoPermissibleObjects)
                  if (!d) return null
                  return (
                    <path key={`corridor-${index}`} className="zambia-map__corridor" d={d}>
                      <title>{item.properties.title}</title>
                    </path>
                  )
                })}
              </g>
            ) : null}
            {outlineD && reliefOn ? (
              <path
                className="zambia-map__shape zambia-map__shape--over-relief"
                data-iso="ZMB"
                d={outlineD}
              />
            ) : null}
            {fitted && layersOn.reserves
              ? zambiaReserves.map((item, index) => {
                  const xy = fitted.projection([
                    item.geometry.coordinates[0],
                    item.geometry.coordinates[1],
                  ])
                  if (!xy) return null
                  return (
                    <circle
                      key={`reserve-${index}`}
                      data-layer="reserves"
                      className="zambia-map__reserve"
                      cx={xy[0]}
                      cy={xy[1]}
                      r={3.3}
                    >
                      <title>{item.properties.title}</title>
                    </circle>
                  )
                })
              : null}
            {fitted && layersOn.infrastructure
              ? zambiaInfrastructure.map((item, index) => {
                  const xy = fitted.projection([
                    item.geometry.coordinates[0],
                    item.geometry.coordinates[1],
                  ])
                  if (!xy) return null
                  return (
                    <rect
                      key={`infra-${index}`}
                      data-layer="infrastructure"
                      className="zambia-map__infra"
                      x={xy[0] - 3.6}
                      y={xy[1] - 3.6}
                      width={7.2}
                      height={7.2}
                    >
                      <title>{item.properties.title}</title>
                    </rect>
                  )
                })
              : null}
            {fitted && layersOn.cities
              ? zambiaCities.map((item, index) => {
                  const xy = fitted.projection([
                    item.geometry.coordinates[0],
                    item.geometry.coordinates[1],
                  ])
                  if (!xy) return null
                  return (
                    <circle
                      key={`city-${index}`}
                      data-layer="cities"
                      className="zambia-map__city"
                      cx={xy[0]}
                      cy={xy[1]}
                      r={4.2}
                    >
                      <title>{item.properties.title}</title>
                    </circle>
                  )
                })
              : null}
            {cityLabels.map((item) => (
              <text
                key={item.text}
                className="country-label zambia-map__label"
                x={item.x}
                y={item.y}
                dx={item.dx}
                dy={item.dy}
                textAnchor={item.anchor}
              >
                {item.text}
              </text>
            ))}
          </svg>
          {failed ? <p className="zambia-map__missing">нет данных</p> : null}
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
