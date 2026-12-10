import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { useLocale } from '../i18n/LocaleContext'
import { downloadChartSvgs, seriesDate, seriesSource } from '../lib/chartExport'
import type { MetricSeries, SeriesPoint, ShareBar } from '../types'

interface LineChartProps {
  series: MetricSeries
  width?: number
  height?: number
  className?: string
  /** Открывать lightbox по клику (выкл. внутри lightbox) */
  enlargeable?: boolean
  /** Год, который помечается на оси (переходный режим) */
  markYear?: number
  markLabel?: string
  /** Внутренний фрагмент разрыва единиц не экспортируется отдельно. */
  exportable?: boolean
  /** Текст ссылки на источник. Адрес остаётся в href. */
  cite?: string
}

interface BarChartProps {
  title: string
  bars: ShareBar[]
  asOf?: string
  sourceUrl?: string
  note?: string
  width?: number
  height?: number
  className?: string
  enlargeable?: boolean
  /**
   * share — доли, ось от 0 до ≥100, подпись «%».
   * magnitude — сравнение уровней (деньги и пр.), шкала по максимуму, подпись valueLabel.
   */
  scale?: 'share' | 'magnitude'
  /** Текст ссылки на источник. Адрес остаётся в href. */
  cite?: string
}

interface SparklineProps {
  points: SeriesPoint[]
  width?: number
  height?: number
  className?: string
  ariaLabel?: string
  unit?: string
}

type Tip = { x: number; y: number; text: string }

function niceDomain(points: SeriesPoint[]): [number, number] {
  const vals = points.map((p) => p.value)
  let min = Math.min(...vals)
  let max = Math.max(...vals)
  if (min === max) {
    const pad = Math.abs(min) * 0.05 || 1
    min -= pad
    max += pad
  } else {
    const pad = (max - min) * 0.08
    min -= pad
    max += pad
  }
  if (min > 0 && min / max < 0.25) min = 0
  return [min, max]
}

function formatTick(v: number, unit: string): string {
  const abs = Math.abs(v)
  let num: string
  if (abs >= 1e12) num = `${(v / 1e12).toFixed(1)}T`
  else if (abs >= 1e9) num = `${(v / 1e9).toFixed(1)}B`
  else if (abs >= 1e6) num = `${(v / 1e6).toFixed(1)}M`
  else if (abs >= 1e3) num = `${(v / 1e3).toFixed(1)}k`
  else if (abs >= 100) num = v.toFixed(0)
  else if (abs >= 10) num = v.toFixed(1)
  else num = v.toFixed(2)
  if (unit === '%' || unit.includes('%')) return `${num}%`
  return num
}

/** Какие точки подписывать в печати: края + экстремум. */
function labelPointIndexes(n: number): Set<number> {
  if (n <= 5) return new Set(Array.from({ length: n }, (_, i) => i))
  return new Set([0, Math.floor(n / 2), n - 1])
}

function ChartLightbox({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useLocale()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey, true)
    }
  }, [onClose])

  return createPortal(
    <div
      className="chart-lightbox no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="chart-lightbox__panel"
        ref={panelRef}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="chart-lightbox__header">
          <h2 className="chart-lightbox__title">{title}</h2>
          <button
            type="button"
            className="panel__close"
            onClick={onClose}
            aria-label={t('close')}
          >
            ×
          </button>
        </header>
        <div className="chart-lightbox__body">{children}</div>
        <p className="chart-lightbox__hint muted small">{t('chartTooltipHint')}</p>
      </div>
    </div>,
    document.body,
  )
}

function ChartTooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null
  return (
    <div
      className="chart__tooltip no-print"
      style={{ left: tip.x, top: tip.y }}
      role="status"
    >
      {tip.text}
    </div>
  )
}

/** Два режима курса на разных шкалах: линия не перешагивает смену единицы. */
function exportMeta(
  title: string,
  date: string,
  source: string,
  dateLabel: string,
  sourceLabel: string,
  empty: string,
) {
  return {
    title,
    dateLine: `${dateLabel}: ${date || empty}`,
    sourceLine: `${sourceLabel}: ${source || empty}`,
  }
}

function BrokenAxisChart({
  series,
  width = 420,
  height = 118,
  className = '',
  cite,
}: LineChartProps) {
  const { t } = useLocale()
  const figureRef = useRef<HTMLElement>(null)
  const breaks = [...(series.breaks ?? [])].sort((a, b) => a.afterYear - b.afterYear)
  const pts = [...(series.points ?? [])].sort((a, b) => a.year - b.year)
  const chunks: {
    points: SeriesPoint[]
    unit: string
    markYear?: number
    afterLabel?: string
  }[] = []
  let rest = pts
  for (const br of breaks) {
    const left = rest.filter((p) => p.year <= br.afterYear)
    rest = rest.filter((p) => p.year > br.afterYear)
    if (left.length) {
      chunks.push({
        points: left,
        unit: br.beforeUnit || series.unit,
        markYear: br.transitionYear,
        afterLabel: br.label,
      })
    }
  }
  if (rest.length) {
    const last = breaks[breaks.length - 1]
    chunks.push({
      points: rest,
      unit: last?.afterUnit || series.unit,
    })
  }

  return (
    <figure
      ref={figureRef}
      className={`chart chart--line chart--break ${className}`.trim()}
    >
      <figcaption className="chart__caption">
        <strong>{series.label}</strong>
        {series.asOf ? <span className="muted"> · {series.asOf}</span> : null}
        {series.unit ? <span className="muted"> · разрыв единиц</span> : null}
        <span className="chart__actions no-print">
          <button
            type="button"
            className="chart__export"
            onClick={() => {
              const nodes = figureRef.current?.querySelectorAll('svg.chart__svg')
              if (!nodes?.length) return
              downloadChartSvgs(Array.from(nodes, (node) => node as SVGSVGElement), exportMeta(
                series.label,
                seriesDate(series),
                seriesSource(series),
                t('chartExportDate'),
                t('chartExportSource'),
                t('noData'),
              ))
            }}
          >
            {t('chartExport')}
          </button>
        </span>
      </figcaption>
      {chunks.map((chunk, i) => {
        const segment: MetricSeries = {
          ...series,
          breaks: undefined,
          points: chunk.points,
          unit: chunk.unit,
          label: chunk.unit,
          note: undefined,
          sourceUrl: undefined,
        }
        const solo = chunk.points.length < 2 ? chunk.points[0] : null
        return (
          <div key={`${chunk.unit}-${i}`}>
            {solo ? (
              <p className="chart__solo">
                {solo.year}: {formatTick(solo.value, chunk.unit)} {chunk.unit}
              </p>
            ) : (
              <LineChart
                series={segment}
                width={width}
                height={height}
                enlargeable={false}
                exportable={false}
                markYear={chunk.markYear}
                markLabel="переход"
              />
            )}
            {chunk.afterLabel ? (
              <p className="chart__break muted small">{chunk.afterLabel}</p>
            ) : null}
          </div>
        )
      })}
      {series.note ? <p className="chart__note muted small">{series.note}</p> : null}
      {series.sourceUrl ? (
        <p className="chart__src muted small">
          <a href={series.sourceUrl} target="_blank" rel="noreferrer">
            {cite || series.sourceUrl}
          </a>
        </p>
      ) : null}
    </figure>
  )
}

/** Линейный SVG-график: тултипы на экране, статичные подписи в печати */
export function LineChart({
  series,
  width = 420,
  height = 118,
  className = '',
  enlargeable = true,
  markYear,
  markLabel,
  exportable = true,
  cite,
}: LineChartProps) {
  const { t } = useLocale()
  const svgRef = useRef<SVGSVGElement>(null)
  const pts = [...(series.points ?? [])].sort((a, b) => a.year - b.year)
  const [active, setActive] = useState<number | null>(null)
  const [pinned, setPinned] = useState(false)
  const [enlarged, setEnlarged] = useState(false)
  const titleId = useId()

  const closeEnlarge = useCallback(() => setEnlarged(false), [])

  if (series.breaks?.length) {
    return (
      <BrokenAxisChart
        series={series}
        width={width}
        height={height}
        className={className}
        enlargeable={enlargeable}
      />
    )
  }

  if (pts.length < 2) return null

  const padL = 36
  const padR = 28
  const padT = 14
  const padB = 22
  const iw = width - padL - padR
  const ih = height - padT - padB
  const [ymin, ymax] = niceDomain(pts)
  const xmin = pts[0].year
  const xmax = pts[pts.length - 1].year
  const xSpan = Math.max(1, xmax - xmin)

  const xy = (p: SeriesPoint) => {
    const x = padL + ((p.year - xmin) / xSpan) * iw
    const y = padT + (1 - (p.value - ymin) / (ymax - ymin)) * ih
    return { x, y }
  }

  const coords = pts.map(xy)
  const line = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')
  const area =
    `${line} L${coords[coords.length - 1].x.toFixed(1)} ${(padT + ih).toFixed(1)}` +
    ` L${coords[0].x.toFixed(1)} ${(padT + ih).toFixed(1)} Z`

  const yTicks = [ymin, ymax]
  const xTicks =
    pts.length <= 6
      ? pts.map((p) => p.year)
      : [pts[0].year, pts[Math.floor(pts.length / 2)].year, pts[pts.length - 1].year]
  const labeled = labelPointIndexes(pts.length)
  let maxIdx = 0
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].value > pts[maxIdx].value) maxIdx = i
  }
  labeled.add(maxIdx)

  const tip: Tip | null =
    active != null && coords[active]
      ? {
          x: coords[active].x,
          y: Math.max(8, coords[active].y - 10),
          text: `${pts[active].year}: ${formatTick(pts[active].value, series.unit)}${
            series.unit && series.unit !== '%' && !series.unit.includes('%')
              ? ` ${series.unit}`
              : ''
          }`,
        }
      : null

  const openEnlarge = () => {
    if (!enlargeable) return
    setEnlarged(true)
  }

  const onStageClick = (e: ReactMouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-chart-hit]')) return
    openEnlarge()
  }

  const onStageKey = (e: ReactKeyboardEvent) => {
    if (!enlargeable) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openEnlarge()
    }
  }

  const figure = (
    <figure
      className={`chart chart--line chart--interactive ${className}`.trim()}
      aria-labelledby={titleId}
    >
      <figcaption className="chart__caption" id={titleId}>
        <strong>{series.label}</strong>
        {series.asOf ? <span className="muted"> · {series.asOf}</span> : null}
        {series.proxy ? <span className="muted"> · proxy</span> : null}
        {series.unit ? <span className="muted"> · {series.unit}</span> : null}
        {enlargeable || exportable ? (
          <span className="chart__actions no-print">
            {exportable ? (
              <button
                type="button"
                className="chart__export"
                onClick={() => {
                  const svg = svgRef.current
                  if (!svg) return
                  downloadChartSvgs([svg], exportMeta(
                    series.label,
                    seriesDate(series),
                    seriesSource(series),
                    t('chartExportDate'),
                    t('chartExportSource'),
                    t('noData'),
                  ))
                }}
              >
                {t('chartExport')}
              </button>
            ) : null}
            {enlargeable ? (
              <button
                type="button"
                className="chart__enlarge"
                onClick={openEnlarge}
                aria-label={t('chartEnlarge')}
                title={t('chartEnlarge')}
              >
                ↗
              </button>
            ) : null}
          </span>
        ) : null}
      </figcaption>
      <div
        className="chart__stage"
        onClick={onStageClick}
        onKeyDown={onStageKey}
        role={enlargeable ? 'button' : undefined}
        tabIndex={enlargeable ? 0 : undefined}
        aria-label={enlargeable ? t('chartEnlarge') : undefined}
      >
        <svg
          ref={svgRef}
          className="chart__svg"
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={series.label}
        >
          {yTicks.map((v, i) => {
            const y = padT + (1 - (v - ymin) / (ymax - ymin)) * ih
            return (
              <g key={`y-${i}`}>
                <line
                  x1={padL}
                  x2={padL + iw}
                  y1={y}
                  y2={y}
                  className="chart__grid"
                />
                <text x={padL - 4} y={y + 3} textAnchor="end" className="chart__tick">
                  {formatTick(v, series.unit)}
                </text>
              </g>
            )
          })}
          <path d={area} className="chart__area" />
          <path d={line} className="chart__path" fill="none" />
          {coords.map((c, i) => (
            <g key={i}>
              <circle
                cx={c.x}
                cy={c.y}
                r={10}
                className="chart__hit"
                data-chart-hit
                onMouseEnter={() => {
                  if (!pinned) setActive(i)
                }}
                onMouseLeave={() => {
                  if (!pinned) setActive(null)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (pinned && active === i) {
                    setPinned(false)
                    setActive(null)
                  } else {
                    setPinned(true)
                    setActive(i)
                  }
                }}
              />
              <circle
                cx={c.x}
                cy={c.y}
                r={active === i ? 3.4 : 2.2}
                className={`chart__dot${active === i ? ' chart__dot--active' : ''}`}
                pointerEvents="none"
              />
              {labeled.has(i) ? (
                <text
                  x={c.x}
                  y={c.y - 6}
                  textAnchor="middle"
                  className="chart__value chart__value--print"
                >
                  {formatTick(pts[i].value, series.unit)}
                </text>
              ) : null}
              {markYear === pts[i].year ? (
                <text
                  x={c.x}
                  y={height - 16}
                  textAnchor="middle"
                  className="chart__transition"
                >
                  {markLabel || 'переход'}
                </text>
              ) : null}
            </g>
          ))}
          {xTicks.map((y, i) => {
            const x = padL + ((y - xmin) / xSpan) * iw
            return (
              <text
                key={`x-${i}`}
                x={x}
                y={height - 4}
                textAnchor="middle"
                className="chart__tick"
              >
                {y}
              </text>
            )
          })}
        </svg>
        <ChartTooltip tip={tip} />
      </div>
      {enlargeable ? (
        <p className="chart__hint muted small no-print">{t('chartInteractHint')}</p>
      ) : null}
      {series.note ? <p className="chart__note muted small">{series.note}</p> : null}
      {series.sourceUrl ? (
        <p className="chart__src muted small">
          <a href={series.sourceUrl} target="_blank" rel="noreferrer">
            {cite || series.sourceUrl}
          </a>
        </p>
      ) : null}
    </figure>
  )

  return (
    <>
      {figure}
      {enlarged
        ? (
            <ChartLightbox title={series.label} onClose={closeEnlarge}>
              <LineChart
                series={series}
                width={720}
                height={320}
                enlargeable={false}
                className="chart--lightbox"
                markYear={markYear}
                markLabel={markLabel}
                cite={cite}
              />
            </ChartLightbox>
          )
        : null}
    </>
  )
}

/** Горизонтальный бар-чарт: тултипы на экране, % в печати */
export function BarChart({
  title,
  bars,
  asOf,
  sourceUrl,
  note,
  width = 420,
  height,
  className = '',
  enlargeable = true,
  scale = 'share',
  cite,
}: BarChartProps) {
  const { t } = useLocale()
  const rows = (bars ?? [])
    .filter((b) => b.pct != null && !Number.isNaN(b.pct))
    .slice(0, 8)
  const [active, setActive] = useState<number | null>(null)
  const [pinned, setPinned] = useState(false)
  const [enlarged, setEnlarged] = useState(false)
  const titleId = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const closeEnlarge = useCallback(() => setEnlarged(false), [])

  if (!rows.length) return null

  const rowH = 18
  const longest = rows.reduce((m, b) => Math.max(m, b.name.length), 0)
  const nameChars = Math.min(22, Math.max(longest, 1))
  const padR = scale === 'magnitude' ? 92 : 52
  let padL = Math.max(96, Math.min(150, Math.round(10 + nameChars * 4.8)))
  if (padL + padR > width - 80) padL = Math.max(64, width - padR - 80)
  const padT = 4
  const padB = 4
  const h = height ?? padT + padB + rows.length * rowH
  const iw = Math.max(24, width - padL - padR)
  const maxAbs = Math.max(
    1e-9,
    ...rows.map((b) => Math.abs(b.pct)),
  )
  const maxPct = scale === 'share' ? Math.max(100, maxAbs) : maxAbs

  const valueText = (b: ShareBar) =>
    scale === 'magnitude'
      ? (b.valueLabel ?? formatTick(b.pct, ''))
      : `${b.pct.toFixed(1)}%`

  const tip: Tip | null =
    active != null && rows[active]
      ? {
          x:
            padL +
            Math.max(2, (Math.abs(rows[active].pct) / maxPct) * iw) +
            8,
          y: padT + active * rowH + 8,
          text: (() => {
            const shown = valueText(rows[active])
            if (scale === 'magnitude' && rows[active].name === shown) return shown
            const extra =
              scale === 'share' && rows[active].valueLabel
                ? ` · ${rows[active].valueLabel}`
                : ''
            return `${rows[active].name}: ${shown}${extra}`
          })(),
        }
      : null

  const openEnlarge = () => {
    if (!enlargeable) return
    setEnlarged(true)
  }

  const onStageClick = (e: ReactMouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-chart-hit]')) return
    openEnlarge()
  }

  const onStageKey = (e: ReactKeyboardEvent) => {
    if (!enlargeable) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openEnlarge()
    }
  }

  const figure = (
    <figure
      className={`chart chart--bar chart--interactive ${className}`.trim()}
      aria-labelledby={titleId}
    >
      <figcaption className="chart__caption" id={titleId}>
        <strong>{title}</strong>
        {asOf ? <span className="muted"> · {asOf}</span> : null}
        <span className="chart__actions no-print">
          <button
            type="button"
            className="chart__export"
            onClick={() => {
              const svg = svgRef.current
              if (!svg) return
              downloadChartSvgs([svg], exportMeta(
                title,
                asOf?.trim() || '',
                sourceUrl?.trim() || '',
                t('chartExportDate'),
                t('chartExportSource'),
                t('noData'),
              ))
            }}
          >
            {t('chartExport')}
          </button>
          {enlargeable ? (
            <button
              type="button"
              className="chart__enlarge"
              onClick={openEnlarge}
              aria-label={t('chartEnlarge')}
              title={t('chartEnlarge')}
            >
              ↗
            </button>
          ) : null}
        </span>
      </figcaption>
      <div
        className="chart__stage"
        onClick={onStageClick}
        onKeyDown={onStageKey}
        role={enlargeable ? 'button' : undefined}
        tabIndex={enlargeable ? 0 : undefined}
        aria-label={enlargeable ? t('chartEnlarge') : undefined}
      >
        <svg
          ref={svgRef}
          className="chart__svg"
          viewBox={`0 0 ${width} ${h}`}
          width="100%"
          role="img"
          aria-label={title}
        >
          {rows.map((b, i) => {
            const y = padT + i * rowH
            const label =
              b.name.length > nameChars
                ? `${b.name.slice(0, Math.max(1, nameChars - 1))}…`
                : b.name
            const w = Math.max(2, (Math.abs(b.pct) / maxPct) * iw)
            return (
              <g key={i}>
                <text
                  x={padL - 6}
                  y={y + 12}
                  textAnchor="end"
                  className="chart__tick"
                >
                  {label}
                </text>
                <rect
                  x={padL}
                  y={y + 3}
                  width={w}
                  height={10}
                  rx={2}
                  className={`chart__bar${active === i ? ' chart__bar--active' : ''}`}
                  data-chart-hit
                  onMouseEnter={() => {
                    if (!pinned) setActive(i)
                  }}
                  onMouseLeave={() => {
                    if (!pinned) setActive(null)
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (pinned && active === i) {
                      setPinned(false)
                      setActive(null)
                    } else {
                      setPinned(true)
                      setActive(i)
                    }
                  }}
                />
                <text
                  x={padL + w + 4}
                  y={y + 12}
                  className="chart__value chart__value--print"
                >
                  {valueText(b)}
                  {scale === 'share' && b.valueLabel ? ` · ${b.valueLabel}` : ''}
                </text>
              </g>
            )
          })}
        </svg>
        <ChartTooltip tip={tip} />
      </div>
      {enlargeable ? (
        <p className="chart__hint muted small no-print">{t('chartInteractHint')}</p>
      ) : null}
      {note ? <p className="chart__note muted small">{note}</p> : null}
      {sourceUrl ? (
        <p className="chart__src muted small">
          <a href={sourceUrl} target="_blank" rel="noreferrer">
            {cite || sourceUrl}
          </a>
        </p>
      ) : null}
    </figure>
  )

  return (
    <>
      {figure}
      {enlarged
        ? (
            <ChartLightbox title={title} onClose={closeEnlarge}>
              <BarChart
                title={title}
                bars={bars}
                asOf={asOf}
                sourceUrl={sourceUrl}
                note={note}
                width={680}
                scale={scale}
                enlargeable={false}
                className="chart--lightbox"
                cite={cite}
              />
            </ChartLightbox>
          )
        : null}
    </>
  )
}

/** Мини-спарклайн: native title + hover tip с крайними значениями */
export function Sparkline({
  points,
  width = 72,
  height = 22,
  className = '',
  ariaLabel,
  unit = '',
}: SparklineProps) {
  const pts = [...(points ?? [])].sort((a, b) => a.year - b.year)
  const [hover, setHover] = useState(false)
  if (pts.length < 2) return null
  const [ymin, ymax] = niceDomain(pts)
  const pad = 1
  const iw = width - pad * 2
  const ih = height - pad * 2
  const xmin = pts[0].year
  const xmax = pts[pts.length - 1].year
  const xSpan = Math.max(1, xmax - xmin)
  const coords = pts.map((p) => {
    const x = pad + ((p.year - xmin) / xSpan) * iw
    const y = pad + (1 - (p.value - ymin) / (ymax - ymin)) * ih
    return { x, y, p }
  })
  const d = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ')
  const first = pts[0]
  const last = pts[pts.length - 1]
  const summary = `${first.year}: ${formatTick(first.value, unit)} → ${last.year}: ${formatTick(last.value, unit)}`

  return (
    <span
      className={`sparkline-wrap${hover ? ' sparkline-wrap--hover' : ''}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title={summary}
    >
      <svg
        className={`sparkline ${className}`.trim()}
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel ? `${ariaLabel}: ${summary}` : summary}
      >
        <path d={d} className="sparkline__path" fill="none" />
        <circle
          cx={coords[coords.length - 1].x}
          cy={coords[coords.length - 1].y}
          r={1.8}
          className="sparkline__dot"
        />
      </svg>
      {hover ? (
        <span className="sparkline__tip no-print" role="status">
          {summary}
        </span>
      ) : null}
    </span>
  )
}
