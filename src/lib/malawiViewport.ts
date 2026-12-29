import type { MapPoint } from './malawiMap'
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

const lonRatio = 0.9734
export const initialView: MapView = { k: 1, x: 0, y: 0 }

export function frame({ w, h }: Size) {
  const dy = Math.min((w - (w < 480 ? 36 : 78)) / (4.0366 * lonRatio), (h - (w < 480 ? 78 : 60)) / 8.5508)
  const dx = dy * lonRatio
  return { dx, dy, x: w / 2 - dx * 34.286, y: h / 2 - dy * 13.2566 }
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
