import { useEffect, useMemo, useRef, useState } from 'react'
import { geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import type { Topology, GeometryCollection } from 'topojson-specification'
import {
  ZAMBIA_LAYERS,
  ZAMBIA_NUMERIC_ID,
  type ZambiaLayerId,
} from '../lib/zambiaMap'

interface Props {
  onBack: () => void
}

type Topo = Topology<{ countries: GeometryCollection }>

const EMPTY_LAYERS: Record<ZambiaLayerId, boolean> = {
  relief: false,
  corridors: false,
  reserves: false,
  cities: false,
  infrastructure: false,
}

export function ZambiaMapPage({ onBack }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [outline, setOutline] = useState<Feature<Geometry> | null>(null)
  const [failed, setFailed] = useState(false)
  const [size, setSize] = useState({ w: 960, h: 680 })
  const [layersOn, setLayersOn] = useState(EMPTY_LAYERS)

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

  const pathGen = useMemo(() => {
    if (!outline) return null
    const collection: FeatureCollection<Geometry> = {
      type: 'FeatureCollection',
      features: [outline],
    }
    const pad = 28
    const projection = geoMercator().fitExtent(
      [
        [pad, pad],
        [size.w - pad, size.h - pad],
      ],
      collection,
    )
    return geoPath(projection)
  }, [outline, size])

  const outlineD = outline && pathGen ? (pathGen(outline as GeoPermissibleObjects) ?? '') : ''

  return (
    <section className="zambia-page" aria-labelledby="zambia-map-title">
      <div className="zambia-page__bar">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          К карте
        </button>
        <h2 id="zambia-map-title">Замбия</h2>
      </div>
      <p className="zambia-page__lead">
        Увеличенный контур. Слой рисуется только если для него есть опубликованная геометрия.
      </p>
      <div className="zambia-page__layout">
        <fieldset className="zambia-layers">
          <legend>Слои</legend>
          {ZAMBIA_LAYERS.map((layer) => {
            const missing = layer.features == null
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
            role="img"
            aria-label="Увеличенная карта Замбии"
          >
            {outlineD ? (
              <path className="zambia-map__shape" data-iso="ZMB" d={outlineD} />
            ) : null}
            {pathGen
              ? ZAMBIA_LAYERS.flatMap((layer) => {
                  if (!layersOn[layer.id] || !layer.features) return []
                  return layer.features.map((item, index) => {
                    const d = pathGen(item as GeoPermissibleObjects)
                    if (!d) return null
                    return (
                      <path
                        key={`${layer.id}-${index}`}
                        className={`zambia-map__layer zambia-map__layer--${layer.id}`}
                        d={d}
                      />
                    )
                  })
                })
              : null}
          </svg>
          {failed ? <p className="zambia-map__missing">нет данных</p> : null}
        </div>
      </div>
      <p className="zambia-page__source">
        Контур: /countries-110m.json, id {ZAMBIA_NUMERIC_ID} (world-atlas). Координат этих слоёв в
        репозитории нет.
      </p>
    </section>
  )
}
