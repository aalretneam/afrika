import data from '../data/zambia-map.json'

export type Base = 'terrain' | 'satellite' | 'cover'
export const DEFAULT_LAYERS = {
  cities: true,
  roads: true,
  rail: true,
  provinces: true,
  water: true,
  plants: false,
  mines: false,
  foreign: false,
}
export type Layer = keyof typeof DEFAULT_LAYERS
export type PointLayer = 'cities' | 'plants' | 'mines' | 'foreign'

export type Geography = {
  outline: string
  neighbors: string
  provinces: { name: string; d: string; lon: number; lat: number }[]
  lakes: string
  rivers: string
  roads: string
  minor: string
  rail: string
}

export const TERRAIN = '/geo/zambia-shade.webp'
export const { satellite, cover } = data

const elements: Record<string, string> = {
  бериллий: 'beryllium',
  железо: 'iron',
  медь: 'copper',
  кобальт: 'cobalt',
  ванадий: 'vanadium',
  свинец: 'lead',
  цинк: 'zinc',
  кадмий: 'cadmium',
  серебро: 'silver',
  золото: 'gold',
  марганец: 'manganese',
  рафинирование: 'refining',
  плавка: 'smelting',
  сера: 'sulfur',
  'серная кислота': 'sulfuric acid',
  'серный колчедан': 'pyrite',
  тальк: 'talc',
  уран: 'uranium',
  германий: 'germanium',
  молибден: 'molybdenum',
  галлий: 'gallium',
  рений: 'rhenium',
  палладий: 'palladium',
  платина: 'platinum',
  олово: 'tin',
  графит: 'graphite',
}

export function countryName(country: string, en: boolean) {
  if (!en) return country || 'Замбия'
  return country === 'ДР Конго' ? 'DR Congo' : country === 'Зимбабве' ? 'Zimbabwe' : 'Zambia'
}

function toPoint(
  layer: PointLayer,
  item: (typeof data.cities)[number] | (typeof data.reserves)[number] | (typeof data.infrastructure)[number],
) {
  const p = item.properties
  const [lon, lat] = item.geometry.coordinates
  const country = ('country' in p && p.country) || ''
  const volume = 'volume' in p && p.volume !== 'нет данных' ? p.volume : ''
  const population = layer === 'cities' ? Number(p.detail.match(/\d+/)?.[0]) || null : null
  const detail = p.detail.replace(/\.0 МВт/g, ' МВт')
  const detailEn =
    layer === 'plants'
      ? detail.replace('гидро', 'Hydro').replace('жидкое топливо', 'Oil').replace('МВт', 'MW')
      : layer === 'cities'
        ? detail.replace('население', 'Population')
        : detail
            .split(', ')
            .map((key) => elements[key] ?? key)
            .join(', ')
  return {
    id: p.id,
    lon,
    lat,
    layer,
    country,
    volume,
    population,
    detail,
    detailEn,
    name: p.label,
    nameEn: layer === 'cities' ? p.title : p.label,
    capital: p.id === 'city-Lusaka',
    search: [p.label, p.title, detail, detailEn, countryName(country, false), countryName(country, true)]
      .join(' ')
      .toLowerCase(),
  }
}
export const points = [
  ...data.cities.map((i) => toPoint('cities', i)),
  ...data.infrastructure.map((i) => toPoint('plants', i)),
  ...data.reserves.map((i) => toPoint(i.properties.country ? 'foreign' : 'mines', i)),
]
export type MapPoint = (typeof points)[number]
export const pointCount = (layer: Layer) => points.filter((p) => p.layer === layer).length

export const provincesEn: Record<string, string> = {
  Мучинга: 'Muchinga',
  Восточная: 'Eastern',
  Северная: 'Northern',
  Лусака: 'Lusaka',
  Южная: 'Southern',
  Западная: 'Western',
  'Северо-Западная': 'North-Western',
  Луапула: 'Luapula',
  Коппербелт: 'Copperbelt',
  Центральная: 'Central',
}

export const sources = [
  [
    'Границы и города',
    'Boundaries and cities',
    'Natural Earth • Admin 0 & 1, Populated Places',
    'Границы страны и десяти провинций показаны в масштабе исходных данных 1∶10 млн. Подборка городов из наборов 1∶50 млн и 1∶10 млн. Поле POP_MAX не имеет единого года наблюдения.',
    'National and provincial boundaries at 1∶10m. Selected places at 1∶50m and 1∶10m. POP_MAX has no common reference year.',
    'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
  ],
  [
    'Рельеф',
    'Terrain',
    'Mapzen Terrain Tiles • AWS',
    'Модель высот Terrarium, уровень 8. Цвет отражает высоту, светотень рассчитана по уклону. Пространственное разрешение около 600 м.',
    'Terrarium heights at zoom 8. Elevation tints with derived shaded relief at approximately 600 m resolution.',
    'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
  ],
  [
    'Реки и озёра',
    'Rivers and lakes',
    'Natural Earth • Physical Vectors',
    'Крупные озёра и речная сеть. Исходный масштаб 1∶10 млн. Мелкие водотоки не показаны.',
    'Selected rivers and lakes at 1∶10m. Small tributaries are omitted.',
    'https://www.naturalearthdata.com/downloads/10m-physical-vectors/',
  ],
  [
    'Автодороги и железные дороги',
    'Roads and rail',
    'Natural Earth • Roads, Railroads',
    'Выборка дорог в пределах страны. Толщина линии зависит от масштаба исходной карты. Текущее состояние дорог и доступность участков нужно уточнять у операторов.',
    'Selected links inside Zambia. They do not indicate current condition or service availability.',
    'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
  ],
  [
    'Электростанции',
    'Power plants',
    'WRI • Global Power Plant Database v1.3.0',
    'Выборка ZESCO за 2021 год. Указана установленная мощность. Данные не охватывают все станции страны.',
    'ZESCO sites in the 2021 release. Nameplate capacity only. This is a subset of national generation assets.',
    'https://datasets.wri.org/datasets/global-power-plant-database',
  ],
  [
    'Горные объекты',
    'Mining sites',
    'USGS • Mineral Resources Data System',
    'Архивные записи о добыче и переработке. Показаны последняя доступная оценка и добыча, если они есть в карточке. Статус и запасы на сегодня требуют проверки. Записи по соседним странам выделены отдельно.',
    'Historical production and processing records. Resource estimates and output, when available, reflect individual reporting years. Present status requires verification. Sites outside Zambia are separate.',
    'https://mrdata.usgs.gov/mrds/',
  ],
  [
    'Спутниковые снимки',
    'Satellite imagery',
    'Esri • World Imagery',
    'Мозаика снимков разных дат. Кадр обрезан по границе страны. ' + data.satellite.attribution + '.',
    'Mosaic of imagery from different dates, clipped to Zambia. ' + data.satellite.attribution + '.',
    data.satellite.terms,
  ],
  [
    'Наземный покров',
    'Land cover',
    'ESA • WorldCover 2021 v200',
    'Показан преобладающий класс покрова в ячейке 0,01°. CC BY 4.0.',
    'Dominant land cover per 0.01° cell. CC BY 4.0.',
    'https://esa-worldcover.org/en',
  ],
] as const
