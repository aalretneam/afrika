import type { MetricSeries, SeriesPoint, ShareBar } from '../types'

interface LineChartProps {
  series: MetricSeries
  width?: number
  height?: number
  className?: string
}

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

/** Линейный SVG-график (print-friendly, без JS-анимации) */
export function LineChart({
  series,
  width = 420,
  height = 160,
  className = '',
}: LineChartProps) {
  const pts = [...(series.points ?? [])].sort((a, b) => a.year - b.year)
  if (pts.length < 2) return null

  const padL = 44
  const padR = 12
  const padT = 16
  const padB = 28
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
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
  const area =
    `${line} L${coords[coords.length - 1].x.toFixed(1)} ${(padT + ih).toFixed(1)}` +
    ` L${coords[0].x.toFixed(1)} ${(padT + ih).toFixed(1)} Z`

  const yTicks = [ymin, (ymin + ymax) / 2, ymax]
  const xTicks =
    pts.length <= 6
      ? pts.map((p) => p.year)
      : [pts[0].year, pts[Math.floor(pts.length / 2)].year, pts[pts.length - 1].year]

  return (
    <figure className={`chart chart--line ${className}`.trim()}>
      <figcaption className="chart__caption">
        <strong>{series.label}</strong>
        {series.asOf ? <span className="muted"> · {series.asOf}</span> : null}
        {series.proxy ? <span className="muted"> · proxy</span> : null}
        {series.unit ? <span className="muted"> · {series.unit}</span> : null}
      </figcaption>
      <svg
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
              <text x={padL - 6} y={y + 3} textAnchor="end" className="chart__tick">
                {formatTick(v, series.unit)}
              </text>
            </g>
          )
        })}
        <path d={area} className="chart__area" />
        <path d={line} className="chart__path" fill="none" />
        {coords.map((c, i) => (
          <circle key={i} cx={c.x} cy={c.y} r={2.4} className="chart__dot" />
        ))}
        {xTicks.map((y, i) => {
          const x = padL + ((y - xmin) / xSpan) * iw
          return (
            <text
              key={`x-${i}`}
              x={x}
              y={height - 8}
              textAnchor="middle"
              className="chart__tick"
            >
              {y}
            </text>
          )
        })}
      </svg>
      {series.note ? <p className="chart__note muted small">{series.note}</p> : null}
      {series.sourceUrl ? (
        <p className="chart__src muted small">
          <a href={series.sourceUrl} target="_blank" rel="noreferrer">
            {series.sourceUrl}
          </a>
        </p>
      ) : null}
    </figure>
  )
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
}

/** Горизонтальный бар-чарт долей (партнёры / commodity) */
export function BarChart({
  title,
  bars,
  asOf,
  sourceUrl,
  note,
  width = 420,
  height,
  className = '',
}: BarChartProps) {
  const rows = (bars ?? []).filter((b) => b.pct != null && !Number.isNaN(b.pct)).slice(0, 8)
  if (!rows.length) return null

  const rowH = 22
  const padL = 110
  const padR = 48
  const padT = 8
  const padB = 8
  const h = height ?? padT + padB + rows.length * rowH
  const iw = width - padL - padR
  const maxPct = Math.max(100, ...rows.map((b) => b.pct))

  return (
    <figure className={`chart chart--bar ${className}`.trim()}>
      <figcaption className="chart__caption">
        <strong>{title}</strong>
        {asOf ? <span className="muted"> · {asOf}</span> : null}
      </figcaption>
      <svg
        className="chart__svg"
        viewBox={`0 0 ${width} ${h}`}
        width="100%"
        role="img"
        aria-label={title}
      >
        {rows.map((b, i) => {
          const y = padT + i * rowH
          const w = Math.max(2, (b.pct / maxPct) * iw)
          const label =
            b.name.length > 16 ? `${b.name.slice(0, 15)}…` : b.name
          return (
            <g key={i}>
              <text
                x={padL - 8}
                y={y + 14}
                textAnchor="end"
                className="chart__tick"
              >
                {label}
              </text>
              <rect
                x={padL}
                y={y + 4}
                width={w}
                height={12}
                rx={2}
                className="chart__bar"
              />
              <text
                x={padL + w + 6}
                y={y + 14}
                className="chart__tick"
              >
                {b.pct.toFixed(1)}%
                {b.valueLabel ? ` · ${b.valueLabel}` : ''}
              </text>
            </g>
          )
        })}
      </svg>
      {note ? <p className="chart__note muted small">{note}</p> : null}
      {sourceUrl ? (
        <p className="chart__src muted small">
          <a href={sourceUrl} target="_blank" rel="noreferrer">
            {sourceUrl}
          </a>
        </p>
      ) : null}
    </figure>
  )
}

interface SparklineProps {
  points: SeriesPoint[]
  width?: number
  height?: number
  className?: string
  ariaLabel?: string
}

/** Мини-спарклайн для панели страны */
export function Sparkline({
  points,
  width = 72,
  height = 22,
  className = '',
  ariaLabel,
}: SparklineProps) {
  const pts = [...(points ?? [])].sort((a, b) => a.year - b.year)
  if (pts.length < 2) return null
  const [ymin, ymax] = niceDomain(pts)
  const pad = 1
  const iw = width - pad * 2
  const ih = height - pad * 2
  const xmin = pts[0].year
  const xmax = pts[pts.length - 1].year
  const xSpan = Math.max(1, xmax - xmin)
  const d = pts
    .map((p, i) => {
      const x = pad + ((p.year - xmin) / xSpan) * iw
      const y = pad + (1 - (p.value - ymin) / (ymax - ymin)) * ih
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg
      className={`sparkline ${className}`.trim()}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={ariaLabel ?? 'sparkline'}
    >
      <path d={d} className="sparkline__path" fill="none" />
    </svg>
  )
}
