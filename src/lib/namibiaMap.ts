import data from '../data/namibia-map.json'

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

export const TERRAIN = '/geo/namibia-shade.webp'
export const { satellite, cover, shade } = data

const elements: Record<string, string> = {
  Tin: 'олово',
  Gold: 'золото',
  Copper: 'медь',
  Cobalt: 'кобальт',
  Uranium: 'уран',
  Platinum: 'платина',
  Palladium: 'палладий',
  Molybdenum: 'молибден',
  Lead: 'свинец',
  Silver: 'серебро',
  Manganese: 'марганец',
  Zinc: 'цинк',
  Cadmium: 'кадмий',
  Germanium: 'германий',
  Gallium: 'галлий',
  Rhenium: 'рений',
  Tungsten: 'вольфрам',
  Tantalum: 'тантал',
  'Niobium (Columbium)': 'ниобий',
  Lithium: 'литий',
}

export function countryName(country: string, en: boolean) {
  if (!country) return en ? 'Namibia' : 'Намибия'
  return country
}

function toPoint(
  layer: PointLayer,
  item: (typeof data.cities)[number] | (typeof data.reserves)[number] | (typeof data.infrastructure)[number],
) {
  const p = item.properties
  const [lon, lat] = item.geometry.coordinates
  const country = ('country' in p && p.country) || ''
  const volume = 'volume' in p && p.volume !== 'нет данных' ? p.volume : ''
  const population = layer === 'cities' ? Number(String(p.detail).match(/\d+/)?.[0]) || null : null
  const detail = String(p.detail).replace(/\.0 МВт/g, ' МВт')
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
    capital: Boolean('capital' in p && p.capital),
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
  Замбези: 'Zambezi',
  Эронго: 'Erongo',
  Хардап: 'Hardap',
  Карас: 'Karas',
  Каванго: 'Kavango',
  Кхомас: 'Khomas',
  Кунене: 'Kunene',
  Охангвена: 'Ohangwena',
  Омахеке: 'Omaheke',
  Омусати: 'Omusati',
  Ошана: 'Oshana',
  Ошикото: 'Oshikoto',
  Очосондьюпа: 'Otjozondjupa',
}

export const sources = [
  [
    'Границы и города',
    'Boundaries and cities',
    'Natural Earth • Admin 0 & 1, Populated Places',
    'Границы страны показаны в масштабе исходных данных 1∶10 млн. Admin-1 Natural Earth для Намибии содержит 13 регионов: Каванго ещё не разделён на Восточный и Западный, Замбези подписан как Caprivi. Подборка городов из наборов 1∶50 млн и 1∶10 млн. Поле POP_MAX не имеет единого года наблюдения.',
    'National boundaries at 1∶10m. Natural Earth admin-1 still shows 13 regions: Kavango is not split and Zambezi is labelled Caprivi. Selected places at 1∶50m and 1∶10m. POP_MAX has no common reference year.',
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
    'Выборка дорог в пределах Намибии. Текущее состояние дорог и доступность участков нужно уточнять у операторов.',
    'Selected links inside Namibia. They do not indicate current condition or service availability.',
    'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
  ],
  [
    'Электростанции',
    'Power plants',
    'WRI • Global Power Plant Database v1.3.0',
    'Станции с country=NAM, оставленные только если точка лежит внутри полигона Намибии. Указана мощность из базы WRI. Она не заменяет более позднюю ведомость NamPower: Ruacana там 347 МВт, Омбуру 20 МВт, Anixas I+II 76,5 МВт.',
    'GPDD sites tagged NAM and located inside the Namibia polygon. Nameplate capacity is the WRI value, not the later NamPower fleet statement.',
    'https://datasets.wri.org/datasets/global-power-plant-database',
  ],
  [
    'Горные объекты',
    'Mining sites',
    'USGS • Mineral Resources Data System',
    'Архивные записи country = Namibia со статусом Producer или Past Producer. Текущий статус и запасы на сегодня требуют проверки.',
    'Historical MRDS records for Namibia. Present status requires verification.',
    'https://mrdata.usgs.gov/mrds/',
  ],
  [
    'Спутниковые снимки',
    'Satellite imagery',
    'Esri • World Imagery',
    'Мозаика снимков разных дат. Кадр обрезан по рамке страны. ' + data.satellite.attribution + '.',
    'Mosaic of imagery from different dates, clipped to the country frame. ' + data.satellite.attribution + '.',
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
