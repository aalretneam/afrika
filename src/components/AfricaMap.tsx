import { useEffect, useMemo, useRef, useState } from 'react'
import { geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { AFRICA_ISO, AFRICA_NUMERIC_IDS } from '../data/africaIso'
import { byIsoNumeric, resolveCountry } from '../data'
import {
  dataRichness,
  fillFromRichness,
  richnessNorm,
} from '../data/richness'
import {
  fillFromIndicator,
  noObservationFill,
  type MapCell,
} from '../lib/indicatorMap'
import type { CountryProfile } from '../types'
import { useLocale } from '../i18n/LocaleContext'
import { countryDisplayName } from '../lib/metrics'
import { MapTooltip } from './MapTooltip'

export type MapLayer = 'richness' | 'indicator'

interface Props {
  selectedIso: string | null
  /** ISO numeric ids highlighted in compare mode */
  compareIsos?: string[]
  onSelect: (country: CountryProfile) => void
  theme?: 'light' | 'dark'
  layer?: MapLayer
  /** Наблюдения выбранного показателя, года и единицы. Ключ — ISO3. */
  cells?: ReadonlyMap<string, MapCell>
  scale?: { min: number; max: number } | null
  indicatorLabel?: string
  indicatorYear?: number
  indicatorUnit?: string
}

type Topo = Topology<{ countries: GeometryCollection }>

export function AfricaMap({
  selectedIso,
  compareIsos = [],
  onSelect,
  theme = 'light',
  layer = 'richness',
  cells,
  scale = null,
  indicatorLabel = '',
  indicatorYear,
  indicatorUnit = '',
}: Props) {
  const compareSet = useMemo(() => new Set(compareIsos), [compareIsos])
  const { locale, t } = useLocale()
  const svgRef = useRef<SVGSVGElement>(null)
  const [topo, setTopo] = useState<FeatureCollection<Geometry> | null>(null)
  const [hover, setHover] = useState<{
    country: CountryProfile
    iso3: string
    x: number
    y: number
  } | null>(null)
  const [size, setSize] = useState({ w: 960, h: 780 })

  useEffect(() => {
    let cancelled = false
    fetch('/countries-110m.json')
      .then((r) => r.json())
      .then((raw: Topo) => {
        if (cancelled) return
        const fc = feature(
          raw,
          raw.objects.countries,
        ) as unknown as FeatureCollection<Geometry>
        setTopo({
          type: 'FeatureCollection',
          features: fc.features.filter((f) =>
            AFRICA_NUMERIC_IDS.has(String(f.id ?? '')),
          ),
        })
      })
      .catch((err) => console.error('TopoJSON load failed', err))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const el = svgRef.current?.parentElement
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const { width } = entries[0].contentRect
      const w = Math.max(320, width)
      const h = Math.min(820, Math.max(420, w * 0.85))
      setSize({ w, h })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pathGen = useMemo(() => {
    if (!topo) return null
    const projection = geoMercator().fitExtent([[12, 16], [size.w - 12, size.h - 16]], topo)
    return geoPath(projection)
  }, [topo, size])

  const features: Feature<Geometry>[] = topo?.features ?? []

  // At narrow widths, show the ISO code when two full labels would overlap.
  // Country paths keep their full accessible names at every zoom level.
  const occupied: {x:number;y:number;w:number;h:number}[]=[]
  const placeLabel=(label:string,iso:string,x:number,y:number,font:number)=>{
    for (const text of [label,iso]) {
      if(!text)continue
      const w=text.length*font*.32+2
      const h=font*.55+1
      if(x<w||x+w>size.w||occupied.some(p=>Math.abs(p.x-x)<w+p.w&&Math.abs(p.y-y)<h+p.h))continue
      occupied.push({x,y,w,h})
      return text
    }
    return null
  }

  return (
    <div className="map-wrap">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${size.w} ${size.h}`}
        className="map-svg"
        role="group"
        aria-label={
          layer === 'indicator'
            ? `${t('mapAria')}: ${indicatorLabel}, ${indicatorYear ?? ''}, ${indicatorUnit}`
            : t('mapAria')
        }
      >
        <defs>
          <radialGradient id="mapGlow" cx="50%" cy="40%" r="65%">
            <stop
              offset="0%"
              stopColor={theme === 'light' ? '#d7ebe2' : '#1a3a32'}
              stopOpacity="0.9"
            />
            <stop
              offset="100%"
              stopColor={theme === 'light' ? '#f3efe6' : '#0a1210'}
              stopOpacity="0"
            />
          </radialGradient>
        </defs>
        <rect width={size.w} height={size.h} fill="url(#mapGlow)" />
        {pathGen &&
          features.map((f) => {
            const id = String(f.id ?? '')
            const meta = AFRICA_ISO[id]
            const profile = byIsoNumeric.get(id)
            const iso3 = meta?.iso3 ?? profile?.iso3 ?? ''
            const cell = layer === 'indicator' && iso3 ? cells?.get(iso3) : undefined
            const score = dataRichness(profile)
            let fill = fillFromRichness(richnessNorm(score), theme)
            if (layer === 'indicator') {
              if (!cell || !scale) {
                fill = noObservationFill(theme)
              } else if (scale.max === scale.min) {
                fill = fillFromIndicator(0.72, theme)
              } else {
                const tNorm = (cell.value - scale.min) / (scale.max - scale.min)
                fill = fillFromIndicator(tNorm, theme)
              }
            }
            const isSelected = selectedIso === id
            const inCompare = compareSet.has(id)
            const d = pathGen(f as GeoPermissibleObjects) ?? ''
            const label = profile
              ? countryDisplayName(profile, locale)
              : (meta?.nameRu ?? id)
            return (
              <path
                key={id}
                d={d}
                role="button"
                aria-label={label}
                tabIndex={0}
                onKeyDown={(e)=>{
                  if(e.key==='Enter'||e.key===' '){
                    e.preventDefault()
                    const c=resolveCountry(id)
                    if(c)onSelect(c)
                  }
                }}
                data-iso={iso3}
                data-layer={layer}
                data-observation={layer === 'indicator' && cell ? String(cell.value) : undefined}
                className={[
                  'country',
                  isSelected ? 'country--selected' : '',
                  inCompare ? 'country--compare' : '',
                  layer === 'indicator' && !cell ? 'country--empty' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{ fill }}
                onMouseEnter={(e) => {
                  const c = resolveCountry(id)
                  if (!c) return
                  setHover({ country: c, iso3, x: e.clientX, y: e.clientY })
                }}
                onMouseMove={(e) => {
                  setHover((h) =>
                    h ? { ...h, x: e.clientX, y: e.clientY } : h,
                  )
                }}
                onMouseLeave={() => setHover(null)}
                onClick={() => {
                  const c = resolveCountry(id)
                  if (c) onSelect(c)
                }}
              >
                <title>{label}</title>
              </path>
            )
          })}
        {pathGen &&
          features.map((f) => {
            const id = String(f.id ?? '')
            const meta = AFRICA_ISO[id]
            const profile = byIsoNumeric.get(id)
            const label = profile
              ? countryDisplayName(profile, locale)
              : meta?.nameRu
            if (!label) return null
            const area = pathGen.area(f as GeoPermissibleObjects)
            if (area < 90) return null
            const [x, y] = pathGen.centroid(f as GeoPermissibleObjects)
            if (!Number.isFinite(x) || !Number.isFinite(y)) return null
            const fontSize = Math.min(13, Math.max(9, Math.sqrt(area) * 0.28))
            const display=placeLabel(label,meta?.iso3??'',x,y,fontSize)
            if(!display)return null
            return (
              <text
                key={`label-${id}`}
                className="country-label"
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fontSize}
              >
                {display}
              </text>
            )
          })}
      </svg>
      {hover && (
        <MapTooltip
          country={hover.country}
          x={hover.x}
          y={hover.y}
          visible
          layer={layer}
          cell={layer === 'indicator' ? cells?.get(hover.iso3) : undefined}
          indicatorYear={indicatorYear}
          indicatorUnit={indicatorUnit}
        />
      )}
    </div>
  )
}
