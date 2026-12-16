import { useId, useState } from 'react'
import type { CivilMarket } from '../content/zmbMarkets'
import { amount, dollars } from './model'

type Series = CivilMarket['series']
function points(series: Series, width: number, height: number, pad: number, zero = false) {
  const max = Math.max(...series.map((s) => s.usd), 1)
  const min = zero ? 0 : Math.min(...series.map((s) => s.usd))
  const first = series[0].year
  return series.map(({ year, usd }) => ({
    year,
    usd,
    x: pad + ((year - first) / (series.at(-1)!.year - first)) * (width - 2 * pad),
    y: height - (max === min ? 0.5 : (usd - min) / (max - min)) * (height - 32),
  }))
}
export function Spark({ series }: { series: Series }) {
  const coords = points(series, 72, 56, 4)
  return (
    <svg viewBox="0 25 72 38" className="market-spark" aria-hidden="true">
      <polyline
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
        points={coords.map((p) => p.x + ',' + p.y).join(' ')}
      />
      <circle cx={coords.at(-1)!.x} cy={coords.at(-1)!.y} r={3} fill="currentColor" />
    </svg>
  )
}

export function Trend({ series }: { series: Series }) {
  const id = useId()
  const [selected, select] = useState(series.length - 1)
  const coords = points(series, 520, 135, 44, true)
  const point = coords[selected]
  return (
    <figure className="market-trend">
      <figcaption>
        Динамика импорта{' '}
        <strong>
          {point.year} · {dollars(point.usd)}
        </strong>
      </figcaption>
      <svg
        viewBox="0 0 520 161"
        role="img"
        aria-label={series.map((x) => x.year + ' — ' + dollars(x.usd)).join(', ')}
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".23" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".025" />
          </linearGradient>
        </defs>
        {[32, 66, 100, 135].map((y) => (
          <path key={y} d={'M0 ' + y + 'h520'} stroke="var(--stroke)" strokeDasharray="4 4" />
        ))}
        <polygon
          points={'44,135 ' + coords.map((p) => p.x + ',' + p.y).join(' ') + ' 476,135'}
          fill={'url(#' + id + ')'}
        />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="3"
          points={coords.map((p) => p.x + ',' + p.y).join(' ')}
        />
        {coords.map(({ x, y, year, usd }, i) => (
          <g key={year} onPointerEnter={() => select(i)} onClick={() => select(i)}>
            {selected === i && (
              <>
                <line
                  x1={x}
                  x2={x}
                  y1={y}
                  y2="135"
                  stroke="currentColor"
                  strokeDasharray="3 4"
                  opacity=".6"
                />
                <circle cx={x} cy={y} r="11" fill="currentColor" opacity=".17" />
              </>
            )}
            <circle
              cx={x}
              cy={y}
              r="5"
              stroke="var(--surface-strong)"
              strokeWidth="2"
              fill="currentColor"
            />
            <text
              textAnchor="middle"
              x={x}
              y={y - 15}
              fontWeight="680"
              fill="var(--text)"
              fontSize={coords.length > 5 ? 11 : 14}
            >
              {coords.length <= 6 || selected === i ? amount(usd) : ''}
            </text>
            <text textAnchor="middle" x={x} y={156} fill="var(--muted)" fontSize="13">
              {coords.length <= 8 || i % 2 === 0 ? year : ''}
            </text>
            <rect x={x - 42} width="84" height="161" fill="transparent" />
          </g>
        ))}
      </svg>
      <input
        type="range"
        min="0"
        max={series.length - 1}
        aria-label="Год для просмотра суммы импорта"
        aria-valuetext={point.year + ' ' + dollars(point.usd)}
        value={selected}
        onChange={(e) => select(Number(e.target.value))}
      />
    </figure>
  )
}
