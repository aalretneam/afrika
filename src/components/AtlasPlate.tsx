import { useEffect, useMemo, useState } from 'react'
import { geoMercator, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { FeatureCollection, Geometry } from 'geojson'
import { AFRICA_ISO } from '../data/africaIso'

let cached: Promise<FeatureCollection<Geometry>> | undefined
function geometry() {
  return (cached ??= fetch('/countries-110m.json')
    .then((r) => r.json())
    .then((raw: Topology<{ countries: GeometryCollection }>) => {
      const fc = feature(raw, raw.objects.countries) as FeatureCollection<Geometry>
      return {
        type: 'FeatureCollection' as const,
        features: fc.features.filter((f) => AFRICA_ISO[String(f.id)]),
      }
    }))
}

/** Decorative cartography from the same boundary file as the interactive map. */
export function AtlasPlate({ iso }: { iso?: string }) {
  const [fc, set] = useState<FeatureCollection<Geometry>>()
  useEffect(() => {
    let mounted = true
    void geometry()
      .then((g) => {
        if (mounted) set(g)
      })
      .catch(() => {
        cached = undefined
      })
    return () => {
      mounted = false
    }
  }, [])
  const art = useMemo(() => {
    if (!fc) return
    const target = fc.features.find((f) => AFRICA_ISO[String(f.id)]?.iso3 === iso)
    const projection = geoMercator().fitExtent(
      iso
        ? [
            [290, 17],
            [518, 165],
          ]
        : [
            [30, 20],
            [354, 349],
          ],
      target ?? fc,
    )
    const path = geoPath(projection)
    return { all: path(fc) ?? '', contour: target ? (path(target) ?? '') : '' }
  }, [fc, iso])
  const id = iso ? 'cover' : 'profile'
  const center = iso ? 'translate(405,91)' : 'translate(186,184)'
  return (
    <svg className="atlas-plate" viewBox={iso ? '0 0 740 182' : '0 0 375 370'} aria-hidden="true">
      <defs>
        <pattern id={id + '-dots'} width="4.3" height="4.3" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".8" fill="#aecbc3" opacity=".58" />
        </pattern>
        <pattern id={id + '-grid'} width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M48 0H0V48" fill="none" stroke="#90b6b0" strokeOpacity=".33" />
          <path d="M0 4V0H4" stroke="#a2c6bd" strokeOpacity=".6" fill="none" />
        </pattern>
      </defs>
      <path
        d={art?.all}
        stroke="#8ab4a9"
        strokeOpacity=".38"
        strokeWidth=".7"
        fill={'url(#' + id + '-dots)'}
        fillOpacity={iso ? '.42' : '.94'}
      />
      <rect width="100%" height="100%" fill={'url(#' + id + '-grid)'} />
      <g transform={center} fill="none" stroke="#dabc84" strokeOpacity=".44" strokeWidth=".8">
        <circle r="126" />
        <circle r="132" strokeDasharray="1 5" />
        <circle r="170" strokeOpacity=".25" />
        <path d="M-280 90L275 -95 M-275 -95L275 95 M-295 0h590 M0 -210V210" strokeDasharray="2 5" />
      </g>
      {art?.contour && (
        <>
          <path d={art.contour} fill="#236463" stroke="#e1c38a" strokeWidth="1.5" />
          <path d={art.contour} fill="url(#cover-dots)" />
        </>
      )}
    </svg>
  )
}
