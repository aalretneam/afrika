import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { clampView, zoomAt, centerOn, initialView, frame, type MapView } from '../lib/zambiaViewport'
import type { MapPoint } from '../lib/zambiaMap'

export function useZambiaViewport() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [view, setView] = useState<MapView>({ k: 1, x: 0, y: 0 })
  const [size, setSize] = useState({ w: 960, h: 680 })
  const viewRef = useRef(view)
  viewRef.current = view
  const sizeRef = useRef(size)
  sizeRef.current = size
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ id: number; x: number; y: number; vx: number; vy: number } | null>(null)
  const pinch = useRef<{ dist: number; view: MapView; mx: number; my: number } | null>(null)

  useEffect(() => {
    const el = wrapRef.current
    const svg = svgRef.current
    if (!el || !svg) return
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      if (w < 100 || h < 100) return
      const old = sizeRef.current
      const next = { w, h }
      const a = frame(old),
        b = frame(next)
      const current = viewRef.current
      // Retain the same geographic center across fullscreen, panel & orientation changes.
      const k = current.k
      const x = w / 2 - (b.x + (((old.w / 2 - current.x) / k - a.x) * b.dx) / a.dx) * k
      const y = h / 2 - (b.y + (((old.h / 2 - current.y) / k - a.y) * b.dy) / a.dy) * k
      setSize(next)
      setView(clampView({ k, x, y }, next))
    })
    observer.observe(el)
    function wheel(event: WheelEvent) {
      if (!svg || !event.deltaY) return
      if (!event.ctrlKey && !event.metaKey && !el?.closest('.zm-expanded')) return
      event.preventDefault()
      const box = svg.getBoundingClientRect()
      const factor = Math.exp(-Math.max(-100, Math.min(event.deltaY, 100)) * 0.004)
      setView((v) =>
        zoomAt(v, event.clientX - box.left, event.clientY - box.top, v.k * factor, sizeRef.current),
      )
    }
    svg.addEventListener('wheel', wheel, { passive: false })
    return () => {
      observer.disconnect()
      svg.removeEventListener('wheel', wheel)
    }
  }, [])
  const zoom = (factor: number) => setView((v) => zoomAt(v, size.w / 2, size.h / 2, v.k * factor, size))
  const reset = () => setView(initialView)
  const focus = (point: MapPoint) => setView((v) => centerOn(point, size, Math.max(3.2, v.k)))
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const { key } = event
    if (key === '+' || key === '=') zoom(1.4)
    else if (key === '-') zoom(1 / 1.4)
    else if (key === 'Home') reset()
    else if (key.startsWith('Arrow'))
      setView((v) =>
        clampView(
          {
            ...v,
            x: v.x + (key === 'ArrowLeft' ? 72 : key === 'ArrowRight' ? -72 : 0),
            y: v.y + (key === 'ArrowUp' ? 72 : key === 'ArrowDown' ? -72 : 0),
          },
          size,
        ),
      )
    else return
    event.preventDefault()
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
    if (event.button !== 0 || (event.target as Element).closest('[data-marker]')) return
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
      const zoomed = zoomAt(
        pinch.current.view,
        pinch.current.mx,
        pinch.current.my,
        pinch.current.view.k * (dist / pinch.current.dist),
        box,
      )
      setView(
        clampView(
          { k: zoomed.k, x: zoomed.x + midX - pinch.current.mx, y: zoomed.y + midY - pinch.current.my },
          box,
        ),
      )
      return
    }
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const dx = point.x - active.x
    const dy = point.y - active.y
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

  return {
    size,
    view,
    wrapRef,
    zoom,
    reset,
    focus,
    bindings: {
      ref: svgRef,
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onLostPointerCapture: onPointerUp,
      onDoubleClick: (event: React.MouseEvent<SVGSVGElement>) => {
        if ((event.target as Element).closest('[data-marker]')) return
        const point = pointFromEvent(event)
        setView((v) => zoomAt(v, point.x, point.y, v.k * 1.6, size))
      },
    },
  }
}
