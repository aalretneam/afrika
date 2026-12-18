import type { MapPoint } from './drcMap'
import {
  clusterPoints,
  placeText,
  clampView,
  zoomAt,
  MIN_ZOOM,
  MAX_ZOOM,
  type MapView,
  type Size,
  type PlacedPoint,
  type LabelBox,
} from './zambiaViewport'

export {
  clusterPoints,
  placeText,
  clampView,
  zoomAt,
  MIN_ZOOM,
  MAX_ZOOM,
  type MapView,
  type Size,
  type PlacedPoint,
  type LabelBox,
}

const lonRatio = Math.cos((4 * Math.PI) / 180)
export const initialView: MapView = { k: 1, x: 0, y: 0 }

export function frame({ w, h }: Size) {
  const dy = Math.min((w - (w < 480 ? 36 : 78)) / (19.2 * lonRatio), (h - (w < 480 ? 78 : 60)) / 19.0)
  const dx = dy * lonRatio
  return { dx, dy, x: w / 2 - dx * 21.7, y: h / 2 - dy * 4.0 }
}

export function scaleBar(size: Size, view: MapView) {
  const map = frame(size)
  const latitude = ((size.h / 2 - view.y) / view.k - map.y) / map.dy
  const kmPerPixel = (111.195 * Math.cos((latitude * Math.PI) / 180)) / (view.k * map.dx)
  const km =
    [1, 2, 5, 10, 20, 50, 100, 200, 500].filter((d) => d / kmPerPixel <= (size.w < 460 ? 65 : 104)).at(-1) ??
    1
  return { km, pixels: km / kmPerPixel }
}

export function centerOn(point: MapPoint, size: Size, k: number): MapView {
  const map = frame(size)
  return clampView(
    { k, x: size.w / 2 - (map.x + map.dx * point.lon) * k, y: size.h / 2 - (map.y - map.dy * point.lat) * k },
    size,
  )
}
