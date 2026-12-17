import type { MapPoint } from './zambiaMap'

export interface Size {
  w: number
  h: number
}
export interface PlacedPoint extends MapPoint {
  x: number
  y: number
}
type Anchor = 'start' | 'end' | 'middle'
export type LabelBox = { left: number; right: number; top: number; bottom: number }

export function clusterPoints(points: PlacedPoint[], radius: number): PlacedPoint[][] {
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

function labelBox(
  x: number,
  y: number,
  text: string,
  anchor: Anchor,
  dx: number,
  dy: number,
  charWidth: number,
): LabelBox {
  const width = text.length * charWidth
  const left = anchor === 'end' ? x + dx - width : anchor === 'middle' ? x + dx - width / 2 : x + dx
  const top = y + dy - charWidth
  return { left: left - 4, right: left + width + 4, top: top - 2, bottom: top + charWidth + 8 }
}

function boxesHit(left: LabelBox, right: LabelBox): boolean {
  return (
    left.left < right.right && right.left < left.right && left.top < right.bottom && right.top < left.bottom
  )
}

function boxInside(box: LabelBox, width: number, height: number): boolean {
  return box.left >= 8 && box.right <= width - 8 && box.top >= 8 && box.bottom <= height - 8
}

export function placeText(
  x: number,
  y: number,
  texts: string[],
  taken: LabelBox[],
  size: { w: number; h: number },
  charWidth: number,
  first: { anchor: Anchor; dx: number; dy: number }[] = [],
): { text: string; anchor: Anchor; dx: number; dy: number } | null {
  const options: { anchor: Anchor; dx: number; dy: number }[] = [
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

export const MIN_ZOOM = 1
export const MAX_ZOOM = 10

export interface MapView {
  k: number
  x: number
  y: number
}

export function clampView(next: MapView, size: { w: number; h: number }): MapView {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next.k))
  const minX = size.w * (1 - k)
  const minY = size.h * (1 - k)
  return {
    k,
    x: Math.min(0, Math.max(minX, next.x)),
    y: Math.min(0, Math.max(minY, next.y)),
  }
}

export function zoomAt(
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

// Equirectangular, true scale at 13° S. SVG path data uses -latitude.
const lonRatio = Math.cos((13 * Math.PI) / 180)
export const initialView: MapView = { k: 1, x: 0, y: 0 }
export function frame({ w, h }: Size) {
  const dy = Math.min((w - (w < 480 ? 36 : 78)) / (11.7 * lonRatio), (h - (w < 480 ? 78 : 60)) / 9.9)
  const dx = dy * lonRatio
  return { dx, dy, x: w / 2 - dx * 27.82, y: h / 2 - dy * 13.13 }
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
