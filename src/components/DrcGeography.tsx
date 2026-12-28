import { memo, type ReactNode } from 'react'
import { Zap, Pickaxe, Star } from 'lucide-react'
import { useLocale } from '../i18n/LocaleContext'
import {
  TERRAIN,
  satellite,
  cover,
  shade,
  provincesEn,
  points,
  type Geography,
  type Base,
  type MapPoint,
  type DEFAULT_LAYERS,
} from '../lib/drcMap'
import {
  frame,
  clusterPoints,
  placeText,
  type MapView,
  type Size,
  type PlacedPoint,
  type LabelBox,
} from '../lib/drcViewport'

interface MapProps {
  geo: Geography
  base: Base
  layers: typeof DEFAULT_LAYERS
}

const grid =
  Array.from({ length: 11 }, (_, i) => 'M' + (12 + i * 2) + ' -6V14').join('') +
  Array.from({ length: 11 }, (_, i) => 'M12 ' + (-6 + i * 2) + 'H32').join('')

const Basemap = memo(function Basemap({ geo, base, layers }: MapProps) {
  const raster = base === 'cover' ? cover : satellite
  const alt = base !== 'terrain'
  return (
    <g className="zm-geography" fill="none" strokeLinejoin="round">
      <defs>
        <clipPath id="cd-outline">
          <path d={geo.outline} />
        </clipPath>
      </defs>
      <image
        href={TERRAIN}
        x={shade.west}
        y={-shade.north}
        width={shade.east - shade.west}
        height={shade.north - shade.south}
        preserveAspectRatio="none"
      />
      <path d={'M-40 -30H100V80H-40Z' + geo.outline} fillRule="evenodd" className="zm-paper" />
      <path d={grid} stroke="#405c68" opacity=".14" strokeWidth=".6" />
      <path d={geo.neighbors} stroke="#77847f" opacity=".7" strokeWidth="1.1" />
      <path d={geo.outline} stroke="#213f38" opacity=".12" strokeWidth="7" />
      {layers.water && (
        <>
          <path d={geo.rivers} stroke="#88b8c5" strokeWidth="1.05" />
          <path d={geo.lakes} fill="#a5cfdb" stroke="#76a8bb" strokeWidth=".7" fillRule="evenodd" />
        </>
      )}
      <g clipPath="url(#cd-outline)">
        {alt && (
          <image
            href={raster.href}
            x={raster.west}
            y={-raster.north}
            width={raster.east - raster.west}
            height={raster.north - raster.south}
            preserveAspectRatio="none"
          />
        )}
        {alt && layers.water && (
          <>
            <path d={geo.rivers} stroke="#8ac4d9" strokeWidth="1" />
            <path d={geo.lakes} fill="#6dafcd" fillRule="evenodd" />
          </>
        )}
        {layers.provinces && (
          <path
            d={geo.provinces.map((p) => p.d).join('')}
            stroke={alt ? '#fff' : '#65766f'}
            strokeWidth="1.1"
            strokeDasharray="4 3"
            opacity=".86"
          />
        )}
        {layers.roads && (
          <>
            <path d={geo.minor} stroke={alt ? '#ffdb93' : '#c99356'} strokeWidth="1.05" opacity=".92" />
            <path d={geo.roads} stroke="#fff9e9" strokeWidth="3" opacity=".9" />
            <path d={geo.roads} stroke="#c3702e" strokeWidth="1.6" />
          </>
        )}
        {layers.rail && (
          <>
            <path d={geo.rail} stroke="#fff" strokeWidth="2.6" />
            <path d={geo.rail} stroke="#474551" strokeWidth="1.8" strokeDasharray="5 3" />
          </>
        )}
      </g>
      <path d={geo.outline} stroke="#faf9ef" strokeWidth="3.9" />
      <path d={geo.outline} stroke="#235850" strokeWidth="1.85" />
    </g>
  )
})

const neighbors = [
  [15.2, -1.2, 'Конго', 'Congo'],
  [21.5, 5.3, 'ЦАР', 'CAR'],
  [28.8, 5.2, 'Южный Судан', 'South Sudan'],
  [31.3, 2.2, 'Уганда', 'Uganda'],
  [30.6, -1.9, 'Руанда', 'Rwanda'],
  [30.2, -3.6, 'Бурунди', 'Burundi'],
  [31.1, -6.4, 'Танзания', 'Tanzania'],
  [27.4, -13.3, 'Замбия', 'Zambia'],
  [18.2, -8.8, 'Ангола', 'Angola'],
] as const

function Marker({
  group,
  active,
  en,
  onPick,
}: {
  group: PlacedPoint[]
  active: boolean
  en: boolean
  onPick: (group: MapPoint[]) => void
}) {
  const [p] = group
  const x = group.reduce((sum, i) => sum + i.x, 0) / group.length
  const y = group.reduce((sum, i) => sum + i.y, 0) / group.length
  const city = p.layer === 'cities'
  const cluster = group.length > 1
  const plant = p.layer === 'plants'
  const Icon = plant ? Zap : Pickaxe
  const label = cluster
    ? (en ? 'Sites in group' : 'Объектов в группе') + ' · ' + group.length
    : en
      ? p.nameEn
      : p.name
  const mixed = group.some((item) => item.layer !== p.layer)
  const color = mixed ? '#2d4b52' : p.layer === 'foreign' ? '#76578a' : plant ? '#1567a4' : '#9a4f23'
  return (
    <g
      data-marker={p.id}
      transform={'translate(' + x + ' ' + y + ')'}
      className="zm-marker"
      role="button"
      aria-label={label}
      tabIndex={0}
      onClick={() => onPick(group)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onPick(group)
        }
      }}
    >
      <title>{label}</title>
      <circle r={cluster ? 16 : 12} fill="transparent" />
      <circle
        className={active ? 'zm-ring selected' : 'zm-ring'}
        r={cluster ? 17 : city && !p.capital ? 9 : 13}
      />
      {cluster ? (
        <>
          <circle r="13" fill={color} stroke="white" strokeWidth="2" />
          <text textAnchor="middle" fill="#fff" y="4" fontSize="11" fontWeight="800">
            {group.length}
          </text>
        </>
      ) : p.capital ? (
        <>
          <circle r="10" fill="#103f3b" stroke="#fff" strokeWidth="2" />
          <Star x={-6} y={-6} size={12} fill="#f3c878" stroke="#f3c878" />
        </>
      ) : city ? (
        <circle r="4.4" fill="#154842" stroke="white" strokeWidth="1.8" />
      ) : (
        <>
          <circle r="9" stroke="#fff" strokeWidth="1.5" fill={color} />
          <Icon x={-5.7} y={-5.7} size={11.4} stroke="#fff" strokeWidth={2.6} />
        </>
      )}
    </g>
  )
}

export function DrcGeography({
  geo,
  base,
  layers,
  size,
  view,
  active,
  onPick,
}: MapProps & {
  size: Size
  view: MapView
  active?: MapPoint
  onPick: (group: MapPoint[]) => void
}) {
  const en = useLocale().locale === 'en'
  const m = frame(size)
  const { w, h } = size
  const tx = view.x + m.x * view.k,
    ty = view.y + m.y * view.k,
    dx = m.dx * view.k,
    dy = m.dy * view.k
  const project = (lon: number, lat: number) => ({ x: tx + lon * dx, y: ty - lat * dy })
  const placed = points
    .filter((p) => layers[p.layer])
    .map((p) => ({ ...p, ...project(p.lon, p.lat) }))
    .filter(({ x, y }) => x >= -14 && x < w + 14 && y >= -14 && y < h + 14)
  const cities = placed
    .filter((p) => p.layer === 'cities')
    .sort((a, b) => Number(b.capital) - Number(a.capital) || (b.population ?? 0) - (a.population ?? 0))
  const others = placed.filter((p) => p.layer !== 'cities' && p.id !== active?.id)
  const groups = clusterPoints(others, 25)
  const labels: ReactNode[] = []
  const taken: LabelBox[] = [
    { left: w < 480 ? w - 214 : w - 62, right: w, top: 0, bottom: w < 480 ? 49 : 208 },
    { left: 0, right: 72, top: 0, bottom: 78 },
    { left: 0, right: 116, top: h - 42, bottom: h },
    { left: w - 210, right: w, top: h - 26, bottom: h },
  ]
  for (const p of placed) {
    const r = p.capital ? 9 : p.layer === 'cities' ? 4 : 10
    taken.push({ left: p.x - r, right: p.x + r, top: p.y - r, bottom: p.y + r })
  }
  for (const p of [
    ...placed.filter((p) => p.id === active?.id),
    ...cities.filter((p) => p.id !== active?.id),
  ]) {
    const capital = p.capital
    const text = en ? p.nameEn : p.name
    const label = placeText(p.x, p.y, [text], taken, size, capital ? 9.3 : w < 480 ? 6.6 : 7.5, [
      { anchor: 'start', dx: capital ? 14 : 9, dy: 4 },
      { anchor: 'end', dx: capital ? -14 : -9, dy: 4 },
    ])
    if (label)
      labels.push(
        <text
          className={'zm-local' + (capital ? ' zm-capital' : '')}
          key={p.id}
          textAnchor={label.anchor}
          x={p.x + label.dx}
          y={p.y + label.dy}
        >
          {label.text}
        </text>,
      )
  }
  function addLabel(lon: number, lat: number, text: string, kind: string, char: number) {
    const { x, y } = project(lon, lat)
    const r = (char * text.length) / 2
    const box = { left: x - r, right: x + r, top: y - 10, bottom: y + 10 }
    if (
      x - r < 6 ||
      x + r > w - 6 ||
      y < 14 ||
      y > h - 12 ||
      taken.some((b) => b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top)
    )
      return
    taken.push(box)
    labels.push(
      <text key={kind + text} textAnchor="middle" className={kind} x={x} y={y + 4}>
        {text}
      </text>,
    )
  }
  if (view.k < 2 && w > 440) addLabel(23.4, -2.8, en ? 'DR Congo' : 'ДР Конго', 'zm-country', 18)
  for (const [lon, lat, ru, eng] of neighbors)
    addLabel(lon, lat, en ? eng : ru, 'zm-neighbor', w < 480 ? 8.2 : 10)
  if (layers.water && w >= 420) {
    addLabel(18.6, 0.4, en ? 'Congo River' : 'р. Конго', 'zm-water', 6.6)
    addLabel(29.4, -6.2, en ? 'Lake Tanganyika' : 'оз. Танганьика', 'zm-water', 6.6)
    addLabel(29.15, -2.05, en ? 'Lake Kivu' : 'оз. Киву', 'zm-water', 6.5)
    if (view.k > 1.3) addLabel(30.85, 1.55, en ? 'Lake Albert' : 'оз. Альберт', 'zm-water', 6.5)
  }
  if (layers.provinces && view.k >= 1.55)
    for (const p of geo.provinces) addLabel(p.lon, p.lat, en ? provincesEn[p.name] : p.name, 'zm-region', 9)
  const highlighted = placed.find((p) => p.id === active?.id)
  return (
    <>
      <g transform={'translate(' + tx + ' ' + ty + ') scale(' + dx + ' ' + dy + ')'}>
        <Basemap geo={geo} layers={layers} base={base} />
      </g>
      <g className={'zm-labels ' + (base === 'terrain' ? '' : 'on-raster')}>{labels}</g>
      {cities
        .filter((p) => p.id !== active?.id)
        .map((p) => (
          <Marker key={p.id} group={[p]} active={false} en={en} onPick={onPick} />
        ))}
      {groups.map((group) => (
        <Marker key={group[0].id} group={group} active={false} en={en} onPick={onPick} />
      ))}
      {highlighted && (
        <Marker key={highlighted.id} group={[highlighted]} active={true} en={en} onPick={onPick} />
      )}
    </>
  )
}
